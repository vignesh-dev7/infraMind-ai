"""Actions pause for approval and run only once, with a fake cluster."""

from types import SimpleNamespace as NS

import pytest
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, ToolMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from test_chat_stream import client, events

from app.agents import graph
from app.tools.kubernetes import actions


class FakeModel(BaseChatModel):
    namespace: str = "shop"

    @property
    def _llm_type(self) -> str:
        return "fake"

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        if isinstance(messages[-1], ToolMessage):
            message = AIMessage(content=f"Result: {messages[-1].content}")
        else:
            call = {
                "name": "restart_deployment_tool",
                "args": {"namespace": self.namespace, "name": "web"},
                "id": "call-1",
            }
            message = AIMessage(content="", tool_calls=[call])
        return ChatResult(generations=[ChatGeneration(message=message)])


@pytest.fixture
def cluster(monkeypatch):
    """Records the changes InfraMind makes."""
    changes = []

    def patch(name, namespace, body, dry_run=None):
        if not dry_run:
            changes.append((namespace, name))

    apps = NS(
        read_namespaced_deployment=lambda name, namespace: NS(spec=NS(replicas=2)),
        patch_namespaced_deployment=patch,
    )
    monkeypatch.setenv("ACTIONS_ENABLED", "true")
    monkeypatch.setattr(actions, "get_kubernetes_clients", lambda: {"apps": apps})
    monkeypatch.setattr(actions, "active_cluster", lambda: "test")
    monkeypatch.setattr("app.api.chat.select_cluster", lambda name: None)
    monkeypatch.setattr(graph, "llm", FakeModel())
    return changes


def ask():
    got = list(events(client.post("/api/v1/chat/stream", json={"message": "restart web"})))
    return got[-1][1]


def decide(done, approved, action_id="call-1"):
    return client.post(
        "/api/v1/chat/confirm",
        json={"session_id": done["session_id"], "action_id": action_id, "approved": approved},
    )


def test_nothing_changes_until_approved_and_only_once(cluster):
    done = ask()
    assert done["pending_action"]["target"] == "web"
    assert cluster == []

    history = client.get(f"/api/v1/conversations/{done['session_id']}/messages").json()
    assert history["pending_action"]["action_id"] == "call-1"
    again = {"message": "hi", "session_id": done["session_id"]}
    assert client.post("/api/v1/chat/stream", json=again).status_code == 409
    assert decide(done, True, "other").status_code == 409

    result = list(events(decide(done, True)))[-1]
    assert result[0] == "done" and "Done." in result[1]["response"]
    assert cluster == [("shop", "web")]
    assert decide(done, True).status_code == 409
    assert cluster == [("shop", "web")]
    assert client.get("/api/v1/actions").json()["actions"][0]["status"] == "succeeded"


def test_rejected_action_changes_nothing(cluster):
    done = ask()
    result = list(events(decide(done, False)))[-1]
    assert "rejected" in result[1]["response"]
    assert cluster == []


def test_turned_off_before_approval(cluster, monkeypatch):
    done = ask()
    monkeypatch.setenv("ACTIONS_ENABLED", "false")
    result = list(events(decide(done, True)))[-1]
    assert "turned off" in result[1]["response"]
    assert cluster == []


def test_protected_namespace_is_refused_without_asking(cluster, monkeypatch):
    monkeypatch.setattr(graph, "llm", FakeModel(namespace="kube-system"))
    done = ask()
    assert done["pending_action"] is None
    assert "protected" in done["response"]
    assert cluster == []
