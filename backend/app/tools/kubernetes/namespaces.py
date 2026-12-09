from app.tools.kubernetes.connection import get_kubernetes_clients

def get_namespaces():
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]
    namespaces = core_v1.list_namespace()

    result = []

    for namespace in namespaces.items:
        result.append({
            "name": namespace.metadata.name,
            "status": namespace.status.phase,
            "created_at": (
                namespace.metadata.creation_timestamp.isoformat()
                if namespace.metadata.creation_timestamp
                else None
            ),
            "labels": namespace.metadata.labels or {},
        })

    return {
        "total_namespaces": len(result),
        "namespaces": result,
    }