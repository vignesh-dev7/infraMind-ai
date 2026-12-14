# InfraMind AI – Deployment Guide

## Before you deploy

- **InfraMind has no login.** Anyone who reaches it can read all conversations. Keep it private, or put it behind your product's authentication. The product's existing role-based login can be connected later (not built yet).
- Cluster access is read-only unless `ACTIONS_ENABLED=true`. Leave it off until there is a login, or anyone who reaches InfraMind can approve changes. To use it, also grant `backend/knowledge-tools/inframind-operator-rbac.yaml` per namespace.
- Questions, tool results and documentation are sent to the AI provider.

## Option 1: Docker Compose

See README, "Run with Docker".

### PostgreSQL

SQLite is the default. To use PostgreSQL, add to `.env` in the project root (not `backend/.env`):

```bash
POSTGRES_PASSWORD=<choose one>
COMPOSE_DATABASE_URL=postgresql://postgres:<the same password>@postgres:5432/inframind
```

Use letters and digits in the password, or URL-encode it. Then add `--profile postgres`:

```bash
docker compose --profile app --profile postgres up -d --build
```

(With Minikube, add the two `-f` options from the README.) Existing SQLite conversations are not copied across.

### Images from AWS ECR

To run the Compose stack on a server that pulls its images from AWS, see [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md).

## Option 2: Kubernetes

The files in `deploy/kubernetes/` run InfraMind inside the cluster it watches, with a read-only service account, SQLite and one backend replica.

1. Build the images, then push them to your registry or load them into Minikube:

```bash
docker compose --profile app build
minikube image load inframind-backend:latest
minikube image load inframind-frontend:latest
```

For a registry, set `newName` and `newTag` under `images` in `kustomization.yaml`.

2. Create the namespace and the Secret holding your settings:

```bash
kubectl apply -f deploy/kubernetes/namespace.yaml
kubectl -n inframind create secret generic inframind-env --from-env-file=backend/.env
```

3. Deploy and load the knowledge base:

```bash
kubectl apply -k deploy/kubernetes
kubectl -n inframind rollout status deploy/backend
kubectl -n inframind exec deploy/backend -- python -m app.rag.ingest
```

4. Open it at `http://localhost:3000`:

```bash
kubectl -n inframind port-forward svc/frontend 3000:8080
```

Remove it, including its data:

```bash
kubectl delete -k deploy/kubernetes
```

Metrics panels need metrics-server in the cluster. The Kubernetes files have been validated with a client dry run only; they have not been applied to a cluster yet.

**WSL:** if the Docker web app does not open from Windows, set `FRONTEND_BIND=0.0.0.0`.

## Logging and monitoring

| What | Where |
|---|---|
| Liveness | `GET /api/v1/health` |
| Readiness | `GET /api/v1/ready`: 503 only if the database fails; reports `degraded` if Qdrant or the cluster does not answer |
| Metrics | `GET /metrics` on the backend, in Prometheus format. Not published by the web proxy. |
| Logs | Standard output; level set by `LOG_LEVEL`. Messages and tool results are not logged by the request log. |

| Metric | Meaning |
|---|---|
| `inframind_http_requests_total` | Requests by method, route and status |
| `inframind_http_request_seconds` | Duration, including the whole streamed answer |
| `inframind_tool_calls_total` | Agent tool calls by tool and outcome |
| `inframind_llm_errors_total` | Failed calls to the AI provider |

## Runbook upload

Off by default. Set `KNOWLEDGE_UPLOAD_ENABLED=true` to upload Markdown files on the Knowledge page. Anyone who can open InfraMind can then add text that the assistant repeats to others, so enable it only for trusted users. Uploads are stored in `KNOWLEDGE_UPLOAD_DIR` (the `/data` volume in containers) and cannot replace shipped documents. There is no delete button: remove the file and run ingestion again.
