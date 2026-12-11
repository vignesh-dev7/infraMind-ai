"""Conversation management API: list, inspect, rename, clear and delete sessions."""

import logging
import uuid
from typing import Any, Literal, Optional

from fastapi import APIRouter, HTTPException, Query, Response, status
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from pydantic import BaseModel, Field

from app.agents.graph import agent_graph
from app.persistence import action_audit
from app.persistence.checkpoint import checkpointer
from app.persistence.conversation_store import (
    ConversationExistsError,
    conversation_store,
)

logger = logging.getLogger(__name__)

router = APIRouter()


# ---------- Schemas ----------

class ConversationCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)


class ConversationRename(BaseModel):
    title: str = Field(min_length=1, max_length=255)


class Conversation(BaseModel):
    session_id: str
    title: str
    created_at: str
    updated_at: str


class ConversationList(BaseModel):
    total: int
    limit: int
    offset: int
    conversations: list[Conversation]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant", "tool"]
    content: str
    tool_calls: Optional[list[str]] = None  # assistant tool requests (include_tools only)
    tool_name: Optional[str] = None         # tool results (include_tools only)


class ConversationMessages(BaseModel):
    session_id: str
    messages: list[ChatMessage]
    pending_action: Optional[dict] = None  # waiting for approval


# ---------- Helpers ----------

def _get_or_404(session_id: str) -> dict:
    record = conversation_store.get(session_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return record


def _thread_config(session_id: str) -> dict:
    return {"configurable": {"thread_id": session_id}}


def _text(content: Any) -> str:
    """Normalize message content: str, or a list of parts (Gemini) -> str."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for part in content:
            if isinstance(part, str):
                parts.append(part)
            elif isinstance(part, dict) and part.get("type") == "text":
                parts.append(part.get("text", ""))
        return "".join(parts)
    return str(content) if content is not None else ""


# ---------- Endpoints ----------

@router.get("/actions")
def list_actions(limit: int = Query(default=50, ge=1, le=200)):
    """Approved and rejected actions, newest first."""
    return {"actions": action_audit.recent(limit)}


@router.post(
    "/conversations",
    response_model=Conversation,
    status_code=status.HTTP_201_CREATED,
)
def create_conversation(body: Optional[ConversationCreate] = None):
    session_id = str(uuid.uuid4())
    title = body.title.strip() if body and body.title and body.title.strip() else None
    try:
        conversation_store.create(session_id, title)
    except ConversationExistsError:
        # Practically impossible with uuid4, but keep the contract explicit.
        raise HTTPException(status_code=409, detail="Conversation already exists")
    return _get_or_404(session_id)


@router.get("/conversations", response_model=ConversationList)
def list_conversations(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    return {
        "total": conversation_store.count(),
        "limit": limit,
        "offset": offset,
        "conversations": conversation_store.list_conversations(limit=limit, offset=offset),
    }


@router.get("/conversations/{session_id}", response_model=Conversation)
def get_conversation(session_id: str):
    return _get_or_404(session_id)


@router.get("/conversations/{session_id}/messages", response_model=ConversationMessages)
def get_conversation_messages(
    session_id: str,
    include_tools: bool = Query(default=False),
):
    _get_or_404(session_id)

    state = agent_graph.get_state(_thread_config(session_id))
    raw_messages = (state.values or {}).get("messages", [])

    messages: list[dict] = []
    for msg in raw_messages:
        if isinstance(msg, HumanMessage):
            messages.append({"role": "user", "content": _text(msg.content)})

        elif isinstance(msg, AIMessage):
            if msg.tool_calls:
                if include_tools:
                    messages.append({
                        "role": "assistant",
                        "content": _text(msg.content),
                        "tool_calls": [tc["name"] for tc in msg.tool_calls],
                    })
            else:
                text = _text(msg.content)
                if text:
                    messages.append({"role": "assistant", "content": text})

        elif isinstance(msg, ToolMessage) and include_tools:
            messages.append({
                "role": "tool",
                "content": _text(msg.content),
                "tool_name": msg.name,
            })

    return {
        "session_id": session_id,
        "messages": messages,
        "pending_action": state.interrupts[0].value if state.interrupts else None,
    }


@router.patch("/conversations/{session_id}", response_model=Conversation)
def rename_conversation(session_id: str, body: ConversationRename):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Title must not be blank")
    record = conversation_store.rename(session_id, title)
    if record is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return record


@router.delete("/conversations/{session_id}/messages", response_model=Conversation)
def clear_conversation(session_id: str):
    """Delete checkpoint history, keep metadata, bump updated_at."""
    _get_or_404(session_id)
    checkpointer.delete_thread(session_id)
    conversation_store.touch(session_id)
    return _get_or_404(session_id)


@router.delete("/conversations/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(session_id: str):
    """Delete checkpoints first, then the metadata record."""
    _get_or_404(session_id)
    checkpointer.delete_thread(session_id)
    conversation_store.delete(session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)