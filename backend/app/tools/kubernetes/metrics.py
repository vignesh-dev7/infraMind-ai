
from kubernetes.client.exceptions import ApiException
from kubernetes.utils.quantity import parse_quantity

from app.tools.kubernetes.connection import get_kubernetes_clients
from app.tools.kubernetes.errors import MetricsUnavailableError


METRICS_UNAVAILABLE_MESSAGE = (
    "Metrics API (metrics.k8s.io) is not available; "
    "metrics-server may be missing or not ready."
)

def _list_metrics(custom_api, plural, namespace=None):
    """
    Call the metrics.k8s.io API.

    404 (metrics-server not installed) or 503 (not ready) raises
    MetricsUnavailableError; other errors such as 403 pass through.
    """
    try:
        if namespace:
            return custom_api.list_namespaced_custom_object(
                group="metrics.k8s.io",
                version="v1beta1",
                namespace=namespace,
                plural=plural,
            )
        return custom_api.list_cluster_custom_object(
            group="metrics.k8s.io",
            version="v1beta1",
            plural=plural,
        )
    except ApiException as exc:
        if exc.status in (404, 503):
            raise MetricsUnavailableError(METRICS_UNAVAILABLE_MESSAGE) from exc
        raise


def get_node_metrics():
    """
    Retrieve CPU and memory usage and utilization
    percentages for all Kubernetes nodes.
    """

    clients = get_kubernetes_clients()

    custom_api = clients["custom"]
    core_v1 = clients["core"]

    metrics_response = _list_metrics(custom_api, "nodes")

    nodes_response = core_v1.list_node()

    node_allocatable = {
        node.metadata.name: node.status.allocatable
        for node in nodes_response.items
    }

    result = []

    for item in metrics_response.get("items", []):
        node_name = item["metadata"]["name"]

        cpu_usage = parse_quantity(item["usage"]["cpu"])
        memory_usage = parse_quantity(item["usage"]["memory"])

        allocatable = node_allocatable.get(node_name, {})

        cpu_allocatable = parse_quantity(
            allocatable.get("cpu", "0")
        )

        memory_allocatable = parse_quantity(
            allocatable.get("memory", "0")
        )

        cpu_percentage = (
            float(cpu_usage / cpu_allocatable * 100)
            if cpu_allocatable > 0 else 0
        )

        memory_percentage = (
            float(memory_usage / memory_allocatable * 100)
            if memory_allocatable > 0 else 0
        )

        result.append({
            "node": node_name,
            "cpu": {
                "usage_millicores": round(float(cpu_usage * 1000), 2),
                "allocatable_cores": float(cpu_allocatable),
                "utilization_percentage": round(cpu_percentage, 2),
            },
            "memory": {
                "usage_mib": round(float(memory_usage / (1024 ** 2)), 2),
                "allocatable_mib": round(
                    float(memory_allocatable / (1024 ** 2)), 2
                ),
                "utilization_percentage": round(memory_percentage, 2),
            },
        })

    return {
        "total_nodes": len(result),
        "nodes": result,
    }



def get_pod_metrics(namespace=None):
    """
    Retrieve CPU and memory usage for Kubernetes pods.

    If namespace is provided, retrieve metrics only for that namespace.
    Otherwise, retrieve metrics across all namespaces.
    """

    clients = get_kubernetes_clients()
    custom_api = clients["custom"]

    metrics_response = _list_metrics(custom_api, "pods", namespace)

    result = []

    for item in metrics_response.get("items", []):
        containers = []

        total_cpu = 0
        total_memory = 0

        for container in item.get("containers", []):
            cpu = parse_quantity(container["usage"]["cpu"])
            memory = parse_quantity(container["usage"]["memory"])

            total_cpu += cpu
            total_memory += memory

            containers.append({
                "container": container["name"],
                "cpu_millicores": round(float(cpu * 1000), 2),
                "memory_mib": round(
                    float(memory / (1024 ** 2)), 2
                ),
            })

        result.append({
            "namespace": item["metadata"]["namespace"],
            "pod": item["metadata"]["name"],
            "containers": containers,
            "total_cpu_millicores": round(
                float(total_cpu * 1000), 2
            ),
            "total_memory_mib": round(
                float(total_memory / (1024 ** 2)), 2
            ),
        })

    return {
        "total_pods": len(result),
        "namespace": namespace or "all",
        "pods": result,
    }


