import pytest
from fastapi.testclient import TestClient

from app import main
from app.tools.kubernetes import connection

client = TestClient(main.app)

KUBECONFIG = """
apiVersion: v1
kind: Config
current-context: dev
clusters:
- {name: dev, cluster: {server: "https://dev.invalid:6443"}}
- {name: prod, cluster: {server: "https://prod.invalid:6443"}}
users:
- {name: u, user: {token: t}}
contexts:
- {name: dev, context: {cluster: dev, user: u}}
- {name: prod, context: {cluster: prod, user: u}}
"""


@pytest.fixture(autouse=True)
def two_clusters(tmp_path, monkeypatch):
    path = tmp_path / "kubeconfig"
    path.write_text(KUBECONFIG)
    # The client library reads KUBECONFIG once, at import.
    monkeypatch.setattr(connection.config.kube_config, "KUBE_CONFIG_DEFAULT_LOCATION", str(path))
    monkeypatch.setenv("KUBERNETES_CONNECTION_MODE", "kubeconfig")
    monkeypatch.delenv("KUBERNETES_CLUSTERS", raising=False)
    connection._clients_for.cache_clear()
    yield
    connection._clients_for.cache_clear()


def host(clients):
    return clients["core"]._api.api_client.configuration.host


def test_lists_contexts():
    assert client.get("/api/v1/clusters").json() == {"default": "dev", "clusters": ["dev", "prod"]}


def test_allow_list(monkeypatch):
    monkeypatch.setenv("KUBERNETES_CLUSTERS", "prod")
    assert client.get("/api/v1/clusters").json() == {"default": "prod", "clusters": ["prod"]}
    assert client.get("/api/v1/nodes?cluster=dev").status_code == 404


def test_request_uses_the_selected_cluster_only(monkeypatch):
    monkeypatch.setattr(main, "get_nodes", lambda: host(connection.get_kubernetes_clients()))
    assert client.get("/api/v1/nodes?cluster=prod").json() == "https://prod.invalid:6443"
    # The choice must not leak into the next request.
    assert client.get("/api/v1/nodes").json() == "https://dev.invalid:6443"


def test_unknown_cluster():
    assert client.get("/api/v1/nodes?cluster=nope").status_code == 404
