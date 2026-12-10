import json

from fastapi.testclient import TestClient
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, AIMessageChunk, ToolMessage
from langchain_core.outputs import ChatGeneration, ChatGenerationChunk, ChatResult

from app import main
from app.agents import graph

client = TestClient(main.app)


class FakeModel(BaseChatModel):
    """Calls one tool, then answers in two pieces."""

    @property
    def _llm_type(self) -> str:
        return "fake"

    def _chunks(self, messages):
        if isinstance(messages[-1], ToolMessage):
            return [AIMessageChunk(content="All "), AIMessageChunk(content="good.")]
        call = {"name": "knowledge_search_tool", "args": '{"query": "x", "doc_type": "bad"}', "id": "1", "index": 0}
        return [AIMessageChunk(content="", tool_call_chunks=[call])]

    def _stream(self, messages, stop=None, run_manager=None, **kwargs):
        for chunk in self._chunks(messages):
            generation = ChatGenerationChunk(message=chunk)
            if run_manager:
                run_manager.on_llm_new_token(chunk.text, chunk=generation)
            yield generation

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        chunks = self._chunks(messages)
        total = chunks[0]
        for chunk in chunks[1:]:
            total += chunk
        message = AIMessage(content=total.content, tool_calls=total.tool_calls)
        return ChatResult(generations=[ChatGeneration(message=message)])


def events(response):
    for block in response.text.split("\n\n"):
        if block.startswith("event: "):
            name, data = block.split("\n", 1)
            yield name.removeprefix("event: "), json.loads(data.removeprefix("data: "))


def test_stream_reports_tools_text_and_saves_history(monkeypatch):
    monkeypatch.setattr(graph, "llm", FakeModel())
    got = list(events(client.post("/api/v1/chat/stream", json={"message": "hi"})))

    assert [name for name, _ in got] == ["session", "tool_start", "tool_end", "token", "token", "done"]
    assert got[2][1] == {"name": "knowledge_search_tool", "failed": True}
    assert got[-1][1]["response"] == "All good."

    session_id = got[0][1]["session_id"]
    history = client.get(f"/api/v1/conversations/{session_id}/messages").json()["messages"]
    assert [m["role"] for m in history] == ["user", "assistant"]


def test_stream_reports_provider_failure(monkeypatch):
    class Broken:
        def invoke(self, messages):
            raise RuntimeError("quota")

    monkeypatch.setattr(graph, "llm", Broken())
    got = list(events(client.post("/api/v1/chat/stream", json={"message": "hi"})))
    assert got[-1][0] == "error"
    assert got[-1][1]["status"] == 503
