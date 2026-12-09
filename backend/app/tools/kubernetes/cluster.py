
from app.tools.kubernetes.connection import get_kubernetes_clients


def get_cluster_health():
    """
    Retrieve Kubernetes version and node health.
    """

    clients = get_kubernetes_clients()

    version_info = clients["version"].get_code()
    nodes = clients["core"].list_node()

    total_nodes = len(nodes.items)
    ready_nodes = 0
    node_details = []

    for node in nodes.items:
        conditions = node.status.conditions or []

        ready_condition = next(
            (
                condition
                for condition in conditions
                if condition.type == "Ready"
            ),
            None,
        )

        is_ready = (
            ready_condition is not None
            and ready_condition.status == "True"
        )

        if is_ready:
            ready_nodes += 1

        node_details.append({
            "name": node.metadata.name,
            "status": "Ready" if is_ready else "NotReady",
            "kubernetes_version": node.status.node_info.kubelet_version,
            "architecture": node.status.node_info.architecture,
        })

    return {
        "cluster_version": version_info.git_version,
        "total_nodes": total_nodes,
        "ready_nodes": ready_nodes,
        "unhealthy_nodes": total_nodes - ready_nodes,
        "cluster_status": (
            "Healthy"
            if total_nodes > 0 and ready_nodes == total_nodes
            else "Degraded"
        ),
        "nodes": node_details,
    }
