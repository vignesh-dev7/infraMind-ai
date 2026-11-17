
import os
from functools import lru_cache

from kubernetes import client, config
from kubernetes.config.config_exception import ConfigException


@lru_cache(maxsize=1)
def get_kubernetes_clients():
    """
    Initialize and cache Kubernetes API clients.

    Supported modes:
    - kubeconfig
    - incluster
    - auto
    """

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

    return {
        "core": client.CoreV1Api(),
        "apps": client.AppsV1Api(),
        "version": client.VersionApi(),
        "custom": client.CustomObjectsApi(),
    }
