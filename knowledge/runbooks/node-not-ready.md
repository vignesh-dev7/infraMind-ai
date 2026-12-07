---
title: Node NotReady
doc_type: runbook
category: nodes
tags: [notready, nodes, kubelet, node-conditions, network]
resources: [Node, Pod, DaemonSet]
last_verified: 2026-12-07
---

# Node NotReady

## Symptoms

A NotReady node is a node whose kubelet is not reporting healthy to the control plane, so Kubernetes stops trusting it for new pods. In `kubectl get nodes` the STATUS column shows `NotReady` instead of `Ready`, sometimes with `SchedulingDisabled` as well. After about five minutes, pods on that node are marked for eviction: they show `Terminating` or `Unknown`, and Deployments create replacement pods on other nodes. Events such as `NodeNotReady` appear, and `Ready` turns `False` or `Unknown` in the node conditions. Workloads that only run on that node, such as pods using local storage or tied to it by a node selector, become unavailable. When several nodes go NotReady at once, the cluster may not have enough capacity, and new pods stay Pending.

## How to confirm

A NotReady node is confirmed by reading its conditions and the time of its last heartbeat. Use these read-only commands:

```bash
kubectl get nodes
kubectl describe node <node>
kubectl get events -A --field-selector involvedObject.kind=Node
kubectl get pods -A --field-selector spec.nodeName=<node>
kubectl get pods -n kube-system -o wide
```

In `describe node`, check the `Conditions` table. `Ready Unknown` with the message `Kubelet stopped posting node status` means the control plane lost contact with the kubelet, because the node is down, the kubelet stopped, or the network between them broke. `Ready False` with a message about the container runtime or network plugin means the kubelet is running but something it depends on is not. `MemoryPressure`, `DiskPressure` or `PIDPressure` set to `True` show resource exhaustion. Check `LastHeartbeatTime` to see when the node was last healthy. Also check whether the network plugin and kube-proxy pods for that node are running in `kube-system`.

## Common causes

Nodes become NotReady for a few common reasons, listed with the evidence for each, most likely first:

- **Node is down or restarting.** `Ready Unknown`, no recent heartbeat, and the machine is not reachable.
- **Kubelet stopped or crashing.** `Kubelet stopped posting node status`, while the machine itself is up.
- **Container runtime failure.** `Ready False` with a message such as `container runtime is down` or `PLEG is not healthy`.
- **Network plugin not ready.** `NetworkPluginNotReady` or `cni plugin not initialized`, and the CNI pod on that node is failing.
- **Resource exhaustion.** `DiskPressure`, `MemoryPressure` or `PIDPressure` is `True`; full disks often break the kubelet or runtime.
- **Expired kubelet certificate or clock skew.** Kubelet logs show TLS or certificate errors.

## Resolution

A NotReady node is fixed by restoring the component that stopped reporting. These are node and cluster changes and require operator action by someone with access to the node and the cluster.

- **Node down:** power on or restart the machine through the platform, or replace it if it is lost.
- **Kubelet or runtime:** on the node, check and restart the kubelet and container runtime services and read their system logs.
- **Network plugin:** fix the failing CNI DaemonSet pod and its configuration for that node.
- **Resource exhaustion:** free disk space by removing unused images and logs, or add memory or disk.
- **Certificates or clock:** renew the kubelet certificate and fix time synchronization.

While investigating, the node can be cordoned and drained so workloads move elsewhere. When it reports `Ready` again, uncordon it. If a node cannot be recovered, remove it and add a new one.

## Prevention

NotReady nodes can be reduced with healthy node operations. Monitor disk, memory and PID usage on every node and alert well before pressure thresholds are reached. Rotate container logs and clean up unused images automatically. Reserve resources for system services with kubelet `system-reserved` and `kube-reserved`, so workloads cannot starve the kubelet. Enable automatic kubelet certificate rotation and time synchronization on all nodes. Run enough nodes and replicas, with PodDisruptionBudgets and pod anti-affinity, so losing one node does not take an application down. Use managed node groups or node auto-repair where the platform offers them. Upgrade nodes one at a time with cordon and drain, and keep node operating system images consistent.

## How InfraMind helps

InfraMind AI detects NotReady nodes with its read-only tools. `cluster_health_tool` reports the total, ready and unhealthy node counts and marks the cluster `Degraded` when any node is not Ready. `nodes_tool` lists each node with its Ready status, Kubernetes version, operating system, architecture, and capacity and allocatable values. `events_tool` returns Warning events, such as `NodeNotReady` and pressure events, with timestamps. `pods_tool` shows pods on the affected node that are stuck or being replaced, and `deployments_tool` shows Deployments that lost available replicas. `node_metrics_tool` and `node_resource_health_tool` show CPU and memory use on nodes that are still reporting, which helps spot nodes near exhaustion. InfraMind cannot log in to nodes or restart services, so recovery must be done by an operator.
