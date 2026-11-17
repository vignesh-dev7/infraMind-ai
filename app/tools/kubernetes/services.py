from app.tools.kubernetes.connection import get_kubernetes_clients

def get_services(namespace=None):
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]

    if namespace:
        services = core_v1.list_namespaced_service(
            namespace=namespace
        )
    else:
        services = core_v1.list_service_for_all_namespaces()

    result = []

    for service in services.items:
        spec = service.spec

        ports = []

        for port in spec.ports or []:
            ports.append({
                "name": port.name,
                "port": port.port,
                "target_port": str(port.target_port),
                "node_port": port.node_port,
                "protocol": port.protocol,
            })

        result.append({
            "name": service.metadata.name,
            "namespace": service.metadata.namespace,
            "type": spec.type,
            "cluster_ip": spec.cluster_ip,
            "external_ips": spec.external_ips or [],
            "ports": ports,
            "selector": spec.selector or {},
            "external_name": spec.external_name,
        })

    return {
        "total_services": len(result),
        "namespace_filter": namespace,
        "services": result,
    }
