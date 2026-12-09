import logging
from uuid import uuid4

from fastapi import APIRouter, HTTPException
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


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    session_id = request.session_id or str(uuid4())

    try:
        result = agent_graph.invoke(
            {
                "messages": [("user", request.message)],
                "user_query": request.message,
                "response": "",
            },
            config={
                "configurable": {
                    "thread_id": session_id,
                }
            },
        )

        answer = result.get("response")

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="The AI agent did not generate a response",
            )

        try:
            conversation_store.touch(session_id, request.message)
        except Exception:
            logger.exception(
                "Failed to update conversation metadata for session %s", session_id
            )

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
            detail="The AI provider is currently unavailable. Please try again later.",
        )

    except Exception:
        logger.exception("Chat agent execution failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to process the chat request",
        )