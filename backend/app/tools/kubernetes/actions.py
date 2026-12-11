"""
Controlled cluster actions: restart a deployment, change a container image,
delete a pod. Off unless ACTIONS_ENABLED=true.

Nothing here runs on the model's say-so alone: the agent pauses and the user
approves each change (app/agents/approval.py).
"""

import os
import re
import shlex
from datetime import datetime, timezone

from kubernetes.client.exceptions import ApiException
from langchain_core.tools import tool

from app.tools.kubernetes.connection import active_cluster, get_kubernetes_clients
from app.tools.kubernetes.kubectl import (
    CommandRefused,
    kubectl_enabled,
    parse_command,
    run_command,
)

# Never changed by InfraMind, whatever the cluster's RBAC allows.
DEFAULT_PROTECTED = "kube-system,kube-public,kube-node-lease,inframind"

NAME_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$")
IMAGE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,254}$")


class ActionRefused(Exception):
    """The action is not allowed; the message says why."""


def actions_enabled() -> bool:
    return os.getenv("ACTIONS_ENABLED", "false").lower() == "true"


def protected_namespaces() -> set[str]:
    raw = os.getenv("ACTIONS_PROTECTED_NAMESPACES") or DEFAULT_PROTECTED
    return {name.strip() for name in raw.split(",") if name.strip()}


# The tools only describe the calls the model may make. They never execute.


@tool
def restart_deployment_tool(namespace: str, name: str) -> str:
    """Restart all pods of a deployment (rolling restart). Needs user approval."""
    raise ActionRefused("Actions run only through the approval step.")


@tool
def set_deployment_image_tool(namespace: str, name: str, container: str, image: str) -> str:
    """Change the image of one container in a deployment. Needs user approval."""
    raise ActionRefused("Actions run only through the approval step.")


@tool
def delete_pod_tool(namespace: str, name: str) -> str:
    """Delete a pod so that its controller creates a new one. Needs user approval."""
    raise ActionRefused("Actions run only through the approval step.")


@tool
def kubectl_tool(command: str, manifest: str | None = None) -> str:
    """
    Run one kubectl command that changes the cluster. Needs user approval.

    Allowed: scale, rollout restart|undo|pause|resume, set image|resources|env,
    label, annotate, delete job, create job --from=cronjob/NAME, apply -f -
    (give the YAML in manifest), cordon, uncordon, drain. Name the namespace
    with -n (not for node commands). One command, no pipes or shell syntax.
    """
    raise ActionRefused("Actions run only through the approval step.")


ACTION_TOOLS = [restart_deployment_tool, set_deployment_image_tool, delete_pod_tool]
ACTION_NAMES = {t.name for t in [*ACTION_TOOLS, kubectl_tool]}


def available_tools() -> list:
    """The action tools the model is told about."""
    if not actions_enabled():
        return []
    return ACTION_TOOLS + ([kubectl_tool] if kubectl_enabled() else [])


def _parse(args: dict) -> dict:
    if not actions_enabled() or not kubectl_enabled():
        raise ActionRefused("kubectl commands are turned off (KUBECTL_ENABLED).")
    return parse_command(args.get("command", ""), args.get("manifest"), protected_namespaces())


def _checked(args: dict, key: str, pattern: re.Pattern = NAME_RE) -> str:
    value = str(args.get(key) or "")
    if not pattern.match(value):
        raise ActionRefused(f"Invalid or missing {key}.")
    return value


def _restart_patch() -> dict:
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return {
        "spec": {
            "template": {
                "metadata": {"annotations": {"kubectl.kubernetes.io/restartedAt": stamp}}
            }
        }
    }


def _image_patch(container: str, image: str) -> dict:
    return {"spec": {"template": {"spec": {"containers": [{"name": container, "image": image}]}}}}


def _run(tool_name: str, args: dict, dry_run: bool) -> str:
    """Validate the request and make the call. Returns what changes, in words."""
    if not actions_enabled():
        raise ActionRefused("Actions are turned off (ACTIONS_ENABLED).")
    if tool_name not in ACTION_NAMES:
        raise ActionRefused("Unknown action.")

    namespace = _checked(args, "namespace")
    name = _checked(args, "name")
    if namespace in protected_namespaces():
        raise ActionRefused(f"Namespace {namespace} is protected from changes.")

    clients = get_kubernetes_clients()
    extra = {"dry_run": "All"} if dry_run else {}

    if tool_name == "delete_pod_tool":
        pod = clients["core"].read_namespaced_pod(name, namespace)
        owners = pod.metadata.owner_references or []
        if not owners:
            raise ActionRefused(
                f"Pod {name} has no controller, so it would not be created again."
            )
        clients["core"].delete_namespaced_pod(name, namespace, **extra)
        return f"Delete pod {name}; its {owners[0].kind} creates a replacement."

    deployment = clients["apps"].read_namespaced_deployment(name, namespace)

    if tool_name == "restart_deployment_tool":
        clients["apps"].patch_namespaced_deployment(name, namespace, _restart_patch(), **extra)
        return f"Rolling restart of deployment {name} ({deployment.spec.replicas} replicas)."

    container = _checked(args, "container")
    image = _checked(args, "image", IMAGE_RE)
    current = {c.name: c.image for c in deployment.spec.template.spec.containers}
    if container not in current:
        raise ActionRefused(f"Deployment {name} has no container {container}.")
    if current[container] == image:
        raise ActionRefused(f"Container {container} already uses {image}.")
    clients["apps"].patch_namespaced_deployment(
        name, namespace, _image_patch(container, image), **extra
    )
    return f"Change image of {container} in deployment {name}: {current[container]} -> {image}."


def plan_action(tool_name: str, args: dict) -> dict:
    """Check an action with a server-side dry run and describe it for approval."""
    if tool_name == "kubectl_tool":
        try:
            parsed = _parse(args)
            preview = run_command(parsed, dry_run=True)
        except CommandRefused as exc:
            raise ActionRefused(str(exc)) from exc
        # The approver sees exactly what will run, then what kubectl expects.
        parts = [shlex.join(["kubectl", *parsed["argv"]]), parsed["manifest"], f"Check: {preview}"]
        if parsed["verb"] == "drain":
            parts.append("Draining evicts pods from every namespace on this node.")
        return {
            "action": "kubectl",
            "cluster": active_cluster(),
            "namespace": parsed["namespace"],
            "target": parsed["target"][:255],
            "summary": "\n\n".join(p.strip() for p in parts if p),
        }
    summary = _run(tool_name, args, dry_run=True)
    return {
        "action": tool_name.removesuffix("_tool"),
        "cluster": active_cluster(),
        "namespace": args["namespace"],
        "target": args["name"],
        "summary": summary,
    }


def execute_action(tool_name: str, args: dict) -> str:
    if tool_name == "kubectl_tool":
        try:
            parsed = _parse(args)
            return run_command(parsed, dry_run=False)
        except CommandRefused as exc:
            raise ActionRefused(str(exc)) from exc
    return _run(tool_name, args, dry_run=False)


def describe_failure(exc: Exception) -> str:
    if isinstance(exc, ApiException) and exc.status == 403:
        return (
            "Kubernetes RBAC does not allow InfraMind to make this change "
            "(see inframind-operator-rbac.yaml)."
        )
    return str(exc)
