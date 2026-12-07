import os
from functools import lru_cache, wraps

from kubernetes import client, config
from kubernetes.config.config_exception import ConfigException


DEFAULT_CONNECT_TIMEOUT = 5.0
DEFAULT_READ_TIMEOUT = 30.0
DEFAULT_MAX_RETRIES = 1


class _TimeoutApi:
    """
    Wrap a Kubernetes API object so every call gets a default
    `_request_timeout` unless the caller passes one explicitly.
    """

    def __init__(self, api, timeout):
        self._api = api
        self._timeout = timeout

    def __getattr__(self, name):
        attr = getattr(self._api, name)

        if not callable(attr):
            return attr

        @wraps(attr)
        def call_with_timeout(*args, **kwargs):
            kwargs.setdefault("_request_timeout", self._timeout)
            return attr(*args, **kwargs)

        return call_with_timeout


def _load_kubernetes_config():
    """Load kubeconfig or in-cluster config based on KUBERNETES_CONNECTION_MODE."""

    mode = os.getenv("KUBERNETES_CONNECTION_MODE", "auto").lower()

    if mode == "incluster":
        config.load_incluster_config()

    elif mode == "kubeconfig":
        config.load_kube_config()

    elif mode == "auto":
        try:
            config.load_incluster_config()
        except ConfigException:
            config.load_kube_config()

    else:
        raise ValueError(
            f"Invalid KUBERNETES_CONNECTION_MODE: {mode}. "
            "Use auto, kubeconfig, or incluster."
        )


@lru_cache(maxsize=1)
def get_kubernetes_clients():
    """
    Initialize and cache Kubernetes API clients.

    Supported modes:
    - kubeconfig
    - incluster
    - auto

    Every API call gets a (connect, read) timeout and limited retries,
    so an unreachable API server fails fast instead of hanging.
    """

    _load_kubernetes_config()

    # Read here, not at import time, so values from .env are loaded.
    connect_timeout = float(
        os.getenv("KUBERNETES_CONNECT_TIMEOUT", DEFAULT_CONNECT_TIMEOUT)
    )
    read_timeout = float(
        os.getenv("KUBERNETES_READ_TIMEOUT", DEFAULT_READ_TIMEOUT)
    )
    max_retries = int(
        os.getenv("KUBERNETES_MAX_RETRIES", DEFAULT_MAX_RETRIES)
    )

    configuration = client.Configuration.get_default_copy()
    configuration.retries = max_retries

    api_client = client.ApiClient(configuration)
    timeout = (connect_timeout, read_timeout)

    return {
        "core": _TimeoutApi(client.CoreV1Api(api_client), timeout),
        "apps": _TimeoutApi(client.AppsV1Api(api_client), timeout),
        "version": _TimeoutApi(client.VersionApi(api_client), timeout),
        "custom": _TimeoutApi(client.CustomObjectsApi(api_client), timeout),
    }