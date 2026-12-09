---
title: Service Has No Endpoints
doc_type: runbook
category: networking
tags: [service, endpoints, selector, readiness, networking, connection-refused]
resources: [Service, EndpointSlice, Pod, Deployment]
last_verified: 2026-12-08
---

# Service Has No Endpoints

## Symptoms

A Service with no endpoints is a Service that has no ready pods behind it, so traffic sent to it has nowhere to go. Clients inside the cluster get `connection refused`, connection timeouts or `no route to host` when calling the Service name. An Ingress or gateway in front of it typically returns HTTP 502 or 503. `kubectl describe service` shows `Endpoints: <none>`, and `kubectl get endpointslices` for the Service lists no addresses or only addresses that are not ready. The Service itself exists and has a cluster IP, which can be misleading: DNS resolves the name correctly, but nothing answers. The problem may start right after a new release, a label change, or a scale-down to zero replicas.

## How to confirm

A Service with no endpoints is confirmed by comparing its selector with the labels of the pods that should serve it. Use these read-only commands:

```bash
kubectl describe service <service> -n <namespace>
kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<service>
kubectl get service <service> -n <namespace> -o jsonpath='{.spec.selector}'
kubectl get pods -n <namespace> --show-labels
kubectl get pods -n <namespace> -l <label-key>=<label-value>
```

First read the Service's `Selector`. Then list pods with exactly that selector. If no pods are returned, the selector does not match any pod: compare it letter by letter with the labels from `--show-labels`. If pods are returned but they are not `READY`, they are excluded from endpoints until their readiness probe passes. If ready pods exist and endpoints are still empty, check that the Service and pods are in the same namespace. Also check `targetPort`: it must match the port the container actually listens on, otherwise endpoints exist but connections are refused.

## Common causes

A Service ends up with no endpoints for a few common reasons, listed with the evidence for each, most likely first:

- **Selector does not match pod labels.** No pods are returned for the Service's selector, often because of a typo or a label renamed in the Deployment template.
- **No pods are ready.** Pods match the selector but are not ready, because of readiness probe failures, crashes or image pull errors.
- **Zero replicas.** The Deployment was scaled to 0, or all its pods are Pending.
- **Wrong namespace.** The pods run in a different namespace than the Service.
- **Wrong targetPort.** Endpoints exist, but connections are refused because the port does not match the container port.
- **Service without a selector.** Endpoints are managed by hand and were never created or were deleted.

## Resolution

A Service with no endpoints is fixed by making ready pods match its selector. These are cluster or code changes and require operator action by someone with the right permissions.

- **Selector mismatch:** correct the Service selector or the pod template labels so they match. Change the Service rather than the Deployment's own selector, which cannot be changed in place.
- **Pods not ready:** fix the failing readiness probe, crash or image problem using the related runbooks.
- **Zero replicas:** scale the Deployment back up, or fix why its pods are Pending.
- **Namespace:** deploy the Service in the same namespace as the pods.
- **targetPort:** set `targetPort` to the container's real port, or use a named port.
- **No selector:** create the EndpointSlice by hand, or add a selector.

Endpoints update automatically as soon as matching pods become ready.

## Prevention

Services without endpoints can be prevented by keeping labels and ports consistent. Define the Service and its Deployment together, in the same chart or manifest, using shared label values instead of typing them twice. Use a small standard set of labels, such as `app.kubernetes.io/name` and `app.kubernetes.io/instance`, across all workloads. Use named container ports and refer to them by name in `targetPort`. Run at least two replicas for anything behind a Service, with accurate readiness probes. Add a release check that the Service has at least one ready endpoint after deployment. Alert when an important Service has zero ready endpoints, which catches both label mistakes and full outages.

## How InfraMind helps

InfraMind AI helps investigate Services with no endpoints with its read-only tools. `services_tool` returns each Service's type, ports, target ports and selector, plus its endpoints: the number of ready and not-ready addresses and the names of the pods behind them. Zero ready and zero not-ready addresses points to a selector that matches no pod or a Deployment scaled to zero. Not-ready addresses point to pods failing their readiness probe. `pods_tool` shows whether the pods are running and ready, and which ones are crashing or waiting, but it does not return pod labels, so comparing the selector with the labels still needs `kubectl get pods -n <namespace> --show-labels`. `deployments_tool` shows zero desired replicas or unavailable replicas, and `events_tool` with `event_type` set to `Warning` surfaces readiness probe failures. Selector and port fixes must be made by an operator.
