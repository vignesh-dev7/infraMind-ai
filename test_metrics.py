
from app.tools.kubernetes.connection import get_kubernetes_clients

clients = get_kubernetes_clients()
custom_api = clients["custom"]

metrics = custom_api.list_cluster_custom_object(
    group="metrics.k8s.io",
    version="v1beta1",
    plural="nodes",
)

print("Node Metrics API connection successful!")

for item in metrics["items"]:
    print({
        "node": item["metadata"]["name"],
        "cpu": item["usage"]["cpu"],
        "memory": item["usage"]["memory"],
    })
