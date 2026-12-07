---
title: Pod Evicted by Node Pressure
doc_type: runbook
category: nodes
tags: [evicted, eviction, memorypressure, diskpressure, pidpressure, nodes]
resources: [Pod, Node, Deployment]
last_verified: 2026-12-07
---

# Pod Evicted by Node Pressure

## Symptoms

A pod evicted by node pressure is a pod the kubelet stopped on purpose because its node was running out of memory, disk space or process IDs. In `kubectl get pods`, the pod shows STATUS `Evicted` or reason `Evicted` with phase `Failed`, and it is not restarted in place. If a Deployment or other controller owns it, a replacement pod is created, often on another node, while the failed pod object stays until it is cleaned up. Many evicted pods can pile up in a namespace. The pod's status message reads something like `The node was low on resource: memory` or `ephemeral-storage`. At the same time, the node shows `MemoryPressure`, `DiskPressure` or `PIDPressure` set to `True` and may get a taint such as `node.kubernetes.io/disk-pressure`, so new pods are not scheduled there.

## How to confirm

Pod eviction is confirmed from the evicted pod's status message and the node's pressure conditions. Use these read-only commands:

```bash
kubectl get pods -n <namespace> --field-selector status.phase=Failed
kubectl describe pod <pod> -n <namespace>
kubectl get events -A --field-selector reason=Evicted
kubectl describe node <node>
kubectl top nodes
kubectl top pods -n <namespace> --sort-by=memory
```

In `describe pod`, the `Status: Failed`, `Reason: Evicted` and `Message` lines name the resource that ran short, and for memory often the container's usage compared with its request. In `describe node`, look at `Conditions` for which pressure is `True`, at `Taints`, and at `Allocated resources`. Events with reasons such as `EvictionThresholdMet` or `FreeDiskSpaceFailed` show when the node crossed its threshold. Pods using much more memory than they requested are the first to be evicted, and BestEffort pods with no requests go before them.

## Common causes

Pods are evicted for a few common reasons, listed with the evidence for each, most likely first:

- **Memory pressure from pods using more than they requested.** Eviction message mentions memory and the node shows `MemoryPressure`; the evicted pods have low or no memory requests.
- **Disk pressure from container logs, images or emptyDir data.** Message mentions `ephemeral-storage` or `nodefs`, and the node shows `DiskPressure`.
- **Pod over its own ephemeral-storage limit.** Message says the container exceeded its local ephemeral storage limit.
- **Image filesystem full.** `imagefs` pressure with many unused images on the node.
- **PID exhaustion.** `PIDPressure` caused by a process spawning many threads or child processes.
- **Node too small for its workloads.** Repeated pressure on the same node even under normal load.

## Resolution

Pod eviction is resolved by relieving the pressure on the node and sizing pods correctly. These are cluster or workload changes and require operator action by someone with the right permissions.

- **Memory:** set memory requests close to real usage, so the scheduler does not overfill nodes, and fix workloads that use far more than they request.
- **Disk:** rotate and limit container logs, set `ephemeral-storage` requests and limits, move large temporary data to volumes, and remove unused images.
- **Pod storage limit:** raise the container's ephemeral storage limit, or reduce what it writes locally.
- **PID:** fix the runaway process, and set a pod PID limit in the kubelet.
- **Capacity:** add nodes or use larger nodes.

Evicted pod objects remain as records until removed. Cleaning them up is a delete action an operator must perform.

## Prevention

Eviction can be prevented by giving the scheduler accurate information and keeping node resources healthy. Set CPU, memory and ephemeral-storage requests and limits on every container, based on measured usage. Give critical workloads the Guaranteed QoS class by setting requests equal to limits, and use PriorityClasses so less important pods are evicted first. Configure log rotation on nodes and avoid writing large files to the container filesystem. Reserve resources for the kubelet and system services. Monitor node memory and disk usage, and alert before the kubelet's eviction thresholds are reached. Use PodDisruptionBudgets and several replicas, so an eviction does not cause an outage.

## How InfraMind helps

InfraMind AI helps investigate evictions with its read-only tools. `pods_tool` lists pods with the `Failed` phase and their node, so evicted pods and the nodes they came from can be grouped. `events_tool` with `event_type` set to `Warning` returns `Evicted` and `EvictionThresholdMet` events with messages naming the resource that ran out. `node_metrics_tool` and `node_resource_health_tool` show current CPU and memory usage per node and mark nodes at 80 or 90 percent memory as warning or critical. `pod_resource_config_tool` and `resource_recommendations_tool` list containers without memory requests or limits, which are evicted first. `nodes_tool` shows node capacity and allocatable values. Disk and PID pressure are not covered by InfraMind metrics, so check them with `kubectl describe node`. Changes must be made by an operator.
