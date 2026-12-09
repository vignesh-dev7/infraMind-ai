---
title: Pod Stuck in Pending
doc_type: runbook
category: scheduling
tags: [pending, scheduling, failedscheduling, taints, affinity, pvc, resources]
resources: [Pod, Node, PersistentVolumeClaim, StorageClass]
last_verified: 2026-12-07
---

# Pod Stuck in Pending

## Symptoms

A pod stuck in Pending is a pod that has been accepted by the API server but has not been placed on a node, or is placed but cannot start yet. In `kubectl get pods` the STATUS is `Pending`, READY is `0/1`, and the NODE column in `-o wide` output is `<none>` when scheduling failed. The pod stays like this for minutes or hours instead of seconds. The most common event is `FailedScheduling` from `default-scheduler`, with a message such as `0/3 nodes are available: 2 Insufficient memory, 1 node(s) had untolerated taint`. A Deployment with pending pods shows fewer available replicas than desired, and a scale-up seems to do nothing. If a pod is on a node but still Pending, it is usually waiting for volumes to attach or images to pull.

## How to confirm

A Pending pod is diagnosed from the scheduler's message in its events and from the node and volume state. Use these read-only commands:

```bash
kubectl describe pod <pod> -n <namespace>
kubectl get events -n <namespace> --field-selector reason=FailedScheduling
kubectl get nodes
kubectl describe node <node>
kubectl get pvc -n <namespace>
kubectl top nodes
```

The `FailedScheduling` message counts how many nodes were rejected and why. `Insufficient cpu` or `Insufficient memory` means no node has enough unrequested capacity; compare the pod's requests with each node's `Allocated resources` in `describe node`. `untolerated taint` means nodes are tainted and the pod has no matching toleration. `didn't match Pod's node affinity/selector` points to `nodeSelector` or affinity rules. `pod has unbound immediate PersistentVolumeClaims` means a PVC is `Pending`. `Too many pods` means the node's pod limit is reached. If there is no event at all, check whether the scheduler is running in `kube-system`.

## Common causes

Pods stay Pending for a few common reasons, listed with the evidence for each, most likely first:

- **Not enough requested capacity.** `Insufficient cpu` or `Insufficient memory` in the event. Nodes may look idle in `kubectl top` but be fully reserved by requests.
- **Taints without tolerations.** `had untolerated taint` with a key such as `node-role.kubernetes.io/control-plane` or a custom dedicated-node taint.
- **nodeSelector or affinity matches no node.** `didn't match Pod's node affinity/selector`, often a label typo or a label missing from new nodes.
- **Pod anti-affinity or topology spread rules.** `didn't match pod anti-affinity rules` when there are fewer nodes than replicas.
- **PVC not bound.** The PVC is `Pending` because no StorageClass, no matching PersistentVolume, or a volume in a different zone.
- **Node pod limit or NotReady nodes.** `Too many pods`, or nodes are NotReady or cordoned.

## Resolution

A Pending pod is resolved by giving the scheduler a node it is allowed to use. These are cluster changes and require operator action by someone with the right permissions.

- **Capacity:** add nodes or enable the cluster autoscaler, remove unused workloads, or lower over-sized requests after checking real usage.
- **Taints:** add a matching toleration to the pod if it is meant to run on those nodes, or remove the taint if it was added by mistake.
- **Selector or affinity:** fix the label in the pod spec, or add the missing label to the intended nodes.
- **Anti-affinity or spread:** add nodes, or relax `requiredDuringScheduling` rules to `preferredDuringScheduling`.
- **PVC:** set a valid `storageClassName`, install a storage provisioner, or create a matching PersistentVolume. With zonal storage, use a StorageClass with `volumeBindingMode: WaitForFirstConsumer`.
- **Pod limit or NotReady nodes:** fix the nodes or add more.

The scheduler retries automatically, so the pod starts as soon as a node fits.

## Prevention

Pending pods can be prevented with capacity planning and consistent scheduling rules. Set resource requests from measured usage rather than guesses, so capacity is not reserved without being used. Watch allocated requests per node, not only actual usage, because scheduling is based on requests. Use a cluster autoscaler where the platform supports it. Document every taint and the workloads allowed on tainted nodes, and keep node labels consistent when nodes are replaced or added. Prefer soft affinity rules unless a hard rule is truly needed. Give every cluster a default StorageClass with a working provisioner, and test PVC creation after storage changes. Use ResourceQuotas and LimitRanges, so one team cannot reserve all capacity, and set PriorityClasses so critical workloads can be scheduled first.

## How InfraMind helps

InfraMind AI helps diagnose Pending pods with its read-only tools. `pods_tool` lists pods in the `Pending` phase, with a node of none when they were never scheduled. `events_tool` with `event_type` set to `Warning` returns `FailedScheduling` events whose message explains why each node was rejected. `nodes_tool` shows every node's Ready status and its allocatable CPU, memory and pod count, which can be compared with the pod's requests. `node_metrics_tool` and `node_resource_health_tool` show current node usage. `pod_resource_config_tool` shows the CPU and memory requests of existing pods, which helps find over-sized requests that reserve capacity without using it. `cluster_health_tool` shows NotReady nodes that reduce capacity. InfraMind cannot reschedule pods or change nodes, so fixes must be applied by an operator.
