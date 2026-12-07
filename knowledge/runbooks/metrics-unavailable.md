---
title: Metrics Unavailable
doc_type: runbook
category: observability
tags: [metrics-server, metrics, kubectl-top, apiservice, observability]
resources: [APIService, Deployment, Pod, Node]
last_verified: 2026-12-07
---

# Metrics Unavailable

## Symptoms

Metrics unavailable means the Kubernetes resource metrics API is missing or not answering, so current CPU and memory usage cannot be read. `kubectl top nodes` or `kubectl top pods` fails with `error: Metrics API not available` or `the server could not find the requested resource (get nodes.metrics.k8s.io)`. Sometimes it fails with a timeout or `ServiceUnavailable`. Horizontal Pod Autoscalers that scale on CPU or memory show `<unknown>` targets and events such as `FailedGetResourceMetric`, so they stop scaling. Dashboards and tools that read usage from Metrics Server show no data. Right after Metrics Server starts, it is normal for metrics to be missing for a minute or two until it collects its first samples. Missing metrics do not mean that pods or nodes are idle.

## How to confirm

Metrics unavailability is confirmed by checking the metrics APIService and the Metrics Server pods. Use these read-only commands:

```bash
kubectl get apiservices v1beta1.metrics.k8s.io
kubectl describe apiservice v1beta1.metrics.k8s.io
kubectl get deployments -A -l k8s-app=metrics-server
kubectl get pods -A -l k8s-app=metrics-server
kubectl logs -n kube-system deployment/metrics-server
kubectl top nodes
```

If the APIService does not exist, Metrics Server is not installed. If it exists with `AVAILABLE False`, the `describe` output gives the reason, such as `MissingEndpoints` (no ready Metrics Server pod), `FailedDiscoveryCheck` or a timeout (the API server cannot reach Metrics Server). The Metrics Server namespace and labels can differ between installations; `kube-system` and `k8s-app=metrics-server` are the most common. In its logs, `x509: cannot validate certificate` points to kubelet certificate problems, and `no such host` or `dial tcp` errors point to the address it uses to reach kubelets.

## Common causes

Metrics are unavailable for a few common reasons, listed with the evidence for each, most likely first:

- **Metrics Server not installed.** The `v1beta1.metrics.k8s.io` APIService does not exist. This is common on new self-managed clusters and some local clusters.
- **Minikube addon disabled.** On Minikube, the `metrics-server` addon is not enabled.
- **Metrics Server pod not ready.** APIService shows `MissingEndpoints`, and the pod is crashing or Pending.
- **Kubelet certificate verification fails.** Logs show `x509` errors because kubelet serving certificates are self-signed.
- **API server cannot reach Metrics Server.** `FailedDiscoveryCheck` or timeouts, often due to network policies or firewalls.
- **Just started.** Metrics appear after the first collection period.

## Resolution

Metrics unavailability is resolved by installing or repairing Metrics Server. These are cluster changes and require operator action by someone with cluster-admin permissions.

- **Not installed:** install Metrics Server from the official release manifest or Helm chart, in a version compatible with the cluster.
- **Minikube:** enable the addon with `minikube addons enable metrics-server`.
- **Pod not ready:** fix the cause shown in its events and logs, such as resources, scheduling or image pull.
- **Certificates:** enable proper kubelet serving certificates. On test clusters only, the `--kubelet-insecure-tls` flag is a common workaround.
- **Connectivity:** allow traffic from the API server to Metrics Server on its secure port, and from Metrics Server to the kubelets.

After the fix, wait one or two minutes and check that the APIService shows `AVAILABLE True` and `kubectl top nodes` returns values.

## Prevention

Metrics outages can be prevented by treating Metrics Server as a core cluster component. Install it as part of the standard cluster setup, pin its version, and upgrade it together with Kubernetes. Run it with resource requests and, on larger clusters, more than one replica. Use properly signed kubelet serving certificates, so insecure TLS flags are not needed. Monitor the `v1beta1.metrics.k8s.io` APIService and alert when it is not available, because autoscaling depends on it. Remember that Metrics Server only keeps current values. For history, trends and capacity planning, add a time-series backend such as Prometheus.

## How InfraMind helps

InfraMind AI depends on Metrics Server for its usage-based tools and treats missing metrics as unknown, not zero. `node_metrics_tool`, `pod_metrics_tool` and `namespace_metrics_tool` read the `metrics.k8s.io` API directly, so they fail when it is unavailable. `node_resource_health_tool`, `pod_resource_health_tool` and `pod_resource_config_tool` build on those metrics. When a single container has no data, `resource_recommendations_tool` returns a `metrics_unavailable` recommendation telling the user to check Metrics Server. Tools that do not need metrics, such as `cluster_health_tool`, `nodes_tool`, `pods_tool`, `deployments_tool` and `events_tool`, keep working, so InfraMind can still report cluster state. Installing or repairing Metrics Server must be done by an operator.
