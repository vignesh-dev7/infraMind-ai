---
title: CrashLoopBackOff
doc_type: runbook
category: workloads
tags: [crashloopbackoff, restarts, pods, containers, exit-code]
resources: [Pod, Deployment, ConfigMap, Secret]
last_verified: 2026-12-07
---

# CrashLoopBackOff

## Symptoms

CrashLoopBackOff is a pod state where a container keeps starting, crashing and being restarted, and Kubernetes waits longer between each attempt. In `kubectl get pods` the STATUS column shows `CrashLoopBackOff`, READY shows fewer ready containers than expected (for example `0/1`), and the RESTARTS count keeps going up. The pod may briefly show `Running` or `Error` between attempts. The back-off delay doubles after each crash, up to five minutes, so restarts slow down over time. Events on the pod show `Back-off restarting failed container`. The Deployment that owns the pod usually has unavailable replicas, and any Service in front of it may have fewer endpoints than usual or none. Users of the application see errors, timeouts or a service that works only now and then.

## How to confirm

CrashLoopBackOff is confirmed by looking at the container's last termination and its logs from the previous run. Use these read-only commands:

```bash
kubectl get pods -n <namespace>
kubectl describe pod <pod> -n <namespace>
kubectl logs <pod> -n <namespace> -c <container> --previous
kubectl get events -n <namespace> --field-selector involvedObject.name=<pod>
```

In `kubectl describe pod`, look at `Last State: Terminated` for the `Reason` and `Exit Code`. Exit code 1 or another application code means the program itself failed. Exit code 137 with reason `OOMKilled` means it ran out of memory (see the OOMKilled runbook). Exit code 137 without OOMKilled, or 143, means it was killed, often by a failing liveness probe. Exit code 0 means the process finished, which is wrong for a long-running service. The `--previous` logs show the last lines before the crash and usually name the failing step, such as a missing setting or a database that cannot be reached.

## Common causes

CrashLoopBackOff has a few common causes, listed with the evidence for each, most likely first:

- **Application error at startup.** Exit code 1 or another non-zero code, with a stack trace or error message in the `--previous` logs.
- **Missing or wrong configuration.** The logs mention a missing environment variable, file, ConfigMap key or Secret key. Events may show `CreateContainerConfigError` before the crash loop starts.
- **A dependency it needs is not reachable.** The logs show connection refused, DNS failures or timeouts to a database, queue or API, and the app exits instead of retrying.
- **Out of memory.** `Last State` shows reason `OOMKilled` and exit code 137.
- **Liveness probe kills a healthy but slow app.** Events show `Liveness probe failed` followed by `Killing`, often with exit code 137 or 143.
- **Wrong command or image.** Logs show `exec format error` (wrong CPU architecture) or "not found" for the entrypoint, or the container exits at once with code 0.

## Resolution

CrashLoopBackOff is fixed by removing the cause found in the previous step. All of these are cluster or code changes and require operator action by someone with the right permissions.

- **Application error:** fix the code or its startup logic and roll out a new image.
- **Configuration:** create or correct the missing ConfigMap or Secret key, or fix the variable name in the Deployment, then let the Deployment create new pods.
- **Dependency down:** restore the dependency first. Where possible, change the app to retry instead of exiting, or add an init container that waits for the dependency.
- **Out of memory:** raise the memory limit or reduce the app's memory use (see the OOMKilled runbook).
- **Liveness probe:** add a startup probe, or raise `initialDelaySeconds`, `timeoutSeconds` or `failureThreshold` (see the probe failures runbook).
- **Wrong command or image:** fix `command` and `args`, or use an image built for the node's architecture.

After the change, watch the RESTARTS count stay steady and READY become full again.

## Prevention

CrashLoopBackOff can mostly be prevented with careful startup behavior and configuration checks. Validate configuration when the app starts and log one clear error that names the missing setting, rather than a long stack trace. Make the app retry connections to its dependencies with back-off instead of exiting on the first failure. Use startup probes for slow-starting apps, so liveness probes only begin once the app is up. Set memory requests and limits based on measured usage, with headroom. Keep ConfigMaps and Secrets in the same release process as the Deployment, so a new version never ships without the settings it needs. Use a rolling update strategy with readiness probes, so a broken version stops the rollout instead of replacing all healthy pods. Build multi-architecture images if the cluster has both amd64 and arm64 nodes.

## How InfraMind helps

InfraMind AI finds and explains CrashLoopBackOff with its read-only tools. `pods_tool` lists each pod's container state, so pods in `CrashLoopBackOff` and their restart counts are visible across all namespaces or one namespace. `events_tool` with `event_type` set to `Warning` shows `BackOff`, `Unhealthy` and `Killing` events with their messages and counts. `deployments_tool` shows which Deployment has unavailable replicas because of the crashing pods. When an out-of-memory crash is suspected, `pod_resource_config_tool` shows the container's memory limit next to its current usage, and `pod_metrics_tool` shows live usage while the container is running. `cluster_health_tool` helps rule out a wider problem, such as NotReady nodes. InfraMind cannot change the workload, so any fix it suggests must be applied by an operator.
