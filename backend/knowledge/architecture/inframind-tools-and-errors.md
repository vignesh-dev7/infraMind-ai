---
title: InfraMind Tools and Error Categories
doc_type: architecture
category: platform
tags: [inframind, tools, errors, metrics, recommendations, troubleshooting, services, knowledge-base]
resources: [Pod, Node, Deployment, Event, Namespace, Service]
last_verified: 2026-12-11
---

# InfraMind Tools and Error Categories

## Cluster, node and workload tools

InfraMind's cluster, node and workload tools read basic cluster state for the agent. `cluster_health_tool` returns the Kubernetes version, the total, ready and unhealthy node counts, and a `cluster_status` of `Healthy` when every node is Ready or `Degraded` otherwise, plus each node's name, status, kubelet version and architecture. `nodes_tool` returns every node with its Ready status, version, architecture, operating system, and CPU, memory and pod capacity and allocatable values. `pods_tool` takes an optional namespace and returns each pod's phase, node, restart count, creation time and per-container state, such as Running, CrashLoopBackOff, ImagePullBackOff or OOMKilled. `deployments_tool` takes an optional namespace and returns desired, ready, available, updated and unavailable replicas, a `Healthy` or `Degraded` status, the update strategy, container images and the Deployment conditions with reason and message. `events_tool` takes an optional namespace and event type (for example `Warning`) and returns events newest first with reason, message, count, timestamps and the involved object's kind and name. `services_tool` takes an optional namespace and returns each Service's type, ports, target ports and selector, plus the number and names of the ready and not-ready pods behind it, which shows at once whether a Service has any endpoints.

`pod_logs_tool` reads the last lines of one pod's log, up to 200 lines, including the previous run of a crashed container. Log text is sent to the AI provider.

## Metrics tools

InfraMind's metrics tools read current usage from the Metrics Server API (`metrics.k8s.io/v1beta1`), so they only work when Metrics Server is installed and ready. `node_metrics_tool` returns each node's CPU usage in millicores and memory usage in MiB, together with allocatable capacity and utilization percentages. `pod_metrics_tool` takes an optional namespace and returns CPU and memory per container and per pod. `namespace_metrics_tool` adds pod usage up per namespace and sorts namespaces by CPU use. These values are a snapshot of the moment the tool runs. Metrics Server does not keep history, so InfraMind cannot say whether usage has been high for an hour or a week without another metrics backend such as Prometheus. When Metrics Server is missing, these tools fail instead of returning zero usage. A missing metric must never be read as an idle or healthy workload.

## Resource health and recommendation tools

InfraMind's resource health tools turn usage numbers into findings. `node_resource_health_tool` marks a node's CPU or memory as `critical` at 90 percent or more of allocatable, `warning` at 80 percent or more, and `healthy` below that. `pod_resource_health_tool` uses fixed application thresholds: CPU is a warning from 500 millicores and critical from 1000 millicores, and memory is a warning from 512 MiB and critical from 1024 MiB. These thresholds are not Kubernetes limits. `pod_resource_config_tool` compares each container's usage with its configured requests and limits and lists missing requests and limits. `resource_recommendations_tool` builds advice from that analysis: missing requests (warning), missing limits (info), usage at 80 or 90 percent of a limit (warning or critical), usage at or below 20 percent of a request (possible over-provisioning), and containers with no metrics. Each recommendation has a severity and a confidence level. Usage-based advice is low confidence because it comes from one snapshot.

## Workload classification for recommendations

InfraMind classifies each namespace as a system or application workload before giving resource advice. It first reads the namespace label `inframind.ai/workload-type`. A value of `system` or `application` is used as is. Without the label, the namespaces `kube-system`, `kube-public` and `kube-node-lease` are treated as system, and every other namespace is `unknown`. The class changes how a recommendation should be handled. System workloads get advisory-only advice that should be reviewed with an infrastructure administrator. Application workloads get a standard review, checked against workload needs and historical usage. Unknown workloads get a manual-review policy that asks the team to classify the namespace first. Labeling application namespaces with `inframind.ai/workload-type=application` therefore gives more useful recommendations. Adding the label is a cluster change and requires a human with permission to edit namespaces.

## Knowledge search tool

InfraMind's `knowledge_search_tool` searches the knowledge base of runbooks, environment notes and InfraMind documents stored in Qdrant. It takes a `query` and an optional `doc_type` of `runbook`, `environment` or `architecture`. It returns up to `RAG_TOP_K` chunks scoring at least `RAG_MIN_SCORE`, each with its text, `source` file, `section`, `title`, `doc_type`, `last_verified` date and score. When nothing scores high enough it returns `found: 0`, and the agent says that no internal documentation matched instead of guessing. The tool does not return live cluster state. For a real problem the agent first reads the cluster with the Kubernetes tools, then searches with the symptom it found, and ends its answer with a "Sources" list in the form `source > section`. If a document disagrees with live data, live data wins and the document may be outdated.

## Structured error categories

InfraMind turns tool failures into structured results instead of failing the whole request. Each result has `error: true`, a `category`, a readable `message` and a `retryable` flag. Kubernetes failures are classified in `app/tools/kubernetes/errors.py`. `authentication_failed` means HTTP 401, expired or rejected credentials. `authorization_denied` means HTTP 403 from RBAC. `not_found` means HTTP 404 for a missing namespace or object. `cluster_error` means HTTP 429 or a 5xx server error and is retryable. `kubernetes_api_error` covers other API errors. `cluster_unavailable` means the API server could not be reached and is retryable. `configuration_error` means the kubeconfig or in-cluster configuration could not be loaded. `metrics_unavailable` means the `metrics.k8s.io` API returned 404 or 503, so usage is unknown, not zero. `internal_error` is an unexpected failure, logged with a stack trace. The knowledge tool adds `knowledge_unavailable` (Qdrant down or collection missing), `knowledge_misconfigured` (embedding model mismatch, re-ingestion needed) and `invalid_input`.

## How failures appear to users

InfraMind reports failures differently depending on which part of the API was called. The direct read endpoints under `/api/v1`, such as nodes, pods and events, map the error category to a status: 401, 403, 404, 400, 500, and otherwise 503. The chat endpoint returns HTTP 200 when a tool fails, because the model receives the structured error and explains it: it names the category, says what could not be checked, still uses the tools that worked, and does not call a non-retryable tool again. When the language model provider fails after its retries, chat returns HTTP 503 with "The AI provider is currently unavailable. Please try again later." HTTP 502 means the agent produced no answer, and HTTP 500 means any other unexpected failure. Full details go to the server log only. A missing `GEMINI_API_KEY` stops InfraMind at startup rather than appearing as a tool error. Suggested read-only checks include `kubectl auth can-i list pods -n <namespace>` and `kubectl get apiservices v1beta1.metrics.k8s.io`.
