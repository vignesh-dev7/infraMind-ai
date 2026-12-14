"""
Follow a pod's log, like `kubectl logs -f`, as server-sent events.

The Kubernetes response is read on its own thread. When the browser goes away
the connection is shut down, which also ends that thread.
"""

import asyncio
import json
import logging
import queue
import socket
import threading
import time

from app.tools.kubernetes.connection import get_kubernetes_clients

logger = logging.getLogger(__name__)

MAX_STREAMS = 10
CONNECT_TIMEOUT = 5.0
# A pod may stay silent for a long time; this only ends abandoned connections.
IDLE_TIMEOUT = 3600.0
KEEPALIVE_SECONDS = 15.0
MAX_LINE_BYTES = 8000
BATCH_LINES = 500

_slots = threading.BoundedSemaphore(MAX_STREAMS)


class TooManyStreams(Exception):
    """All log stream slots are in use."""


def _shutdown(response) -> None:
    """Close the connection so that a blocked read returns at once."""
    try:
        if hasattr(response, "shutdown"):  # urllib3 2.3+
            response.shutdown()
        else:
            response.connection.sock.shutdown(socket.SHUT_RDWR)
    except Exception:
        logger.debug("Log stream was already closed", exc_info=True)
    response.close()


def split_lines(chunks):
    """Yield whole text lines from byte chunks; very long lines are cut up."""
    pending = b""
    for chunk in chunks:
        *lines, pending = (pending + chunk).split(b"\n")
        while len(pending) > MAX_LINE_BYTES:
            lines.append(pending[:MAX_LINE_BYTES])
            pending = pending[MAX_LINE_BYTES:]
        for line in lines:
            yield line[:MAX_LINE_BYTES].decode("utf-8", errors="replace")
    if pending:
        yield pending.decode("utf-8", errors="replace")


class LogStream:
    """One followed log. Call close() when done; it is safe to call twice."""

    def __init__(self, response):
        self._response = response
        self._queue: queue.Queue = queue.Queue(maxsize=5000)
        self._stopped = threading.Event()
        self._finished = threading.Event()
        self.failed = False
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self) -> None:
        try:
            for line in split_lines(self._response.stream(amt=4096)):
                while not self._stopped.is_set():
                    try:
                        self._queue.put(line, timeout=0.5)
                        break
                    except queue.Full:
                        continue
                if self._stopped.is_set():
                    return
        except Exception as exc:
            if not self._stopped.is_set():
                self.failed = True
                logger.warning("Log stream broke: %s", type(exc).__name__)
        finally:
            self._finished.set()

    def take(self) -> list[str]:
        lines = []
        while len(lines) < BATCH_LINES:
            try:
                lines.append(self._queue.get_nowait())
            except queue.Empty:
                break
        return lines

    @property
    def done(self) -> bool:
        return self._finished.is_set() and self._queue.empty()

    def close(self) -> None:
        if self._stopped.is_set():
            return
        self._stopped.set()
        _shutdown(self._response)
        _slots.release()


def open_log_stream(namespace: str, pod_name: str, container: str | None, tail_lines: int):
    """Start following. Kubernetes errors (404, 403, ...) are raised here."""
    if not _slots.acquire(blocking=False):
        raise TooManyStreams()
    try:
        response = get_kubernetes_clients()["core"].read_namespaced_pod_log(
            name=pod_name,
            namespace=namespace,
            container=container,
            tail_lines=tail_lines,
            timestamps=True,
            follow=True,
            _preload_content=False,
            _request_timeout=(CONNECT_TIMEOUT, IDLE_TIMEOUT),
        )
        return LogStream(response)
    except BaseException:
        _slots.release()
        raise


def _event(name: str, data: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(data)}\n\n"


async def log_events(stream: LogStream, is_disconnected):
    """SSE: `lines` batches, then `end` (container stopped) or `error`."""
    quiet_since = time.monotonic()
    try:
        # Sent at once so the browser knows the stream is open.
        yield ": open\n\n"
        while not await is_disconnected():
            lines = stream.take()
            if lines:
                yield _event("lines", {"lines": lines})
                quiet_since = time.monotonic()
                continue
            if stream.done:
                if stream.failed:
                    yield _event("error", {"detail": "The log stream was interrupted."})
                else:
                    yield _event("end", {})
                return
            if time.monotonic() - quiet_since >= KEEPALIVE_SECONDS:
                yield ": keep-alive\n\n"
                quiet_since = time.monotonic()
            await asyncio.sleep(0.25)
    finally:
        stream.close()