def get_namespace_metrics(namespace=None):
    """
    Aggregate pod CPU and memory usage by namespace.
    """

    pod_metrics = get_pod_metrics(namespace)

    namespaces = {}

    for pod in pod_metrics.get("pods", []):
        namespace = pod["namespace"]

        if namespace not in namespaces:
            namespaces[namespace] = {
                "namespace": namespace,
                "total_pods": 0,
                "cpu_millicores": 0.0,
                "memory_mib": 0.0,
            }

        namespaces[namespace]["total_pods"] += 1
        namespaces[namespace]["cpu_millicores"] += (
            pod["total_cpu_millicores"]
        )
        namespaces[namespace]["memory_mib"] += (
            pod["total_memory_mib"]
        )

    result = []

    for namespace_data in namespaces.values():
        namespace_data["cpu_millicores"] = round(
            namespace_data["cpu_millicores"], 2
        )
        namespace_data["memory_mib"] = round(
            namespace_data["memory_mib"], 2
        )

        result.append(namespace_data)

    result.sort(
        key=lambda item: item["cpu_millicores"],
        reverse=True,
    )

    return {
        "total_namespaces": len(result),
        "namespaces": result,
    }



def get_node_resource_health():
    """
    Analyze node CPU and memory utilization
    and identify potential resource pressure.
    """

    metrics = get_node_metrics()

    result = []

    for node in metrics.get("nodes", []):
        cpu_usage = node["cpu"]["utilization_percentage"]
        memory_usage = node["memory"]["utilization_percentage"]

        findings = []

        def evaluate_resource(resource, percentage):
            if percentage >= 90:
                findings.append({
                    "resource": resource,
                    "utilization_percentage": percentage,
                    "status": "critical",
                    "message": f"{resource} utilization is critically high",
                })

            elif percentage >= 80:
                findings.append({
                    "resource": resource,
                    "utilization_percentage": percentage,
                    "status": "warning",
                    "message": f"{resource} utilization is high",
                })

            else:
                findings.append({
                    "resource": resource,
                    "utilization_percentage": percentage,
                    "status": "healthy",
                    "message": f"{resource} utilization is within normal threshold",
                })

        evaluate_resource("CPU", cpu_usage)
        evaluate_resource("Memory", memory_usage)

        if any(item["status"] == "critical" for item in findings):
            overall_status = "critical"
        elif any(item["status"] == "warning" for item in findings):
            overall_status = "warning"
        else:
            overall_status = "healthy"

        result.append({
            "node": node["node"],
            "overall_status": overall_status,
            "cpu_utilization": cpu_usage,
            "memory_utilization": memory_usage,
            "findings": findings,
        })

    return {
        "total_nodes": len(result),
        "healthy_nodes": sum(
            1 for node in result
            if node["overall_status"] == "healthy"
        ),
        "warning_nodes": sum(
            1 for node in result
            if node["overall_status"] == "warning"
        ),
        "critical_nodes": sum(
            1 for node in result
            if node["overall_status"] == "critical"
        ),
        "nodes": result,
    }



