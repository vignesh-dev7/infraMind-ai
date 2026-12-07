---
title: Known Issues at Writing Time
doc_type: environment
category: observability
tags: [known-issues, warning-events, readiness, istio, restarts, redis]
resources: [Pod, Event, Node, Deployment, StatefulSet]
last_verified: 2026-12-07
---

# Known Issues at Writing Time

## Snapshot scope and overall state

The known issues in this document were observed on 2026-12-07 at 12:36 UTC with read-only `kubectl` commands, and they describe that moment only. At that time all 40 pods in the cluster were in the `Running` phase with every container ready, no pod was `Pending`, `Failed` or waiting with a reason such as `CrashLoopBackOff`, and the single node was `Ready`. No container had more than five restarts. The highest restart counts were 2 for `ec-event-receiver-zman-1.3` in `northbound`, and 1 each for `postgres-operator` in `zid` and one container of `debug-dump-zman-1.3.4` in `northbound`. Every issue below comes from Warning events, and most of them happened during startup and have not repeated since. Event ages are relative to the snapshot time. For the current state, InfraMind should always check live data with `pods_tool` and `events_tool` instead of relying on this list.

## Readiness failures on the Istio sidecar port

Readiness probe failures on port 15021 were the most common Warning event in this cluster. About 45 hours before the snapshot, almost every pod with an Istio sidecar in `northbound`, `southbound`, `cpe-controller` and `queue-worker` logged `Readiness probe failed: Get "http://<pod-ip>:15021/healthz/ready": connect: connection refused`. Port 15021 is the Istio sidecar's health endpoint, so these failures mean the `istio-proxy` container was not ready yet when Kubernetes first checked it, which is normal while a mesh starts up. The same pattern appeared about 152 and 146 minutes before the snapshot for newly created `tenant-service-zman-2.3.4` and `ztc-settings-processor-2.3.11-i` pods. At snapshot time all these pods were ready. They need attention only if the events keep repeating. To check, run `kubectl get events -n <namespace> --field-selector reason=Unhealthy` and look at the LAST SEEN column.

## Startup probe failures in identity and platform components

Several platform components logged probe failures while starting, which is expected for slow-starting services but worth knowing. About 46 hours before the snapshot, `metrics-server` in `kube-system` returned HTTP 500 on its readiness probe, and `istiod` in `istio-system` returned 503. In `zid`, the Keycloak pod `zid-0` failed liveness and readiness probes on port 9080 with `connection refused`, both about 45 hours and about 151 minutes before the snapshot, and `zid-operator` failed readiness on port 8080 at the same times. A Keycloak liveness failure during startup can restart the pod before it finishes starting. `zid-0` showed 0 restarts at snapshot time, so that did not happen here. The `tenant-service` and `ztc-settings-processor` pods also returned HTTP 503 on readiness while starting. TODO: confirm with team whether Keycloak needs a startup probe to avoid liveness kills on slow starts.

## Crash restarts and Redis failover warnings

A few crash and data-service warnings appeared about two and a half hours before the snapshot. `ec-event-receiver-zman-1.3-6f79789c48-cdmnb` in `northbound` logged `Back-off restarting failed container` about 147 minutes before the snapshot, and one of its two containers showed 2 restarts. One `tenant-service-zman-2.3.4` pod also logged a BackOff event; it was later replaced, and the current pod had no restarts. In `datastore`, the old `rfr-redis-0` pod logged `FailedPreStopHook` about 148 minutes before the snapshot: its shutdown script exited with code 137 and the message `NOGOODSLAVE No suitable replica to promote`. That is expected with a single Redis server, because there is no replica to fail over to. The Redis sentinel `rfs-redis` also logged readiness failures with an empty message. At snapshot time, Redis and the event receiver were running and ready. TODO: confirm with team why `ec-event-receiver` restarted, for example from `kubectl logs <pod> -n northbound --previous`.

## Node disk capacity warning

The node `zetta-desktop` logged one `InvalidDiskCapacity` Warning event, `invalid capacity 0 on image filesystem`, about 46 hours before the snapshot, when the node started. The kubelet reports this when it starts before it can read the size of the container image filesystem. It is common and harmless on K3s at startup, and it did not repeat. The node reported `Ready` at snapshot time, and no `DiskPressure`, `MemoryPressure` or eviction events were seen. The node is the only one in the cluster and runs every workload at about 41 percent memory use, so any disk or memory pressure on it would affect the whole platform. To check the node's current conditions, run `kubectl describe node zetta-desktop` and read the `Conditions` table. InfraMind's `cluster_health_tool` and `node_resource_health_tool` report the node's readiness and current CPU and memory usage.
