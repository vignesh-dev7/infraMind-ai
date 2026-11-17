from typing import TypedDict, Annotated
from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages


class AgentState(TypedDict):
    """
    Shared state maintained throughout the InfraMind AI agent workflow.
    """

    messages: Annotated[list[BaseMessage], add_messages]
    user_query: str
    response: str