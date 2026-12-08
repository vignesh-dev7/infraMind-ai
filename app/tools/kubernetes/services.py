from app.tools.kubernetes.connection import get_kubernetes_clients

# Pod names listed per Service and state; counts are always complete.
MAX_ENDPOINT_NAMES = 10


def _address_name(address) -> str:
    """Pod name behind an endpoint address, or its IP when there is no pod."""
    if address.target_ref and address.target_ref.name:
        return address.target_ref.name
    return address.ip


def _endpoint_summary(endpoints) -> dict:
    """Count ready and not-ready addresses in an Endpoints object."""
    ready = []
    not_ready = []

    if endpoints is not None:
        for subset in endpoints.subsets or []:
            ready.extend(_address_name(a) for a in subset.addresses or [])
            not_ready.extend(
                _address_name(a) for a in subset.not_ready_addresses or []
            )

    return {
        "ready_count": len(ready),
        "not_ready_count": len(not_ready),
        "ready": ready[:MAX_ENDPOINT_NAMES],
        "not_ready": not_ready[:MAX_ENDPOINT_NAMES],
    }


def _list_endpoints(core_v1, namespace=None) -> dict:
    """Map (namespace, name) to the Endpoints object of the same name."""
    if namespace:
        items = core_v1.list_namespaced_endpoints(namespace=namespace).items
    else:
        items = core_v1.list_endpoints_for_all_namespaces().items

    return {(e.metadata.namespace, e.metadata.name): e for e in items}


def get_services(namespace=None, include_endpoints=False):
    """
    List Services. With include_endpoints, each Service also gets the
    ready and not-ready pods behind it (one extra API call, read-only).
    """
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]

    if namespace:
        services = core_v1.list_namespaced_service(
            namespace=namespace
        )
    else:
        services = core_v1.list_service_for_all_namespaces()

    endpoints_by_service = (
        _list_endpoints(core_v1, namespace) if include_endpoints else {}
    )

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

        item = {
            "name": service.metadata.name,
            "namespace": service.metadata.namespace,
            "type": spec.type,
            "cluster_ip": spec.cluster_ip,
            "external_ips": spec.external_ips or [],
            "ports": ports,
            "selector": spec.selector or {},
            "external_name": spec.external_name,
        }

        if include_endpoints:
            if spec.type == "ExternalName":
                # DNS alias to an outside name: Kubernetes keeps no endpoints.
                item["endpoints"] = None
            else:
                key = (service.metadata.namespace, service.metadata.name)
                item["endpoints"] = _endpoint_summary(endpoints_by_service.get(key))
                if not spec.selector:
                    item["endpoints"]["note"] = (
                        "Service has no selector; its endpoints are managed manually."
                    )

        result.append(item)

    return {
        "total_services": len(result),
        "namespace_filter": namespace,
        "services": result,
    }
