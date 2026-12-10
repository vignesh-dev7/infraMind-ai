"""The selected cluster must reach the agent's tools, which run on other threads."""

from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage

from app import main
from app.agents import graph
from app.tools.kubernetes import ai_tools, connection

from test_clusters import two_clusters  # noqa: F401  (fixture)

client = TestClient(main.app)


class Model:
    def __init__(self):
        self.prompts = []

    def invoke(self, messages):
        self.prompts.append(messages[0][1])
        if len(self.prompts) % 2:
            call = {"name": "nodes_tool", "args": {}, "id": str(len(self.prompts))}
            return AIMessage(content="", tool_calls=[call])
        return AIMessage(content="done")


def test_chat_tools_and_prompt_follow_the_cluster(monkeypatch):
    seen = []
    model = Model()
    monkeypatch.setattr(graph, "llm", model)
    monkeypatch.setattr(ai_tools, "get_nodes", lambda: seen.append(connection.active_cluster()) or {})

    for path in ("/api/v1/chat", "/api/v1/chat/stream"):
        assert client.post(f"{path}?cluster=prod", json={"message": "hi"}).status_code == 200

    assert seen == ["prod", "prod"]
    assert "Active cluster: prod" in model.prompts[0]
