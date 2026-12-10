import os
from contextvars import ContextVar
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


IN_CLUSTER = "in-cluster"

# Cluster chosen for the current request (None = default). A context variable
# follows the request into worker threads, so tools need no cluster argument.
_selected_cluster: ContextVar[str | None] = ContextVar("selected_cluster", default=None)


class UnknownClusterError(Exception):
    """The requested cluster is not configured."""


def _connection_mode() -> str:
    mode = os.getenv("KUBERNETES_CONNECTION_MODE", "auto").lower()

    if mode not in ("auto", "kubeconfig", "incluster"):
        raise ValueError(
            f"Invalid KUBERNETES_CONNECTION_MODE: {mode}. "
            "Use auto, kubeconfig, or incluster."
        )
    if mode == "auto":
        # Kubernetes sets this variable inside every pod.
        return "incluster" if os.getenv("KUBERNETES_SERVICE_HOST") else "kubeconfig"
    return mode


def list_clusters() -> tuple[list[str], str]:
    """
    Return (cluster names, default name).

    With a kubeconfig each context is one cluster. KUBERNETES_CLUSTERS
    (comma separated context names) limits which of them are offered.
    """
    if _connection_mode() == "incluster":
        return [IN_CLUSTER], IN_CLUSTER

    contexts, current = config.list_kube_config_contexts()
    names = [context["name"] for context in contexts]

    allowed = {n.strip() for n in os.getenv("KUBERNETES_CLUSTERS", "").split(",") if n.strip()}
    if allowed:
        names = [name for name in names if name in allowed]
    if not names:
        raise ConfigException("No cluster available: check kubeconfig and KUBERNETES_CLUSTERS.")

    current_name = current["name"] if current else None
    return names, current_name if current_name in names else names[0]


def select_cluster(name: str | None) -> None:
    """Choose the cluster for the current request."""
    if name and name not in list_clusters()[0]:
        raise UnknownClusterError(f"Unknown cluster: {name}")
    _selected_cluster.set(name or None)


def active_cluster() -> str:
    return _selected_cluster.get() or list_clusters()[1]


def get_kubernetes_clients():
    """
    Kubernetes API clients for the active cluster, cached per cluster.

    Every API call gets a (connect, read) timeout and limited retries,
    so an unreachable API server fails fast instead of hanging.
    """
    return _clients_for(active_cluster())


@lru_cache(maxsize=32)
def _clients_for(cluster: str):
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

    configuration = client.Configuration()
    if cluster == IN_CLUSTER and _connection_mode() == "incluster":
        config.load_incluster_config(client_configuration=configuration)
    else:
        config.load_kube_config(context=cluster, client_configuration=configuration)
    configuration.retries = max_retries

    api_client = client.ApiClient(configuration)
    timeout = (connect_timeout, read_timeout)

    return {
        "core": _TimeoutApi(client.CoreV1Api(api_client), timeout),
        "apps": _TimeoutApi(client.AppsV1Api(api_client), timeout),
        "version": _TimeoutApi(client.VersionApi(api_client), timeout),
        "custom": _TimeoutApi(client.CustomObjectsApi(api_client), timeout),
    }
