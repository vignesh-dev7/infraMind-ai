from app.tools.kubernetes.connection import get_kubernetes_clients

def get_pods(namespace=None):
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]

    if namespace:
        pods = core_v1.list_namespaced_pod(
            namespace=namespace
        )
    else:
        pods = core_v1.list_pod_for_all_namespaces()

    result = []

    for pod in pods.items:
        container_statuses = pod.status.container_statuses or []

        restart_count = sum(
            container.restart_count
            for container in container_statuses
        )

        container_states = []

        for container in container_statuses:
            state = container.state

            if state.waiting:
                state_name = state.waiting.reason
            elif state.terminated:
                state_name = state.terminated.reason or "Terminated"
            elif state.running:
                state_name = "Running"
            else:
                state_name = "Unknown"

            container_states.append({
                "name": container.name,
                "ready": container.ready,
                "restart_count": container.restart_count,
                "state": state_name,
            })

        result.append({
            "name": pod.metadata.name,
            "namespace": pod.metadata.namespace,
            "status": pod.status.phase,
            "node": pod.spec.node_name,
            "pod_ip": pod.status.pod_ip,
            "restart_count": restart_count,
            "containers": container_states,
            "created_at": (
                pod.metadata.creation_timestamp.isoformat()
                if pod.metadata.creation_timestamp
                else None
            ),
        })

    return {
        "total_pods": len(result),
        "namespace_filter": namespace,
        "pods": result,
    }

def get_pod_logs(
    namespace: str,
    pod_name: str,
    container: str = None,
    tail_lines: int = 100,
    previous: bool = False,
):
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]

    logs = core_v1.read_namespaced_pod_log(
        name=pod_name,
        namespace=namespace,
        container=container,
        tail_lines=tail_lines,
        previous=previous,
        timestamps=True,
    )

    return {
        "namespace": namespace,
        "pod_name": pod_name,
        "container": container,
        "previous": previous,
        "tail_lines": tail_lines,
        "logs": logs,
    }