
import asyncio

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import StreamingResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.tools.kubernetes.cluster import get_cluster_health
from app.tools.kubernetes.nodes import get_nodes
from app.tools.kubernetes.namespaces import get_namespaces
from app.tools.kubernetes.pods import get_pods, get_pod_logs
from app.tools.kubernetes.deployments import get_deployments
from app.tools.kubernetes.events import get_events
from app.tools.kubernetes.services import get_services
from app.tools.kubernetes.log_stream import TooManyStreams, log_events, open_log_stream
from app.tools.kubernetes.errors import classify_tool_error
from app.tools.kubernetes.connection import (
    UnknownClusterError,
    list_clusters,
    select_cluster,
)
from app.tools.kubernetes.metrics import (
    get_node_metrics, 
    get_pod_metrics, 
    get_namespace_metrics, 
    get_node_resource_health,
    get_pod_resource_health,
    get_pod_resource_config_analysis,
    get_resource_optimization_recommendations
)
from app.api.chat import router as chat_router
from app.api.conversations import router as conversations_router
from app.api.knowledge import router as knowledge_router
from app.observability import RequestMetrics, setup_logging
from app.persistence.conversation_store import conversation_store
from app.rag.config import RAGConfig
from app.rag.vector_store import get_qdrant_client


import logging

setup_logging()
logger = logging.getLogger(__name__)

# HTTP status for each error category; anything else is 503.
ERROR_STATUS = {
    "authentication_failed": 401,
    "authorization_denied": 403,
    "not_found": 404,
    "kubernetes_api_error": 400,
    "internal_error": 500,
}


def api_error(exc: Exception, summary: str) -> HTTPException:
    """Log a failed cluster read and turn it into a REST error."""
    error = classify_tool_error(exc)
    category = error["category"]

    if category == "internal_error":
        logger.error(summary, exc_info=exc)
        detail = summary
    else:
        logger.warning("%s: %s", summary, error["message"])
        detail = f"{summary}: {error['message']}"

    return HTTPException(
        status_code=ERROR_STATUS.get(category, 503),
        detail=detail,
    )


async def cluster_from_query(cluster: str | None = Query(default=None)):
    """Every endpoint accepts ?cluster=<name>; without it the default is used."""
    try:
        select_cluster(cluster)
    except UnknownClusterError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise api_error(exc, "Unable to select the cluster")


app = FastAPI(
    dependencies=[Depends(cluster_from_query)],
    title="InfraMind AI",
    description="AI-powered Kubernetes Operations Copilot",
    version="0.1.0",
)

app.add_middleware(RequestMetrics)
app.include_router(knowledge_router, prefix="/api/v1", tags=["Knowledge"])

app.include_router(
    chat_router,
    prefix="/api/v1",
    tags=["AI Chat"],
)

app.include_router(
    conversations_router,
    prefix="/api/v1",
    tags=["Conversations"],
)

@app.get("/")
async def root():
    return {
        "application": "InfraMind AI",
        "status": "running",
        "version": "0.1.0",
    }


@app.get("/api/v1/health")
async def application_health():
    return {
        "status": "healthy",
        "service": "inframind-backend",
    }


@app.get("/api/v1/ready")
def readiness(response: Response):
    """
    Ready means the database answers. Qdrant and the cluster are reported
    too, but without them InfraMind still serves what it can.
    """

    def check(call) -> str:
        try:
            call()
            return "ok"
        except Exception:
            logger.warning("Readiness check failed", exc_info=True)
            return "unavailable"

    checks = {
        "database": check(conversation_store.count),
        "qdrant": check(
            lambda: get_qdrant_client().get_collection(RAGConfig.QDRANT_COLLECTION)
        ),
        "cluster": check(get_cluster_health),
    }
    if checks["database"] != "ok":
        response.status_code = 503
    status = "ready" if all(v == "ok" for v in checks.values()) else "degraded"
    return {"status": status if checks["database"] == "ok" else "not_ready", "checks": checks}


@app.get("/metrics", include_in_schema=False)
def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/api/v1/clusters")
def clusters():
    try:
        names, default = list_clusters()
    except Exception as exc:
        raise api_error(exc, "Unable to list clusters")
    return {"default": default, "clusters": names}


@app.get("/api/v1/cluster/health")
def cluster_health():
    try:
        return get_cluster_health()

    except Exception as exc:
        raise api_error(exc, "Unable to retrieve cluster health")

@app.get("/api/v1/nodes")
def list_nodes():
    try:
        return get_nodes()
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes nodes")

@app.get("/api/v1/namespaces")
def list_namespaces():
    try:
        return get_namespaces()
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes namespaces")

@app.get("/api/v1/pods")
def list_pods(namespace: str = None):
    try:
        return get_pods(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes pods")

@app.get("/api/v1/deployments")
def list_deployments(namespace: str = None):
    try:
        return get_deployments(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes deployments")

@app.get("/api/v1/events")
def list_events(
    namespace: str = None,
    event_type: str = None,
):
    try:
        return get_events(namespace, event_type)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes events")

@app.get("/api/v1/pods/{namespace}/{pod_name}/logs")
def pod_logs(
    namespace: str,
    pod_name: str,
    container: str = None,
    tail_lines: int = Query(default=100, ge=1, le=5000),
    previous: bool = False,
):
    try:
        return get_pod_logs(
            namespace=namespace,
            pod_name=pod_name,
            container=container,
            tail_lines=tail_lines,
            previous=previous,
        )
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve pod logs")

@app.get("/api/v1/pods/{namespace}/{pod_name}/logs/stream")
async def pod_log_stream(
    request: Request,
    namespace: str,
    pod_name: str,
    container: str = None,
    tail_lines: int = Query(default=200, ge=1, le=2000),
):
    """Follow a pod's log as server-sent events: `lines`, then `end` or `error`."""
    try:
        stream = await asyncio.to_thread(
            open_log_stream, namespace, pod_name, container, tail_lines
        )
    except TooManyStreams:
        raise HTTPException(429, "Too many log views are open. Close one and try again.")
    except Exception as exc:
        raise api_error(exc, "Unable to stream pod logs")

    return StreamingResponse(
        log_events(stream, request.is_disconnected),
        media_type="text/event-stream",
        # X-Accel-Buffering stops nginx from holding the lines back.
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/v1/services")
def list_services(namespace: str = None):
    try:
        return get_services(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve Kubernetes services")

@app.get("/api/v1/metrics/nodes")
def node_metrics():
    try:
        return get_node_metrics()
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve node metrics")

@app.get("/api/v1/metrics/pods")
def pod_metrics(namespace: str = None):
    try:
        return get_pod_metrics(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve pod metrics")

@app.get("/api/v1/metrics/namespaces")
def namespace_metrics(namespace: str = None):
    try:
        return get_namespace_metrics(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to retrieve namespace metrics")


@app.get("/api/v1/health/nodes")
def node_resource_health():
    try:
        return get_node_resource_health()
    except Exception as exc:
        raise api_error(exc, "Unable to analyze node resource health")

@app.get("/api/v1/health/pods")
def pod_resource_health(namespace: str = None):
    try:
        return get_pod_resource_health(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to analyze pod resource health")


@app.get("/api/v1/health/resources")
def pod_resource_config_analysis(namespace: str = None):
    try:
        return get_pod_resource_config_analysis(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to analyze pod resource configurations")


@app.get("/api/v1/recommendations/resources")
def resource_optimization_recommendations(namespace: str = None):
    try:
        return get_resource_optimization_recommendations(namespace)
    except Exception as exc:
        raise api_error(exc, "Unable to generate resource recommendations")
