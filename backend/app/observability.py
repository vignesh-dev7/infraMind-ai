"""
Logging and Prometheus metrics.

Metrics are served at GET /metrics, outside /api so the web proxy does not
publish them. Message text, tool arguments and results are never logged.
"""

import logging
import os
import time

from prometheus_client import Counter, Histogram

LATENCY_BUCKETS = (0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 30, 60, 120)

HTTP_REQUESTS = Counter(
    "inframind_http_requests_total", "HTTP requests", ["method", "route", "status"]
)
HTTP_SECONDS = Histogram(
    "inframind_http_request_seconds",
    "Time until the response was complete",
    ["method", "route"],
    buckets=LATENCY_BUCKETS,
)
TOOL_CALLS = Counter("inframind_tool_calls_total", "Agent tool calls", ["tool", "outcome"])
LLM_ERRORS = Counter("inframind_llm_errors_total", "Failed calls to the AI provider")

logger = logging.getLogger("inframind.requests")

# Polled constantly by health checks and scrapers.
QUIET_ROUTES = {"/api/v1/health", "/api/v1/ready", "/metrics"}


def setup_logging() -> None:
    logging.basicConfig(
        level=os.getenv("LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )


def route_template(scope) -> str:
    """
    The path with IDs replaced by their names, so each ID does not become its
    own series. (scope["route"].path lacks the prefix of included routers.)
    """
    if scope.get("route") is None:
        return "unmatched"
    names = {str(value): name for name, value in scope.get("path_params", {}).items()}
    return "/".join(
        f"{{{names[part]}}}" if part in names else part for part in scope["path"].split("/")
    )


class RequestMetrics:
    """Plain ASGI middleware, so streamed responses are not buffered."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        status = 500
        started = time.perf_counter()

        async def record(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, record)
        finally:
            seconds = time.perf_counter() - started
            # The route template, not the path: IDs would create endless series.
            route = route_template(scope)
            HTTP_REQUESTS.labels(scope["method"], route, str(status)).inc()
            HTTP_SECONDS.labels(scope["method"], route).observe(seconds)
            if route not in QUIET_ROUTES:
                logger.info("%s %s %s %.3fs", scope["method"], route, status, seconds)
