import json

from kubernetes.client.exceptions import ApiException
from kubernetes.config.config_exception import ConfigException
from urllib3.exceptions import MaxRetryError

from app.tools.kubernetes.errors import (
    MetricsUnavailableError,
    classify_tool_error,
    handle_tool_error,
)


def check(exc, category, retryable):
    result = classify_tool_error(exc)
    assert result["error"] is True, result
    assert result["category"] == category, result
    assert result["retryable"] is retryable, result
    print(f"{type(exc).__name__:<25} -> {category}: OK")
    return result


check(ApiException(status=401, reason="Unauthorized"), "authentication_failed", False)
check(ApiException(status=403, reason="Forbidden"), "authorization_denied", False)
check(ApiException(status=404, reason="Not Found"), "not_found", False)
check(ApiException(status=429, reason="Too Many Requests"), "cluster_error", True)
check(ApiException(status=500, reason="Internal Server Error"), "cluster_error", True)
check(ApiException(status=418, reason="Teapot"), "kubernetes_api_error", False)

# Kubernetes message from the JSON body is preferred over the reason.
forbidden = ApiException(
    status=403,
    reason="Forbidden",
    body='{"message": "pods is forbidden: User test cannot list resource pods"}',
)
result = check(forbidden, "authorization_denied", False)
assert "pods is forbidden" in result["message"], result

# Body that is not JSON falls back to the reason.
result = check(ApiException(status=403, reason="Forbidden", body="<html>"), "authorization_denied", False)
assert "Forbidden" in result["message"], result

check(MaxRetryError(None, "/api/v1/nodes"), "cluster_unavailable", True)
check(ConfigException("no kubeconfig"), "configuration_error", False)
check(MetricsUnavailableError("metrics down"), "metrics_unavailable", False)
check(ValueError("boom"), "internal_error", False)

# Handler output must be valid JSON with the same structure.
parsed = json.loads(handle_tool_error(ApiException(status=403, reason="Forbidden")))
assert parsed["category"] == "authorization_denied", parsed
print("handle_tool_error returns valid JSON: OK")

print("\nAll tool error tests passed.")