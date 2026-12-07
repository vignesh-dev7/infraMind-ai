"""
Structured error handling for Kubernetes tools.

Tool failures are converted into a JSON result for the LLM instead of
being raised through the agent graph. A raised exception would abort
the request and leave a tool call with no result in the checkpoint.
"""

import json
import logging

from kubernetes.client.exceptions import ApiException
from kubernetes.config.config_exception import ConfigException
from urllib3.exceptions import HTTPError as Urllib3HTTPError

logger = logging.getLogger(__name__)


class MetricsUnavailableError(Exception):
    """Raised when the metrics.k8s.io API (metrics-server) is not available."""


def _api_error_message(exc: ApiException) -> str:
    """Extract the readable Kubernetes message from an ApiException."""
    if exc.body:
        try:
            body = json.loads(exc.body)
            if isinstance(body, dict) and body.get("message"):
                return str(body["message"])
        except (ValueError, TypeError):
            pass
    return str(exc.reason or "Kubernetes API error")


def _result(category: str, message: str, retryable: bool) -> dict:
    return {
        "error": True,
        "category": category,
        "message": message,
        "retryable": retryable,
    }


def classify_tool_error(exc: Exception) -> dict:
    """Map an exception to a structured, LLM-friendly error result."""

    if isinstance(exc, MetricsUnavailableError):
        return _result("metrics_unavailable", str(exc), False)

    if isinstance(exc, ApiException):
        status = exc.status
        message = _api_error_message(exc)

        if status == 401:
            return _result(
                "authentication_failed",
                f"Kubernetes rejected the credentials: {message}",
                False,
            )
        if status == 403:
            return _result(
                "authorization_denied",
                f"Kubernetes RBAC denied the request: {message}",
                False,
            )
        if status == 404:
            return _result("not_found", message, False)
        if status == 429 or (status is not None and status >= 500):
            return _result(
                "cluster_error",
                f"Kubernetes API server error ({status}): {message}",
                True,
            )
        return _result(
            "kubernetes_api_error",
            f"Kubernetes API error ({status}): {message}",
            False,
        )

    if isinstance(exc, ConfigException):
        return _result(
            "configuration_error",
            "Kubernetes connection is not configured (kubeconfig or "
            "in-cluster configuration could not be loaded).",
            False,
        )

    if isinstance(exc, (Urllib3HTTPError, ConnectionError, TimeoutError)):
        return _result(
            "cluster_unavailable",
            "The Kubernetes API server could not be reached.",
            True,
        )

    return _result(
        "internal_error",
        "The tool failed due to an unexpected internal error.",
        False,
    )


def handle_tool_error(exc: Exception) -> str:
    """
    ToolNode error handler.

    The `Exception` annotation matters: ToolNode reads it to decide
    which exceptions this handler receives. Narrowing it would let
    other exceptions abort the graph again.
    """
    result = classify_tool_error(exc)

    if result["category"] == "internal_error":
        logger.exception("Kubernetes tool failed unexpectedly")
    else:
        logger.warning(
            "Kubernetes tool error: category=%s message=%s",
            result["category"],
            result["message"],
        )

    return json.dumps(result)