def get_pod_resource_health(namespace=None):
    """
    Analyze pod CPU and memory usage.

    Supports optional namespace filtering.
    """

    metrics = get_pod_metrics(namespace)

    result = []

    for pod in metrics.get("pods", []):
        cpu_usage = pod["total_cpu_millicores"]
        memory_usage = pod["total_memory_mib"]

        findings = []

        # Initial usage-based thresholds.
        # These are configurable application-level thresholds,
        # not Kubernetes resource limits.

        if cpu_usage >= 1000:
            findings.append({
                "resource": "CPU",
                "usage": cpu_usage,
                "unit": "millicores",
                "status": "critical",
                "message": "Pod CPU consumption is critically high",
            })
        elif cpu_usage >= 500:
            findings.append({
                "resource": "CPU",
                "usage": cpu_usage,
                "unit": "millicores",
                "status": "warning",
                "message": "Pod CPU consumption is high",
            })
        else:
            findings.append({
                "resource": "CPU",
                "usage": cpu_usage,
                "unit": "millicores",
                "status": "healthy",
                "message": "Pod CPU consumption is within normal threshold",
            })

        if memory_usage >= 1024:
            findings.append({
                "resource": "Memory",
                "usage": memory_usage,
                "unit": "MiB",
                "status": "critical",
                "message": "Pod memory consumption is critically high",
            })
        elif memory_usage >= 512:
            findings.append({
                "resource": "Memory",
                "usage": memory_usage,
                "unit": "MiB",
                "status": "warning",
                "message": "Pod memory consumption is high",
            })
        else:
            findings.append({
                "resource": "Memory",
                "usage": memory_usage,
                "unit": "MiB",
                "status": "healthy",
                "message": "Pod memory consumption is within normal threshold",
            })

        if any(item["status"] == "critical" for item in findings):
            overall_status = "critical"
        elif any(item["status"] == "warning" for item in findings):
            overall_status = "warning"
        else:
            overall_status = "healthy"

        result.append({
            "namespace": pod["namespace"],
            "pod": pod["pod"],
            "overall_status": overall_status,
            "cpu_usage_millicores": cpu_usage,
            "memory_usage_mib": memory_usage,
            "findings": findings,
        })

    return {
        "total_pods": len(result),
        "healthy_pods": sum(
            1 for pod in result
            if pod["overall_status"] == "healthy"
        ),
        "warning_pods": sum(
            1 for pod in result
            if pod["overall_status"] == "warning"
        ),
        "critical_pods": sum(
            1 for pod in result
            if pod["overall_status"] == "critical"
        ),
        "namespace": namespace or "all",
        "pods": result,
    }




def get_pod_resource_config_analysis(namespace=None):
    """
    Compare actual container CPU and memory usage
    against configured Kubernetes requests and limits.
    """

    clients = get_kubernetes_clients()
    core_api = clients["core"]

    # Retrieve pod resource configurations
    if namespace:
        pods_response = core_api.list_namespaced_pod(
            namespace=namespace
        )
    else:
        pods_response = core_api.list_pod_for_all_namespaces()

    # Retrieve current pod metrics
    pod_metrics = get_pod_metrics(namespace)

    metrics_lookup = {}

    for pod in pod_metrics.get("pods", []):
        key = (pod["namespace"], pod["pod"])

        metrics_lookup[key] = {
            container["container"]: container
            for container in pod["containers"]
        }

    result = []

    for pod in pods_response.items:
        pod_namespace = pod.metadata.namespace
        pod_name = pod.metadata.name

        pod_key = (pod_namespace, pod_name)
        container_metrics = metrics_lookup.get(pod_key, {})

        containers = []

        for container in pod.spec.containers:
            resources = container.resources

            requests = resources.requests or {}
            limits = resources.limits or {}

            usage = container_metrics.get(container.name, {})

            cpu_request = (
                parse_quantity(requests["cpu"])
                if requests.get("cpu") else None
            )

            cpu_limit = (
                parse_quantity(limits["cpu"])
                if limits.get("cpu") else None
            )

            memory_request = (
                parse_quantity(requests["memory"])
                if requests.get("memory") else None
            )

            memory_limit = (
                parse_quantity(limits["memory"])
                if limits.get("memory") else None
            )

            cpu_usage = (
                usage["cpu_millicores"] / 1000
                if usage else None
            )

            memory_usage = (
                usage["memory_mib"] * (1024 ** 2)
                if usage else None
            )

            def utilization(used, configured):
                if used is None or configured is None:
                    return None

                configured = float(configured)

                if configured <= 0:
                    return None

                return round((float(used) / configured) * 100, 2)

            cpu_request_percentage = utilization(
                cpu_usage, cpu_request
            )

            cpu_limit_percentage = utilization(
                cpu_usage, cpu_limit
            )

            memory_request_percentage = utilization(
                memory_usage, memory_request
            )

            memory_limit_percentage = utilization(
                memory_usage, memory_limit
            )

            containers.append({
                "container": container.name,
                "metrics_available": bool(usage),

                "cpu": {
                    "usage_millicores": (
                        round(cpu_usage * 1000, 2)
                        if cpu_usage is not None else None
                    ),
                    "request_millicores": (
                        round(float(cpu_request * 1000), 2)
                        if cpu_request is not None else None
                    ),
                    "limit_millicores": (
                        round(float(cpu_limit * 1000), 2)
                        if cpu_limit is not None else None
                    ),
                    "usage_vs_request_percentage": cpu_request_percentage,
                    "usage_vs_limit_percentage": cpu_limit_percentage,
                },

                "memory": {
                    "usage_mib": (
                        round(memory_usage / (1024 ** 2), 2)
                        if memory_usage is not None else None
                    ),
                    "request_mib": (
                        round(float(memory_request / (1024 ** 2)), 2)
                        if memory_request is not None else None
                    ),
                    "limit_mib": (
                        round(float(memory_limit / (1024 ** 2)), 2)
                        if memory_limit is not None else None
                    ),
                    "usage_vs_request_percentage": memory_request_percentage,
                    "usage_vs_limit_percentage": memory_limit_percentage,
                },

                "missing_requests": [
                    resource
                    for resource, configured in [
                        ("cpu", cpu_request),
                        ("memory", memory_request),
                    ]
                    if configured is None
                ],

                "missing_limits": [
                    resource
                    for resource, configured in [
                        ("cpu", cpu_limit),
                        ("memory", memory_limit),
                    ]
                    if configured is None
                ],
            })

        result.append({
            "namespace": pod_namespace,
            "pod": pod_name,
            "containers": containers,
        })

    return {
        "total_pods": len(result),
        "namespace": namespace or "all",
        "pods": result,
    }

