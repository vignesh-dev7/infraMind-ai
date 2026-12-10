import contextvars
import json
import logging
import queue
import threading
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessageChunk
from pydantic import BaseModel, Field

from app.agents.graph import agent_graph
from app.llm.errors import LLMProviderError
from app.persistence.conversation_store import conversation_store

logger = logging.getLogger(__name__)
router = APIRouter()


class ChatRequest(BaseModel):
    message: str = Field(
        ...,
        min_length=1,
        max_length=4000,
        description="User's Kubernetes-related question",
    )
    session_id: str | None = Field(
        default=None,
        min_length=1,
        max_length=128,
        description="Existing conversation session ID",
    )


class ChatResponse(BaseModel):
    session_id: str
    query: str
    response: str


PROVIDER_UNAVAILABLE = "The AI provider is currently unavailable. Please try again later."
KEEPALIVE_SECONDS = 15


def _graph_input(message: str) -> dict:
    return {"messages": [("user", message)], "user_query": message, "response": ""}


def _config(session_id: str) -> dict:
    return {"configurable": {"thread_id": session_id}}


def _touch(session_id: str, message: str) -> None:
    try:
        conversation_store.touch(session_id, message)
    except Exception:
        logger.exception("Failed to update conversation metadata for session %s", session_id)


def _tool_failed(content) -> bool:
    try:
        return json.loads(content).get("error") is True
    except (ValueError, TypeError, AttributeError):
        return False


def _run_agent(message: str, session_id: str, emit) -> None:
    """Run the agent, reporting tool calls and answer text as they happen."""
    answer = ""
    for mode, data in agent_graph.stream(
        _graph_input(message),
        config=_config(session_id),
        stream_mode=["messages", "updates"],
    ):
        if mode == "messages":
            chunk, metadata = data
            if (
                isinstance(chunk, AIMessageChunk)
                and metadata.get("langgraph_node") == "process_query"
                and chunk.text
            ):
                emit("token", {"text": str(chunk.text)})
            continue

        if "process_query" in data:
            update = data["process_query"]
            for call in update["messages"][-1].tool_calls:
                emit("tool_start", {"name": call["name"]})
            answer = update.get("response", answer)
        elif "tools" in data:
            for result in data["tools"]["messages"]:
                emit("tool_end", {"name": result.name, "failed": _tool_failed(result.content)})

    if not answer:
        emit("error", {"status": 502, "detail": "The AI agent did not generate a response"})
        return

    _touch(session_id, message)
    emit("done", {"session_id": session_id, "query": message, "response": str(answer)})


@router.post("/chat/stream")
def chat_stream(request: ChatRequest):
    """
    Same as POST /chat, answered as server-sent events:
    session, tool_start, tool_end, token, then done or error.
    """
    session_id = request.session_id or str(uuid4())
    events: queue.Queue = queue.Queue()

    def emit(event: str, data: dict) -> None:
        events.put(f"event: {event}\ndata: {json.dumps(data)}\n\n")

    def work() -> None:
        try:
            _run_agent(request.message, session_id, emit)
        except LLMProviderError:
            logger.exception("LLM provider failed for session %s", session_id)
            emit("error", {"status": 503, "detail": PROVIDER_UNAVAILABLE})
        except Exception:
            logger.exception("Chat agent execution failed")
            emit("error", {"status": 500, "detail": "Unable to process the chat request"})
        finally:
            events.put(None)

    emit("session", {"session_id": session_id})
    # The agent runs on its own thread so it finishes even if the browser goes away.
    # A run cut off half way would leave a tool call without a result in the history.
    threading.Thread(target=contextvars.copy_context().run, args=(work,), daemon=True).start()

    def stream():
        while True:
            try:
                item = events.get(timeout=KEEPALIVE_SECONDS)
            except queue.Empty:
                yield ": keep-alive\n\n"
                continue
            if item is None:
                return
            yield item

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        # X-Accel-Buffering stops nginx from holding the events back.
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    session_id = request.session_id or str(uuid4())

    try:
        result = agent_graph.invoke(_graph_input(request.message), config=_config(session_id))

        answer = result.get("response")

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="The AI agent did not generate a response",
            )

        _touch(session_id, request.message)

        return ChatResponse(
            session_id=session_id,
            query=request.message,
            response=answer,
        )

    except HTTPException:
        raise

    except LLMProviderError:
        logger.exception("LLM provider failed for session %s", session_id)
        raise HTTPException(
            status_code=503,
            detail=PROVIDER_UNAVAILABLE,
        )

    except Exception:
        logger.exception("Chat agent execution failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to process the chat request",
        )