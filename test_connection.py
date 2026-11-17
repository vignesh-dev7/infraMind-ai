
from app.tools.kubernetes.connection import get_kubernetes_clients

clients = get_kubernetes_clients()

print("Kubernetes connection successful!")

version = clients["version"].get_code()
print("Kubernetes version:", version.git_version)

nodes = clients["core"].list_node()
print("Total nodes:", len(nodes.items))