def classify_workload(namespace, namespace_labels=None):
    """
    Classify a workload using an explicit namespace label
    or known Kubernetes system namespace names.
    """

    namespace_labels = namespace_labels or {}

    workload_type = namespace_labels.get(
        "inframind.ai/workload-type"
    )

    if workload_type in ["system", "application"]:
        return {
            "type": workload_type,
            "classification_source": "namespace_label"
        }

    system_namespaces = {
        "kube-system",
        "kube-public",
        "kube-node-lease"
    }

    if namespace in system_namespaces:
        return {
            "type": "system",
            "classification_source": "known_namespace"
        }

    return {
        "type": "unknown",
        "classification_source": "not_classified"
    }

def get_recommendation_policy(workload_type):
    policies = {
        "system": {
            "policy": "advisory_only",
            "action_required": "infrastructure_review",
            "message": "System workload recommendations are advisory. Review with an infrastructure administrator before making changes."
        },
        "application": {
            "policy": "standard_review",
            "action_required": "optimization_review",
            "message": "Review this recommendation using workload requirements and historical resource usage before making changes."
        },
        "unknown": {
            "policy": "manual_review_required",
            "action_required": "classify_workload",
            "message": "Workload classification is unknown. Identify the workload before considering resource optimization."
        }
    }

    return policies.get(workload_type, policies["unknown"])



