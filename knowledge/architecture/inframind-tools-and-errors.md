---
title: InfraMind Tools and Error Categories
doc_type: architecture
category: platform
tags: [inframind, tools, errors, metrics, recommendations, troubleshooting]
resources: [Pod, Node, Deployment, Event, Namespace]
last_verified: 2026-12-07
---

# InfraMind Tools and Error Categories

## Cluster, node and workload tools

InfraMind's cluster, node and workload tools read basic cluster state for the agent. `cluster_health_tool` returns the Kubernetes version, the total, ready and unhealthy node counts, and a `cluster_status` of `Healthy` when every node is Ready or `Degraded` otherwise, plus each node's name, status, kubelet version and architecture. `nodes_tool` returns every node with its Ready status, version, architecture, operating system, and CPU, memory and pod capacity and allocatable values. `pods_tool` takes an optional namespace and returns each pod's phase, node, restart count, creation time and per-container state, such as Running, CrashLoopBackOff, ImagePullBackOff or OOMKilled. `deployments_tool` takes an optional namespace and returns desired, ready, available, updated and unavailable replicas, a `Healthy` or `Degraded` status, the update strategy, container images and the Deployment conditions with reason and message. `events_tool` takes an optional namespace and event type (for example `Warning`) and returns events newest first with reason, message, count, timestamps and the involved object's kind and name.

## Metrics tools

InfraMind's metrics tools read current usage from the Metrics Server API (`metrics.k8s.io/v1beta1`), so they only work when Metrics Server is installed and ready. `node_metrics_tool` returns each node's CPU usage in millicores and memory usage in MiB, together with allocatable capacity and utilization percentages. `pod_metrics_tool` takes an optional namespace and returns CPU and memory per container and per pod. `namespace_metrics_tool` adds pod usage up per namespace and sorts namespaces by CPU use. These values are a snapshot of the moment the tool runs. Metrics Server does not keep history, so InfraMind cannot say whether usage has been high for an hour or a week without another metrics backend such as Prometheus. When Metrics Server is missing, these tools fail instead of returning zero usage. A missing metric must never be read as an idle or healthy workload.

## Resource health and recommendation tools

InfraMind's resource health tools turn usage numbers into findings. `node_resource_health_tool` marks a node's CPU or memory as `critical` at 90 percent or more of allocatable, `warning` at 80 percent or more, and `healthy` below that. `pod_resource_health_tool` uses fixed application thresholds: CPU is a warning from 500 millicores and critical from 1000 millicores, and memory is a warning from 512 MiB and critical from 1024 MiB. These thresholds are not Kubernetes limits. `pod_resource_config_tool` compares each container's usage with its configured requests and limits and lists missing requests and limits. `resource_recommendations_tool` builds advice from that analysis: missing requests (warning), missing limits (info), usage at 80 or 90 percent of a limit (warning or critical), usage at or below 20 percent of a request (possible over-provisioning), and containers with no metrics. Each recommendation has a severity and a confidence level. Usage-based advice is low confidence because it comes from one snapshot.

## Workload classification for recommendations

InfraMind classifies each namespace as a system or application workload before giving resource advice. It first reads the namespace label `inframind.ai/workload-type`. A value of `system` or `application` is used as is. Without the label, the namespaces `kube-system`, `kube-public` and `kube-node-lease` are treated as system, and every other namespace is `unknown`. The class changes how a recommendation should be handled. System workloads get advisory-only advice that should be reviewed with an infrastructure administrator. Application workloads get a standard review, checked against workload needs and historical usage. Unknown workloads get a manual-review policy that asks the team to classify the namespace first. Labeling application namespaces with `inframind.ai/workload-type=application` therefore gives more useful recommendations. Adding the label is a cluster change and requires a human with permission to edit namespaces.

## Structured error categories

InfraMind groups tool and data failures into structured error categories so the agent can explain what went wrong instead of guessing. `metrics_unavailable` means Metrics Server is missing, not ready, or has no recent data for the resource; usage cannot be judged, which is not the same as zero usage. `authorization_denied` means the Kubernetes identity InfraMind uses was refused (HTTP 403) by RBAC for that resource or namespace. `authentication_failed` means the credentials were rejected or expired (HTTP 401). `cluster_unavailable` means the Kubernetes API server could not be reached, for example a network problem, a stopped cluster or a wrong address. `cluster_error` means the API server answered with a server-side error. `not_found` means the requested namespace, pod or other object does not exist. `configuration_error` means InfraMind itself is set up incorrectly, such as a missing kubeconfig, an invalid `KUBERNETES_CONNECTION_MODE` or a missing LLM API key. `internal_error` means an unexpected failure inside InfraMind. TODO: confirm with team which code module assigns these categories, because the repository snapshot used for this document only contains `metrics_unavailable`, as a recommendation category.

## How failures appear to users

InfraMind reports failures differently depending on which part of the API was called. The direct read endpoints under `/api/v1`, such as nodes, pods, events and metrics, return HTTP 503 when the underlying Kubernetes call fails. The chat endpoint returns HTTP 502 if the agent produced no answer, and HTTP 500 with "Unable to process the chat request" for any other failure, while the full error is written to the server log. Inside a conversation, the system prompt tells the model to explain a tool failure clearly rather than hide it or fill the gap with made-up data. A good answer names the category (for example "metrics are unavailable" or "access was denied for namespace payments"), says what could not be checked, and suggests a read-only way to confirm the cause, such as `kubectl auth can-i list pods -n <namespace>` for a permissions problem or `kubectl get apiservices v1beta1.metrics.k8s.io` for missing metrics.
