from fastapi.testclient import TestClient
from kubernetes.client.exceptions import ApiException

from app import main

client = TestClient(main.app)


def test_health():
    assert client.get("/api/v1/health").json()["status"] == "healthy"


def test_cluster_errors_map_to_http_status(monkeypatch):
    def forbidden():
        raise ApiException(status=403, reason="Forbidden")

    monkeypatch.setattr(main, "get_nodes", forbidden)
    response = client.get("/api/v1/nodes")
    assert response.status_code == 403
    assert "Forbidden" in response.json()["detail"]


def test_conversation_lifecycle():
    created = client.post("/api/v1/conversations", json={"title": "Test"}).json()
    url = f"/api/v1/conversations/{created['session_id']}"
    assert client.get(url).json()["title"] == "Test"
    assert client.get(f"{url}/messages").json()["messages"] == []
    assert client.patch(url, json={"title": "Renamed"}).json()["title"] == "Renamed"
    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404
