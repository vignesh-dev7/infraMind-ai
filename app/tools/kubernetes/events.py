
from app.tools.kubernetes.connection import get_kubernetes_clients
from datetime import datetime, timezone


def get_events(namespace=None, event_type=None):
    clients = get_kubernetes_clients()
    core_v1 = clients["core"]

    if namespace:
        events = core_v1.list_namespaced_event(
            namespace=namespace
        )
    else:
        events = core_v1.list_event_for_all_namespaces()

    result = []

    for event in events.items:
        if event_type and event.type != event_type:
            continue

        involved_object = event.involved_object

        event_time = (
            event.last_timestamp
            or event.event_time
            or event.metadata.creation_timestamp
        )

        result.append({
            "name": event.metadata.name,
            "namespace": event.metadata.namespace,
            "type": event.type,
            "reason": event.reason,
            "message": event.message,
            "count": event.count or 1,
            "first_timestamp": (
                event.first_timestamp.isoformat()
                if event.first_timestamp else None
            ),
            "last_timestamp": (
                event_time.isoformat()
                if event_time else None
            ),
            "involved_object": {
                "kind": involved_object.kind,
                "name": involved_object.name,
                "namespace": involved_object.namespace,
            },
        })

    result.sort(
        key=lambda item: item["last_timestamp"] or "",
        reverse=True
    )

    return {
        "total_events": len(result),
        "namespace_filter": namespace,
        "type_filter": event_type,
        "events": result,
    }