def get_resource_optimization_recommendations(namespace=None):
    """
    Generate resource optimization recommendations
    with workload classification and confidence scoring.
    """

    analysis = get_pod_resource_config_analysis(namespace)

    clients = get_kubernetes_clients()
    core_api = clients["core"]

    # Retrieve namespace labels for explicit classification.
    namespaces_response = core_api.list_namespace()

    namespace_labels = {
        item.metadata.name: item.metadata.labels or {}
        for item in namespaces_response.items
    }

    recommendations = []

    summary = {
        "critical": 0,
        "warning": 0,
        "info": 0
    }

    confidence_summary = {
        "high": 0,
        "medium": 0,
        "low": 0
    }

    for pod in analysis.get("pods", []):

        pod_namespace = pod["namespace"]

        workload_classification = classify_workload(
            pod_namespace,
            namespace_labels.get(pod_namespace, {})
        )

        for container in pod.get("containers", []):

            container_name = container["container"]

            recommendation_policy = get_recommendation_policy(
                workload_classification["type"]
            )

            def add_recommendation(
                resource,
                category,
                severity,
                message,
                recommendation,
                usage_percentage=None,
                confidence="low",
                confidence_reason=None
            ):

                recommendations.append({
                    "namespace": pod_namespace,
                    "pod": pod["pod"],
                    "container": container_name,
                    "workload_classification": workload_classification,
                    "recommendation_policy": recommendation_policy,
                    "resource": resource,
                    "category": category,
                    "severity": severity,
                    "confidence": confidence,
                    "confidence_reason": confidence_reason,
                    "message": message,
                    "recommendation": recommendation,
                    "usage_percentage": usage_percentage
                })

                summary[severity] += 1
                confidence_summary[confidence] += 1

            # Metrics unavailable
            if not container["metrics_available"]:

                add_recommendation(
                    resource="General",
                    category="metrics_unavailable",
                    severity="info",
                    message="Current container metrics are unavailable.",
                    recommendation=(
                        "Verify Metrics Server availability and "
                        "check whether the container has recent metrics."
                    ),
                    confidence="medium",
                    confidence_reason=(
                        "Metrics availability could not be verified "
                        "for this container."
                    )
                )

                continue

            # Missing resource requests
            for resource in container["missing_requests"]:

                add_recommendation(
                    resource=resource.upper(),
                    category="missing_request",
                    severity="warning",
                    message=f"{resource.upper()} request is not configured.",
                    recommendation=(
                        f"Review the {resource} request and configure "
                        "an appropriate scheduling reservation."
                    ),
                    confidence="high",
                    confidence_reason=(
                        "The Kubernetes pod specification confirms "
                        "that this resource request is missing."
                    )
                )

            # Missing resource limits
            for resource in container["missing_limits"]:

                add_recommendation(
                    resource=resource.upper(),
                    category="missing_limit",
                    severity="info",
                    message=f"{resource.upper()} limit is not configured.",
                    recommendation=(
                        f"Review whether a {resource} limit is appropriate "
                        "for this workload."
                    ),
                    confidence="high",
                    confidence_reason=(
                        "The Kubernetes pod specification confirms "
                        "that this resource limit is missing. "
                        "Whether a limit is appropriate depends on "
                        "workload requirements."
                    )
                )

            # Analyze CPU and memory utilization
            for resource in ["cpu", "memory"]:

                resource_data = container[resource]

                limit_percentage = resource_data[
                    "usage_vs_limit_percentage"
                ]

                request_percentage = resource_data[
                    "usage_vs_request_percentage"
                ]

                # High limit utilization
                if limit_percentage is not None:

                    if limit_percentage >= 90:

                        add_recommendation(
                            resource=resource.upper(),
                            category="high_limit_utilization",
                            severity="critical",
                            message=(
                                f"{resource.upper()} usage is at "
                                f"{limit_percentage}% of its configured limit."
                            ),
                            recommendation=(
                                "Investigate workload demand and "
                                "consider reviewing the configured limit."
                            ),
                            usage_percentage=limit_percentage,
                            confidence="low",
                            confidence_reason=(
                                "Based on a current usage snapshot. "
                                "Historical metrics are needed to confirm "
                                "sustained resource pressure."
                            )
                        )

                    elif limit_percentage >= 80:

                        add_recommendation(
                            resource=resource.upper(),
                            category="high_limit_utilization",
                            severity="warning",
                            message=(
                                f"{resource.upper()} usage is at "
                                f"{limit_percentage}% of its configured limit."
                            ),
                            recommendation=(
                                "Monitor resource consumption and "
                                "review whether the configured limit "
                                "is sufficient."
                            ),
                            usage_percentage=limit_percentage,
                            confidence="low",
                            confidence_reason=(
                                "Based on a current usage snapshot. "
                                "Historical metrics are needed to confirm "
                                "sustained resource pressure."
                            )
                        )

                # Potential over-provisioning
                if (
                    request_percentage is not None
                    and 0 <= request_percentage <= 20
                ):

                    add_recommendation(
                        resource=resource.upper(),
                        category="potential_overprovisioning",
                        severity="info",
                        message=(
                            f"{resource.upper()} usage is only "
                            f"{request_percentage}% of its configured request."
                        ),
                        recommendation=(
                            "Review historical workload usage before "
                            "considering a reduction in the resource request."
                        ),
                        usage_percentage=request_percentage,
                        confidence="low",
                        confidence_reason=(
                            "Low utilization in a single snapshot "
                            "does not establish sustained over-provisioning."
                        )
                    )

    return {
        "namespace": namespace or "all",
        "total_recommendations": len(recommendations),
        "summary": summary,
        "confidence_summary": confidence_summary,
        "recommendations": recommendations,
        "analysis_note": (
            "Workload classification uses explicit namespace labels "
            "or known Kubernetes system namespace names. Other namespaces "
            "remain unclassified unless explicitly labeled. Confidence "
            "indicates finding reliability, not the safety of applying "
            "a resource change. Usage-based recommendations rely on "
            "current snapshots; historical metrics are required for "
            "reliable resource rightsizing."
        )
    }