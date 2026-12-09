from app.tools.kubernetes.connection import get_kubernetes_clients



def get_deployments(namespace=None):
    clients = get_kubernetes_clients()
    apps_v1 = clients["apps"]

    if namespace:
        deployments = apps_v1.list_namespaced_deployment(
            namespace=namespace
        )
    else:
        deployments = apps_v1.list_deployment_for_all_namespaces()

    result = []

    for deployment in deployments.items:
        spec = deployment.spec
        status = deployment.status

        containers = []

        for container in spec.template.spec.containers:
            containers.append({
                "name": container.name,
                "image": container.image,
            })

        conditions = []

        for condition in status.conditions or []:
            conditions.append({
                "type": condition.type,
                "status": condition.status,
                "reason": condition.reason,
                "message": condition.message,
            })

        desired = spec.replicas or 0
        ready = status.ready_replicas or 0
        available = status.available_replicas or 0

        result.append({
            "name": deployment.metadata.name,
            "namespace": deployment.metadata.namespace,
            "desired_replicas": desired,
            "ready_replicas": ready,
            "available_replicas": available,
            "updated_replicas": status.updated_replicas or 0,
            "unavailable_replicas": max(0, desired - available),
            "status": (
                "Healthy"
                if available >= desired
                else "Degraded"
            ),
            "strategy": spec.strategy.type if spec.strategy else None,
            "containers": containers,
            "conditions": conditions,
        })

    return {
        "total_deployments": len(result),
        "namespace_filter": namespace,
        "deployments": result,
    }
