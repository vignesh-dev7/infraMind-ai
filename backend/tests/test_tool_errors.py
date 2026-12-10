import json

import pytest
from kubernetes.client.exceptions import ApiException
from kubernetes.config.config_exception import ConfigException
from urllib3.exceptions import MaxRetryError

from app.tools.kubernetes.errors import (
    MetricsUnavailableError,
    classify_tool_error,
    handle_tool_error,
)


@pytest.mark.parametrize(
    "exc, category, retryable",
    [
        (ApiException(status=401), "authentication_failed", False),
        (ApiException(status=403), "authorization_denied", False),
        (ApiException(status=404), "not_found", False),
        (ApiException(status=429), "cluster_error", True),
        (ApiException(status=500), "cluster_error", True),
        (ApiException(status=418), "kubernetes_api_error", False),
        (MaxRetryError(None, "/api/v1/nodes"), "cluster_unavailable", True),
        (ConfigException("no kubeconfig"), "configuration_error", False),
        (MetricsUnavailableError("down"), "metrics_unavailable", False),
        (ValueError("boom"), "internal_error", False),
    ],
)
def test_classification(exc, category, retryable):
    result = classify_tool_error(exc)
    assert (result["error"], result["category"], result["retryable"]) == (True, category, retryable)


def test_kubernetes_message_preferred_over_reason():
    exc = ApiException(status=403, reason="Forbidden")
    exc.body = '{"message": "pods is forbidden"}'
    assert "pods is forbidden" in classify_tool_error(exc)["message"]


def test_handler_returns_json():
    assert json.loads(handle_tool_error(ApiException(status=403)))["category"] == "authorization_denied"
