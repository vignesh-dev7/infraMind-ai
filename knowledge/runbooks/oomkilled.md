---
title: OOMKilled Containers
doc_type: runbook
category: resources
tags: [oomkilled, memory, exit-code-137, limits, restarts]
resources: [Pod, Deployment, Node]
last_verified: 2026-12-07
---

# OOMKilled Containers

## Symptoms

OOMKilled means a container was stopped by the Linux kernel because it used more memory than it was allowed. The container's last state shows reason `OOMKilled` and exit code `137`. In `kubectl get pods`, the RESTARTS count goes up, and the pod may show `OOMKilled` briefly and then `CrashLoopBackOff` if it keeps running out of memory soon after each start. Users see dropped requests, failed jobs or a service that resets every so often. When the container hits its own memory limit, only that container is killed. When the whole node runs out of memory, the kernel can kill processes in several pods, and the kubelet may also evict pods with the reason `Evicted` (see the pod evicted runbook).

## How to confirm

OOMKilled is confirmed by the container's termination reason and by comparing memory usage with the memory limit. Use these read-only commands:

```bash
kubectl get pods -n <namespace>
kubectl describe pod <pod> -n <namespace>
kubectl get pod <pod> -n <namespace> -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}'
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.containers[*].resources}'
kubectl top pod <pod> -n <namespace> --containers
kubectl describe node <node>
```

In `describe pod`, look for `Last State: Terminated`, `Reason: OOMKilled`, `Exit Code: 137`. Then compare the memory `limits` with the usage from `kubectl top`: usage close to the limit just before the crash confirms the container hit its own limit. If the container has no memory limit, or usage was well below it, check the node instead. `describe node` showing `MemoryPressure True`, or several pods on the same node killed at once, points to node-level memory exhaustion. `kubectl logs <pod> --previous` may show what the app was doing when it was killed.

## Common causes

OOMKilled has a few common causes, listed with the evidence for each, most likely first:

- **Memory limit too low for the real workload.** Usage is steady near the limit and kills follow peaks in traffic or batch size.
- **Memory leak.** Usage grows steadily after each restart until it hits the limit, at a fairly regular interval.
- **Runtime not aware of the container limit.** JVM, Node.js or other runtimes size their heap from node memory instead of the container limit, so the heap is larger than the limit.
- **Large single operations.** A big file, query result or report is loaded into memory at once.
- **Node overcommitted.** Pods have low or no memory requests, the node runs out of memory, and the kernel kills processes even below their limits; the node shows `MemoryPressure`.

## Resolution

OOMKilled is fixed by giving the container enough memory or making it use less. These are workload or code changes and require operator action by someone with the right permissions.

- **Limit too low:** raise the memory limit and request based on measured peak usage plus headroom, then roll out the Deployment.
- **Memory leak:** find and fix the leak with heap profiling. A higher limit only delays the kill.
- **Runtime sizing:** set the runtime's heap to fit the container, for example a JVM `-XX:MaxRAMPercentage` value or a Node.js `--max-old-space-size` value below the limit.
- **Large operations:** process data in batches or streams instead of loading it all at once.
- **Node overcommit:** set memory requests close to real usage so the scheduler does not overfill nodes, move heavy pods to larger nodes, or add node capacity.

After the change, watch the restart count stop increasing and memory usage stay below the limit.

## Prevention

OOMKilled can be prevented by sizing memory from real data and watching it over time. Set a memory request and limit on every container, based on peak usage measured in testing or production, with a margin. Setting the request equal to the limit gives the most predictable memory behavior. Configure language runtimes to respect container limits. Load-test new versions with production-like data sizes before release. Track memory usage over days with a metrics backend such as Prometheus, because Metrics Server only shows the current value and cannot show a slow leak. Alert when a container stays above about 80 percent of its memory limit. Use LimitRanges so containers without explicit settings still get sensible defaults.

## How InfraMind helps

InfraMind AI helps find and explain OOMKilled containers with its read-only tools. `pods_tool` shows the container state and restart count, including the `OOMKilled` reason when the container has just terminated. `pod_resource_config_tool` compares each container's current memory usage with its memory request and limit, and lists containers with no memory limit or request. `resource_recommendations_tool` flags containers using 80 or 90 percent of their memory limit and containers with missing requests or limits. `pod_metrics_tool` and `pod_resource_health_tool` show current memory usage per pod and container. `node_resource_health_tool` and `nodes_tool` show whether the node itself is short of memory. Usage values are snapshots, so InfraMind cannot prove a slow leak on its own, and limit changes must be made by an operator.
