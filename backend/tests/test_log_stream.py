import asyncio
import json
import threading

import pytest

from app.tools.kubernetes import log_stream


class FakeResponse:
    def __init__(self, chunks, block=False):
        self.chunks = chunks
        self.block = block
        self.closed = threading.Event()

    def stream(self, amt):
        yield from self.chunks
        if self.block:
            self.closed.wait(5)

    def shutdown(self):
        self.closed.set()

    def close(self):
        self.closed.set()


def test_split_lines_joins_chunks_and_cuts_long_lines():
    assert list(log_stream.split_lines([b"a\nb", b"c\nd"])) == ["a", "bc", "d"]
    long = b"x" * (log_stream.MAX_LINE_BYTES + 5)
    assert [len(line) for line in log_stream.split_lines([long])] == [8000, 5]


def open_fake(monkeypatch, response):
    calls = {}

    class Core:
        def read_namespaced_pod_log(self, **kwargs):
            calls.update(kwargs)
            return response

    monkeypatch.setattr(log_stream, "get_kubernetes_clients", lambda: {"core": Core()})
    return log_stream.open_log_stream("ns", "pod", None, 50), calls


async def collect(stream, limit=50):
    async def connected():
        return False

    events = []
    async for event in log_stream.log_events(stream, connected):
        events.append(event)
        if len(events) >= limit:
            break
    return events


def test_lines_then_end(monkeypatch):
    stream, calls = open_fake(monkeypatch, FakeResponse([b"one\ntwo\n"]))
    events = asyncio.run(collect(stream))

    assert calls["follow"] is True and calls["_preload_content"] is False
    lines = []
    for event in events:
        if event.startswith("event: lines"):
            lines += json.loads(event.split("data: ")[1])["lines"]
    assert lines == ["one", "two"]
    assert events[-1].startswith("event: end")


def test_disconnect_closes_the_kubernetes_connection(monkeypatch):
    response = FakeResponse([b"one\n"], block=True)
    stream, _ = open_fake(monkeypatch, response)

    async def gone():
        return True

    async def run():
        return [event async for event in log_stream.log_events(stream, gone)]

    asyncio.run(run())
    assert response.closed.is_set()


def test_stream_limit_is_released_on_close(monkeypatch):
    streams = [open_fake(monkeypatch, FakeResponse([]))[0] for _ in range(log_stream.MAX_STREAMS)]
    with pytest.raises(log_stream.TooManyStreams):
        open_fake(monkeypatch, FakeResponse([]))
    for stream in streams:
        stream.close()
        stream.close()
    open_fake(monkeypatch, FakeResponse([]))[0].close()
