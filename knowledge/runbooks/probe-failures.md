---
title: Liveness, Readiness and Startup Probe Failures
doc_type: runbook
category: workloads
tags: [probes, liveness, readiness, startup, unhealthy, restarts]
resources: [Pod, Deployment, Service]
last_verified: 2026-12-07
---

# Liveness, Readiness and Startup Probe Failures

## Symptoms

Probe failures are health check failures reported by the kubelet for a container's liveness, readiness or startup probe, and each kind has a different visible effect. A failing readiness probe leaves the pod `Running` but not ready, for example READY `0/1`, so the pod is removed from Service endpoints and gets no traffic. A failing liveness probe makes the kubelet kill and restart the container, so RESTARTS keeps increasing and the pod may end up in `CrashLoopBackOff`. A failing startup probe also restarts the container, and until it succeeds, the liveness and readiness probes do not run. All three produce `Unhealthy` events with messages such as `Readiness probe failed: HTTP probe failed with statuscode: 503` or `Liveness probe failed: Get ... context deadline exceeded`. Liveness kills also show `Container ... failed liveness probe, will be restarted`.

## How to confirm

Probe failures are confirmed from the pod's events and by comparing the probe settings with how the app behaves. Use these read-only commands:

```bash
kubectl describe pod <pod> -n <namespace>
kubectl get events -n <namespace> --field-selector reason=Unhealthy
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.containers[*].readinessProbe}'
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.containers[*].livenessProbe}'
kubectl logs <pod> -n <namespace> -c <container> --previous
```

In `describe pod`, the `Liveness`, `Readiness` and `Startup` lines show each probe's type, path, port, delay, timeout, period and failure threshold. The `Unhealthy` event message tells you how it failed. `connection refused` means nothing is listening on that port yet, or the wrong port is configured. An HTTP status code such as 404 or 500 means the path is wrong or the app reports itself unhealthy. `context deadline exceeded` or `timeout` means the endpoint answered slower than `timeoutSeconds`. Check the app logs around the same time to see whether it was still starting, overloaded or waiting on a dependency.

## Common causes

Probe failures have a few common causes, listed with the evidence for each, most likely first:

- **App starts slower than the probe allows.** Failures only in the first minutes after start, `connection refused`, and no startup probe or a short `initialDelaySeconds`.
- **Wrong port, path or scheme.** Constant `connection refused` or 404, often after a port or route change in the app.
- **Timeout too short.** `context deadline exceeded` under load or during garbage collection, with the default one-second timeout.
- **Health endpoint checks dependencies.** Liveness fails whenever a database is slow, so every pod restarts at once.
- **CPU throttling or overload.** Failures during traffic peaks, with CPU usage near the container's CPU limit.
- **The app is really unhealthy.** Deadlocks or exhausted thread pools, shown in the logs.

## Resolution

Probe failures are fixed by making the probe match how the app really behaves, or by fixing the app. These are workload or code changes and require operator action by someone with the right permissions.

- **Slow start:** add a startup probe with enough `failureThreshold` times `periodSeconds` to cover the longest normal start, instead of a very long liveness delay.
- **Wrong target:** correct the port, path, scheme or command so it matches the running app.
- **Timeout:** raise `timeoutSeconds` and `failureThreshold` to values that tolerate short pauses.
- **Dependency checks:** keep the liveness probe to a simple "process is alive" check; put dependency checks only in the readiness probe.
- **Throttling:** raise the CPU request or limit, or reduce per-pod load by adding replicas.
- **Real faults:** fix the deadlock or resource leak in the app.

After the change, the `Unhealthy` events should stop and READY should stay full.

## Prevention

Probe failures can be prevented with probe settings designed for each app. Use three separate probes with clear roles: startup for the boot phase, liveness only for "the process is stuck and must restart", and readiness for "can this pod take traffic now". Serve health endpoints that are cheap and fast and do not do heavy work. Never make liveness depend on an external service, because one slow database would then restart every pod. Measure startup time and response time under load, and set thresholds with margin. Keep probe ports and paths in the same configuration as the app, so they change together. Watch `Unhealthy` events and restart counts after each release, so a probe problem is caught early.

## How InfraMind helps

InfraMind AI helps find probe problems with its read-only tools. `events_tool` with `event_type` set to `Warning` returns `Unhealthy` events, whose messages say which probe failed and how, such as a status code, `connection refused` or a timeout, along with their counts. `pods_tool` shows containers that are running but not ready, and restart counts that rise because of liveness kills. `deployments_tool` shows Deployments with unavailable replicas caused by failing readiness. `pod_resource_config_tool` and `pod_metrics_tool` show whether a container's CPU usage is close to its CPU limit, which often explains timeouts under load. `resource_recommendations_tool` flags containers at 80 or 90 percent of their limits. Probe changes must be made by an operator.
