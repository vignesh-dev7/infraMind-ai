"""
The graph node for actions: check, pause for the user's decision, execute.

It is separate from the read-only ToolNode because the node runs again from
the top when the user answers, so nothing before interrupt() may change
anything.
"""

import json
import logging

from langchain_core.messages import ToolMessage
from langchain_core.runnables import RunnableConfig
from langgraph.types import interrupt

from app.persistence import action_audit
from app.tools.kubernetes.actions import (
    ACTION_NAMES,
    ActionRefused,
    describe_failure,
    execute_action,
    plan_action,
)
from app.tools.kubernetes.errors import classify_tool_error

logger = logging.getLogger(__name__)


def _message(call: dict, error: bool, text: str) -> ToolMessage:
    return ToolMessage(
        content=json.dumps({"error": error, "message": text}),
        name=call["name"],
        tool_call_id=call["id"],
        status="error" if error else "success",
    )


def _decide(call: dict, session_id: str) -> ToolMessage:
    try:
        plan = plan_action(call["name"], call["args"])
    except ActionRefused as exc:
        return _message(call, True, str(exc))
    except Exception as exc:
        if getattr(exc, "status", None) == 403:
            return _message(call, True, describe_failure(exc))
        return _message(call, True, classify_tool_error(exc)["message"])

    action_id = f"{session_id}:{call['id']}"[:255]
    # Pauses the graph here; returns the user's answer when it is resumed.
    decision = interrupt({"action_id": call["id"], **plan})

    approved = bool(decision.get("approved"))
    if not action_audit.claim(
        action_id, session_id, plan, "executing" if approved else "rejected"
    ):
        return _message(call, True, "This action was already decided. Check the cluster.")
    if not approved:
        return _message(call, True, "The user rejected this action. Nothing was changed.")

    try:
        done = execute_action(call["name"], call["args"])
    except Exception as exc:
        logger.warning("Action %s failed: %s", plan["action"], type(exc).__name__)
        reason = describe_failure(exc)
        action_audit.finish(action_id, "failed", reason)
        return _message(call, True, f"The action failed: {reason}")

    logger.info("Action %s on %s/%s succeeded", plan["action"], plan["namespace"], plan["target"])
    action_audit.finish(action_id, "succeeded", done)
    return _message(call, False, f"Done. {done}")


def run_action(state, config: RunnableConfig) -> dict:
    """Handle one action; any other call in the same reply is not run."""
    calls = state["messages"][-1].tool_calls
    chosen = next(call for call in calls if call["name"] in ACTION_NAMES)
    session_id = config["configurable"]["thread_id"]
    return {
        "messages": [
            _decide(call, session_id)
            if call is chosen
            else _message(call, True, "Not run. Call one action at a time, on its own.")
            for call in calls
        ]
    }
