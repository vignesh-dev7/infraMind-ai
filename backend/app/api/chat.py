import contextvars
import json
import logging
import queue
import threading
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessageChunk
from langgraph.types import Command
from pydantic import BaseModel, Field

from app.agents.graph import agent_graph
from app.llm.errors import LLMProviderError
from app.persistence.conversation_store import conversation_store
from app.tools.kubernetes.connection import UnknownClusterError, select_cluster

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
    # Set when the answer is waiting for the user to approve an action.
    pending_action: dict | None = None


class Decision(BaseModel):
    session_id: str = Field(min_length=1, max_length=128)
    action_id: str = Field(min_length=1, max_length=255)
    approved: bool


APPROVAL_NEEDED = "This change needs your approval."
# Conversations whose decision is being carried out right now.
_deciding: set[str] = set()
_deciding_lock = threading.Lock()


PROVIDER_UNAVAILABLE = "The AI provider is currently unavailable. Please try again later."
KEEPALIVE_SECONDS = 15


def _graph_input(message: str) -> dict:
    return {"messages": [("user", message)], "user_query": message, "response": ""}


def _config(session_id: str) -> dict:
    return {"configurable": {"thread_id": session_id}}


def pending_action(session_id: str) -> dict | None:
    """The action waiting for approval in this conversation, if any."""
    interrupts = agent_graph.get_state(_config(session_id)).interrupts
    return interrupts[0].value if interrupts else None


def _refuse_while_pending(session_id: str) -> None:
    # A new question now would leave the action's tool call without a result.
    if pending_action(session_id):
        raise HTTPException(409, "Approve or reject the pending action first.")


def _touch(session_id: str, message: str | None) -> None:
    try:
        conversation_store.touch(session_id, message)
    except Exception:
        logger.exception("Failed to update conversation metadata for session %s", session_id)


def _tool_failed(content) -> bool:
    try:
        return json.loads(content).get("error") is True
    except (ValueError, TypeError, AttributeError):
        return False


def _run_agent(graph_input, message: str, session_id: str, emit) -> None:
    """Run the agent, reporting tool calls and answer text as they happen."""
    answer = ""
    waiting = None
    for mode, data in agent_graph.stream(
        graph_input,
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

        if "__interrupt__" in data:
            waiting = data["__interrupt__"][0].value
        elif "process_query" in data:
            update = data["process_query"]
            for call in update["messages"][-1].tool_calls:
                emit("tool_start", {"name": call["name"]})
            answer = update.get("response", answer)
        else:
            for node in ("tools", "actions"):
                for result in data.get(node, {}).get("messages", []):
                    emit(
                        "tool_end",
                        {"name": result.name, "failed": _tool_failed(result.content)},
                    )

    if waiting:
        answer = APPROVAL_NEEDED
    if not answer:
        emit("error", {"status": 502, "detail": "The AI agent did not generate a response"})
        return

    _touch(session_id, message or None)
    emit(
        "done",
        {
            "session_id": session_id,
            "query": message,
            "response": str(answer),
            "pending_action": waiting,
        },
    )


def _stream_response(graph_input, message: str, session_id: str, finished=None):
    events: queue.Queue = queue.Queue()

    def emit(event: str, data: dict) -> None:
        events.put(f"event: {event}\ndata: {json.dumps(data)}\n\n")

    def work() -> None:
        try:
            _run_agent(graph_input, message, session_id, emit)
        except LLMProviderError:
            logger.exception("LLM provider failed for session %s", session_id)
            emit("error", {"status": 503, "detail": PROVIDER_UNAVAILABLE})
        except Exception:
            logger.exception("Chat agent execution failed")
            emit("error", {"status": 500, "detail": "Unable to process the chat request"})
        finally:
            if finished:
                finished()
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


@router.post("/chat/stream")
def chat_stream(request: ChatRequest):
    """
    Same as POST /chat, answered as server-sent events:
    session, tool_start, tool_end, token, then done or error.
    """
    session_id = request.session_id or str(uuid4())
    _refuse_while_pending(session_id)
    return _stream_response(_graph_input(request.message), request.message, session_id)


@router.post("/chat/confirm")
def chat_confirm(decision: Decision):
    """Approve or reject the waiting action; answers like /chat/stream."""
    session_id = decision.session_id
    with _deciding_lock:
        if session_id in _deciding:
            raise HTTPException(409, "This action is already being handled.")
        _deciding.add(session_id)

    def finished() -> None:
        _deciding.discard(session_id)

    try:
        waiting = pending_action(session_id)
        if not waiting or waiting["action_id"] != decision.action_id:
            raise HTTPException(409, "This action is no longer waiting for approval.")
        # Act on the cluster that was shown to the user, not the one selected now.
        try:
            select_cluster(waiting["cluster"])
        except UnknownClusterError as exc:
            raise HTTPException(409, str(exc))
        resume = Command(resume={"approved": decision.approved})
        return _stream_response(resume, "", session_id, finished)
    except Exception:
        finished()
        raise


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    session_id = request.session_id or str(uuid4())

    _refuse_while_pending(session_id)

    try:
        result = agent_graph.invoke(_graph_input(request.message), config=_config(session_id))

        waiting = result.get("__interrupt__")
        answer = APPROVAL_NEEDED if waiting else result.get("response")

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
            pending_action=waiting[0].value if waiting else None,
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