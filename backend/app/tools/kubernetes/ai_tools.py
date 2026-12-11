from langchain_core.tools import tool

from app.tools.kubernetes.cluster import get_cluster_health
from app.tools.kubernetes.nodes import get_nodes
from app.tools.kubernetes.pods import get_pod_logs, get_pods
from app.tools.kubernetes.deployments import get_deployments
from app.tools.kubernetes.events import get_events
from app.tools.kubernetes.services import get_services
from app.tools.kubernetes.metrics import (
    get_node_metrics,
    get_pod_metrics,
    get_namespace_metrics,
    get_node_resource_health,
    get_pod_resource_health,
    get_pod_resource_config_analysis,
    get_resource_optimization_recommendations,
)


@tool
def cluster_health_tool() -> dict:
    """Get the overall health status of the Kubernetes cluster."""
    return get_cluster_health()


@tool
def nodes_tool() -> dict:
    """Retrieve information about all Kubernetes nodes."""
    return get_nodes()


@tool
def pods_tool(namespace: str = None) -> dict:
    """Retrieve Kubernetes pods. Optionally filter by namespace."""
    return get_pods(namespace)


@tool
def deployments_tool(namespace: str = None) -> dict:
    """Retrieve Kubernetes deployments. Optionally filter by namespace."""
    return get_deployments(namespace)


@tool
def events_tool(
    namespace: str = None,
    event_type: str = None,
) -> dict:
    """Retrieve Kubernetes events. Optionally filter by namespace and event type."""
    return get_events(namespace, event_type)


@tool
def node_metrics_tool() -> dict:
    """Retrieve CPU and memory usage metrics for Kubernetes nodes."""
    return get_node_metrics()


@tool
def pod_metrics_tool(namespace: str = None) -> dict:
    """Retrieve CPU and memory usage metrics for Kubernetes pods."""
    return get_pod_metrics(namespace)


@tool
def resource_recommendations_tool(namespace: str = None) -> dict:
    """Get Kubernetes resource optimization recommendations for containers."""
    return get_resource_optimization_recommendations(namespace)

@tool
def namespace_metrics_tool() -> dict:
    """Get aggregated CPU and memory usage across Kubernetes namespaces."""
    return get_namespace_metrics()


@tool
def node_resource_health_tool() -> dict:
    """Analyze CPU and memory resource health of Kubernetes nodes."""
    return get_node_resource_health()


@tool
def pod_resource_health_tool(namespace: str = None) -> dict:
    """Analyze CPU and memory resource health of Kubernetes pods."""
    return get_pod_resource_health(namespace)


@tool
def pod_resource_config_tool(namespace: str = None) -> dict:
    """Analyze pod resource requests, limits, and actual CPU and memory usage."""
    return get_pod_resource_config_analysis(namespace)


@tool
def services_tool(namespace: str = None) -> dict:
    """Retrieve Kubernetes Services with their type, ports, target ports,
    selector, and the ready and not-ready pods behind each Service
    (endpoints). Optionally filter by namespace. Use it when a Service does
    not route traffic, returns connection refused, or has no endpoints."""
    return get_services(namespace, include_endpoints=True)

# Keeps one noisy pod from filling the model's context.
MAX_LOG_LINES = 200
MAX_LOG_CHARS = 20_000


@tool
def pod_logs_tool(
    namespace: str,
    pod_name: str,
    container: str = None,
    tail_lines: int = 50,
    previous: bool = False,
) -> dict:
    """Read the last log lines of a pod. Give container if the pod has more than
    one, and previous=true for the run before the last restart (crashes). Find
    the exact pod name with pods_tool first."""
    lines = max(1, min(tail_lines, MAX_LOG_LINES))
    result = get_pod_logs(namespace, pod_name, container, lines, previous)
    # The newest lines matter most, so cut from the start.
    result["logs"] = (result["logs"] or "")[-MAX_LOG_CHARS:]
    return result


KUBERNETES_TOOLS = [
    cluster_health_tool,
    nodes_tool,
    pods_tool,
    deployments_tool,
    events_tool,
    node_metrics_tool,
    pod_metrics_tool,
    resource_recommendations_tool,
    namespace_metrics_tool,
    node_resource_health_tool,
    pod_resource_health_tool,
    pod_resource_config_tool,
    services_tool,
    pod_logs_tool,
]