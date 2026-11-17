from app.tools.kubernetes.connection import get_kubernetes_clients

def get_nodes():
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]
    
    nodes = core_v1.list_node()

    result = []

    for node in nodes.items:
        ready_condition = next(
            (
                condition
                for condition in (node.status.conditions or [])
                if condition.type == "Ready"
            ),
            None,
        )

        is_ready = (
            ready_condition is not None
            and ready_condition.status == "True"
        )

        result.append({
            "name": node.metadata.name,
            "status": "Ready" if is_ready else "NotReady",
            "kubernetes_version": node.status.node_info.kubelet_version,
            "architecture": node.status.node_info.architecture,
            "os": node.status.node_info.operating_system,
            "capacity": {
                "cpu": node.status.capacity.get("cpu"),
                "memory": node.status.capacity.get("memory"),
                "pods": node.status.capacity.get("pods"),
            },
            "allocatable": {
                "cpu": node.status.allocatable.get("cpu"),
                "memory": node.status.allocatable.get("memory"),
                "pods": node.status.allocatable.get("pods"),
            },
        })

    return {
        "total_nodes": len(result),
        "ready_nodes": sum(
            1 for node in result if node["status"] == "Ready"
        ),
        "nodes": result,
    }