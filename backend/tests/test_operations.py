import pytest
from fastapi.testclient import TestClient

from app.tools.kubernetes import ai_tools
from app import main
from app.api import knowledge
from app.rag.config import RAGConfig
from app.tools.kubernetes import metrics

client = TestClient(main.app)

DOCUMENT = """---
title: Disk full
doc_type: runbook
category: storage
tags: [disk]
resources: [node]
last_verified: 2026-12-10
---

## Symptoms

The node reports DiskPressure.
"""


def test_ready_reports_missing_dependencies_without_failing(monkeypatch):
    def down():
        raise ConnectionError

    monkeypatch.setattr(main, "get_cluster_health", down)
    monkeypatch.setattr(main, "get_qdrant_client", down)
    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    assert response.json()["checks"] == {"database": "ok", "qdrant": "unavailable", "cluster": "unavailable"}


def test_metrics_use_route_templates():
    client.get("/api/v1/conversations/some-id")
    text = client.get("/metrics").text
    assert 'route="/api/v1/conversations/{session_id}"' in text
    assert "some-id" not in text


def test_namespace_metrics_filter(monkeypatch):
    asked = []
    monkeypatch.setattr(metrics, "get_pod_metrics", lambda ns=None: asked.append(ns) or {"pods": []})
    assert client.get("/api/v1/metrics/namespaces?namespace=web").status_code == 200
    assert asked == ["web"]


@pytest.fixture
def upload_dirs(tmp_path, monkeypatch):
    monkeypatch.setattr(RAGConfig, "UPLOAD_DIR", tmp_path / "uploads")
    monkeypatch.setattr(RAGConfig, "UPLOAD_ENABLED", True)
    monkeypatch.setattr(knowledge, "ingest", lambda: None)
    return tmp_path / "uploads"


def upload(**changes):
    body = {"filename": "disk-full.md", "doc_type": "runbook", "content": DOCUMENT, **changes}
    return client.post("/api/v1/knowledge/documents", json=body)


def test_upload_is_off_by_default(monkeypatch):
    monkeypatch.setattr(RAGConfig, "UPLOAD_ENABLED", False)
    assert upload().status_code == 403


def test_upload_saves_valid_documents_only(upload_dirs):
    assert upload(filename="../escape.md").status_code == 422
    assert upload(content="no front matter").status_code == 422
    assert upload(doc_type="environment").status_code == 422
    assert upload(filename="oomkilled.md").status_code == 409
    assert not upload_dirs.exists()
    assert upload().status_code == 201
    assert (upload_dirs / "runbooks" / "disk-full.md").read_text() == DOCUMENT


def test_failed_indexing_keeps_nothing(upload_dirs, monkeypatch):
    def broken():
        raise RuntimeError("qdrant down")

    monkeypatch.setattr(knowledge, "ingest", broken)
    assert upload().status_code == 503
    assert not (upload_dirs / "runbooks" / "disk-full.md").exists()


def test_delete_removes_uploads_only(upload_dirs):
    url = "/api/v1/knowledge/documents/runbooks/"
    assert upload().status_code == 201
    assert client.delete(url + "oomkilled.md").status_code == 404  # shipped
    assert client.delete(url + "disk-full.md").status_code == 204
    assert not (upload_dirs / "runbooks" / "disk-full.md").exists()
    assert client.delete(url + "disk-full.md").status_code == 404


def test_failed_removal_keeps_the_document(upload_dirs, monkeypatch):
    assert upload().status_code == 201

    def broken():
        raise RuntimeError("qdrant down")

    monkeypatch.setattr(knowledge, "ingest", broken)
    assert client.delete("/api/v1/knowledge/documents/runbooks/disk-full.md").status_code == 503
    assert (upload_dirs / "runbooks" / "disk-full.md").exists()


def test_log_tool_limits_what_it_returns(monkeypatch):
    asked = []

    def fake(namespace, pod_name, container, tail_lines, previous):
        asked.append(tail_lines)
        return {"logs": "x" * 50_000 + "end"}

    monkeypatch.setattr(ai_tools, "get_pod_logs", fake)
    result = ai_tools.pod_logs_tool.invoke(
        {"namespace": "a", "pod_name": "b", "tail_lines": 100_000}
    )
    assert asked == [ai_tools.MAX_LOG_LINES]
    assert len(result["logs"]) == ai_tools.MAX_LOG_CHARS and result["logs"].endswith("end")
