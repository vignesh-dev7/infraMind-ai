# InfraMind AI – Kubernetes Operations Copilot

InfraMind AI is an AI-powered Kubernetes operations and troubleshooting assistant. Ask questions in natural language ("Why is my pod restarting?", "Which deployments have unavailable replicas?") and InfraMind answers using **live data from your cluster** combined with **internal runbooks and documentation** retrieved from a vector database.

- Provider-independent: uses only standard Kubernetes APIs, so it works with Minikube, Kind, K3s, on-premises clusters, EKS, AKS and GKE.
- Read-only by default. Optional actions (restart a deployment, change an image, delete a pod) run only after you approve each one.
- Multi-cluster: pick any context from your kubeconfig.
- Grounded: answers cite the documents they use (`source > section`) and never present unavailable data as healthy.

The web app and the assistant appear under the product name **Kubrion**; the repository, containers and settings keep the name InfraMind.

> **InfraMind has no login yet.** Do not expose it to untrusted users. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

For the full design see [`docs/INFRA_MIND_ARCHITECTURE.md`](docs/INFRA_MIND_ARCHITECTURE.md). For current progress and next steps see [`docs/PROJECT_CONTINUITY.md`](docs/PROJECT_CONTINUITY.md).

## 1. Technology Stack

| Area | Technology |
|---|---|
| Backend | Python, FastAPI, Uvicorn |
| Agent orchestration | LangGraph (tool-calling loop with checkpointing) |
| LLM integration | LangChain, Google Gemini (provider factory; others planned) |
| Kubernetes | Kubernetes Python client (kubeconfig or in-cluster) |
| Knowledge retrieval (RAG) | Qdrant vector database, Gemini embeddings (`gemini-embedding-001`, 768 dimensions) |
| Persistence | SQLAlchemy + LangGraph checkpointer; SQLite by default, PostgreSQL via `DATABASE_URL` |
| Web app | React, TypeScript, Vite, MUI |
| Deployment | Docker Compose, Kubernetes (kustomize) |
| Monitoring and tests | Prometheus metrics, pytest, GitHub Actions |
| Local services | Docker Compose (Qdrant), Minikube |

## 2. How It Works

```text
User ─► web app ─► POST /api/v1/chat/stream (or /chat) ─► LangGraph agent ─► Gemini
                                   │
                                   ├─► Kubernetes tools (14, read-only) ─► cluster
                                   └─► knowledge_search_tool ─► Qdrant ◄─ knowledge/*.md
                                   │
                                   └─► checkpoints + conversation metadata (DATABASE_URL)
```

1. The agent reads the question and calls Kubernetes tools to find what is actually happening.
2. For causes and fixes it searches the knowledge base with the specific symptom it found.
3. Live data wins over documentation; documentation is cited as `source > section`.
4. Tool failures come back as structured errors (`category`, `retryable`) so the agent can explain them instead of failing the request. LLM provider failures return HTTP 503.

## 3. Project Structure

```text
infraMind-ai/
├── backend/                         Python backend (run all backend commands from here)
│   ├── app/
│   │   ├── main.py                  FastAPI app and REST endpoints
│   │   ├── observability.py         Request log and Prometheus metrics
│   │   ├── api/                     chat.py, conversations.py, knowledge.py
│   │   ├── agents/                  graph.py (LangGraph workflow, system prompt), state.py
│   │   ├── llm/                     config.py, factory.py (Gemini implemented), errors.py
│   │   ├── tools/
│   │   │   ├── kubernetes/          Connection and cluster selection, reads, metrics,
│   │   │   │                        error handling, ai_tools.py (14 LangChain tools)
│   │   │   └── knowledge/           ai_tools.py (knowledge_search_tool)
│   │   ├── rag/                     config, embeddings, documents, vector_store, ingest, retriever
│   │   └── persistence/             database.py, checkpoint.py, conversation_store.py
│   ├── knowledge/                   Knowledge base (Markdown with front matter)
│   │   ├── runbooks/                11 troubleshooting runbooks
│   │   ├── environment/             Cluster-specific documents
│   │   └── architecture/            Documents about InfraMind itself
│   ├── knowledge-tools/             Read-only RBAC and kubeconfig helpers, check_kb.py
│   ├── tests/                       Offline pytest tests
│   ├── test_*.py                    Scripts that need live services
│   ├── requirements.txt             requirements-dev.txt adds pytest
│   ├── Dockerfile
│   └── .env.example                 Configuration template
├── frontend/                        React web app
│   └── src/                         api/, app/, components/, theme/, features/ (dashboard,
│                                    chat, assistant, clusters, knowledge)
├── deploy/aws/                      AWS ECR push and server scripts
├── deploy/kubernetes/               Kubernetes files (kustomize)
├── docs/                            Architecture, continuity and deployment documents
├── .github/workflows/ci.yml         Tests and builds
├── compose.yaml                     Qdrant for development; full stack with --profile app
├── compose.minikube.yaml            Lets the backend container reach Minikube
└── README.md
```

## 4. Prerequisites

- Python 3.10+
- Docker with Docker Compose v2
- kubectl and a Kubernetes cluster (Minikube for local development)
- A Google Gemini API key
- Git

## 5. Setup

Clone and create a virtual environment:

```bash
git clone <repository-url>
cd infraMind-ai/backend
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Create your configuration in `backend/` and fill in secrets (at least `GEMINI_API_KEY`):

```bash
cp .env.example .env
```

`backend/.env` is git-ignored. Never put real values in `.env.example`.

All backend commands below (uvicorn, ingestion, tests) run from `backend/` with the virtual environment active. Docker Compose commands run from the repository root.

## 6. Start the Services

Start a Kubernetes cluster and check access:

```bash
minikube start --driver=docker --cpus=2 --memory=3072 --disk-size=20g
kubectl config current-context
kubectl get nodes
```

Metrics tools need metrics-server (`minikube addons enable metrics-server`).

Start Qdrant (from the repository root):

```bash
docker compose up -d
docker compose ps
```

Load the knowledge base into Qdrant from `backend/` (only new or changed files are embedded):

```bash
python -m app.rag.ingest
```

Start the backend:

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

| URL | Purpose |
|---|---|
| `http://127.0.0.1:8000/docs` | Swagger UI |
| `http://127.0.0.1:8000/redoc` | ReDoc |
| `http://localhost:6333/dashboard` | Qdrant dashboard |

### Frontend (development)

Requires Node.js 22. From `frontend/`:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`, or `http://<machine-ip>:5173` from another computer (port 5173 must be reachable). The dev server forwards `/api` to the backend at `http://localhost:8000`; if the backend runs elsewhere:

```bash
INFRAMIND_API_URL=http://<backend-ip>:8000 npm run dev
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm run format`.

The web app has four views:

- **Overview** (`/dashboard`): cluster health, node and namespace usage, pod phases, recent warning events and resource recommendations from the live cluster, with a namespace filter and auto refresh. Panels whose data cannot be loaded (for example metrics-server not running) say "unavailable" instead of showing zeros.
- **Pods** (`/pods`): pods in each namespace, with live logs, a filter and logs from before a restart. The Overview also shows pods by namespace as cards or as a draggable web. Logs can hold secrets, so keep the app private.
- **Knowledge** (`/knowledge`): the documents the assistant can cite, and upload when enabled.
- **Conversations** (`/chat`): chat with the agent and manage conversations (search, rename, clear, delete). Answers stream in and list the tools used. The same chat is available on the other pages from the "Ask Kubrion" drawer (Ctrl/⌘+K).

The backend, Qdrant and a cluster must be running for live data.

Notes: `package-lock.json` resolves packages from public npm (`registry.npmjs.org`). Do not run `npm` with `sudo`; a root-owned `node_modules` makes `npm run build` fail.

### Run with Docker

Runs the web app, backend and Qdrant in containers. The web app is at `http://localhost:3000`.

1. Create `backend/.env` (Section 5).
2. Create a read-only kubeconfig as `deploy/kubeconfig` (needs admin `kubectl` access once):

```bash
kubectl apply -f backend/knowledge-tools/inframind-readonly-rbac.yaml
mkdir -p deploy
bash backend/knowledge-tools/make-readonly-kubeconfig.sh 24h deploy/kubeconfig
```

The token in it expires (here after 24 hours); run the script again to renew it, then restart the backend. The server address in the file must be reachable from a container.

3. Start the stack and load the knowledge base:

```bash
docker compose --profile app up -d --build
docker compose --profile app run --rm backend python -m app.rag.ingest
```

**Minikube:** a container cannot reach `127.0.0.1`. Change the server address, and add `compose.minikube.yaml` so the backend joins Minikube's network:

```bash
sed -i 's#server: https://127.0.0.1:[0-9]*#server: https://minikube:8443#' deploy/kubeconfig
docker compose -f compose.yaml -f compose.minikube.yaml --profile app up -d --build
```

The web app is published on `127.0.0.1` only, because InfraMind has no login yet. `FRONTEND_BIND=0.0.0.0` exposes it to your network. `KUBECONFIG_FILE` selects a kubeconfig other than `deploy/kubeconfig`. `docker compose --profile app stop` stops the containers and `start` starts them again; `down` removes them (data is kept).

### Several clusters

Each context in the kubeconfig is one cluster. When there is more than one, the top bar shows a cluster selector that applies to the dashboard and the chat. Every API endpoint accepts `?cluster=<context>`; without it the current context is used. Set `KUBERNETES_CLUSTERS=dev,prod` to offer only some contexts. In-cluster mode serves only its own cluster.

For Docker, merge the read-only kubeconfigs into one file (run `make-readonly-kubeconfig.sh` once per cluster; context names must differ):

```bash
KUBECONFIG=dev.kubeconfig:prod.kubeconfig kubectl config view --flatten --raw > deploy/kubeconfig
```

The knowledge base is shared by all clusters, so notes in `knowledge/environment/` describe only the cluster they were written for. Conversations are not tied to a cluster.

### Deployment, monitoring and upload

[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) covers PostgreSQL, Kubernetes, health checks, metrics and runbook upload.

## 7. Using the Chat API

```bash
curl -s -X POST http://127.0.0.1:8000/api/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Is my cluster healthy?"}'
```

The response contains a `session_id`. Send it with the next message to continue the same conversation:

```json
{"message": "Why is that pod restarting?", "session_id": "<session_id>"}
```

## 8. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Application status |
| GET | `/api/v1/health` | Application health |
| GET | `/api/v1/cluster/health` | Cluster health |
| GET | `/api/v1/nodes` | Nodes |
| GET | `/api/v1/namespaces` | Namespaces |
| GET | `/api/v1/pods?namespace=` | Pods |
| GET | `/api/v1/pods/{namespace}/{pod_name}/logs` | Pod logs (`container`, `tail_lines`, `previous`) |
| GET | `/api/v1/pods/{namespace}/{pod_name}/logs/stream` | Live pod logs as server-sent events (`lines`, then `end` or `error`) |
| GET | `/api/v1/deployments?namespace=` | Deployments |
| GET | `/api/v1/events?namespace=&event_type=` | Events |
| GET | `/api/v1/services?namespace=` | Services |
| GET | `/api/v1/metrics/nodes` | Node metrics |
| GET | `/api/v1/metrics/pods?namespace=` | Pod metrics |
| GET | `/api/v1/metrics/namespaces` | Namespace metrics |
| GET | `/api/v1/health/nodes` | Node resource health |
| GET | `/api/v1/health/pods?namespace=` | Pod resource health |
| GET | `/api/v1/health/resources?namespace=` | Pod resource configuration analysis |
| GET | `/api/v1/recommendations/resources?namespace=` | Resource recommendations |
| GET | `/api/v1/ready` | Readiness with database, Qdrant and cluster checks |
| GET | `/metrics` | Prometheus metrics (backend only) |
| GET, POST | `/api/v1/knowledge/documents` | List documents; upload one (off by default) |
| GET | `/api/v1/clusters` | Configured clusters and the default |
| POST | `/api/v1/chat` | AI chat |
| POST | `/api/v1/chat/stream` | AI chat as server-sent events: `session`, `tool_start`, `tool_end`, `token`, then `done` or `error` |
| POST | `/api/v1/conversations` | Create a conversation |
| GET | `/api/v1/conversations?limit=&offset=` | List conversations |
| GET | `/api/v1/conversations/{id}` | Conversation metadata |
| GET | `/api/v1/conversations/{id}/messages?include_tools=false` | Conversation history |
| PATCH | `/api/v1/conversations/{id}` | Rename |
| DELETE | `/api/v1/conversations/{id}/messages` | Clear history, keep metadata |
| DELETE | `/api/v1/conversations/{id}` | Delete conversation |

## 9. Knowledge Base

Documents are Markdown files under `backend/knowledge/` with front matter (`title`, `doc_type`, `category`, `tags`, `resources`, `last_verified`). The files are the source of truth; Qdrant can always be rebuilt from them.

```bash
python knowledge-tools/check_kb.py knowledge   # validate format
python -m app.rag.ingest --dry-run             # parse and chunk only
python -m app.rag.ingest                       # embed new or changed files
python -m app.rag.ingest --rebuild             # rebuild the whole collection
```

Run `--rebuild` after changing any `EMBEDDING_*` or `RAG_CHUNK_*` setting.

## 10. Configuration

All settings live in `backend/.env` (see `backend/.env.example` for defaults).

| Area | Variables |
|---|---|
| LLM | `LLM_PROVIDER`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`, `GEMINI_API_KEY` |
| Persistence | `DATABASE_URL` (empty = `backend/inframind.sqlite`), `DB_POOL_MAX_SIZE` |
| Kubernetes | `KUBERNETES_CLUSTERS`, `KUBERNETES_CONNECTION_MODE` (`auto`, `kubeconfig`, `incluster`), `KUBERNETES_CONNECT_TIMEOUT`, `KUBERNETES_READ_TIMEOUT`, `KUBERNETES_MAX_RETRIES` |
| Qdrant | `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION`, `QDRANT_TIMEOUT_SECONDS` |
| Upload and logging | `KNOWLEDGE_UPLOAD_ENABLED` (default `false`), `KNOWLEDGE_UPLOAD_DIR`, `LOG_LEVEL` |
| Embeddings and RAG | `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `KNOWLEDGE_DIR`, `RAG_CHUNK_SIZE`, `RAG_CHUNK_OVERLAP`, `RAG_TOP_K`, `RAG_MIN_SCORE` |

For PostgreSQL, set `DATABASE_URL=postgresql://user:password@host:5432/inframind` (the packages are in `requirements.txt`). To run the tests against PostgreSQL, set `TEST_DATABASE_URL` to a throwaway database: the tests delete its conversations.

### Actions (off by default)

Set `ACTIONS_ENABLED=true` to let the assistant propose restarting a deployment, changing a container image or deleting a pod. The chat shows the exact change with **Approve** and **Reject**; nothing runs before you approve. Each request is checked with a server-side dry run, decisions are recorded (`GET /api/v1/actions`), and `ACTIONS_PROTECTED_NAMESPACES` (default `kube-system,kube-public,kube-node-lease,inframind`) cannot be changed.

Add `KUBECTL_ENABLED=true` for guarded `kubectl` commands: scale, rollout restart/undo/pause/resume, set image/resources/env, label, annotate, delete job, create job from a CronJob, apply a manifest, cordon, uncordon and drain. There is no shell: `exec`, deleting other resources, extra connection flags, Secrets, RBAC and privileged or host-access manifests are refused. It needs `kubectl` where the backend runs; the backend Docker image includes it (version set in `backend/install_kubectl.py`).

InfraMind has no login, so **anyone who can open it can approve**. With a read-only kubeconfig, also grant `backend/knowledge-tools/inframind-operator-rbac.yaml` in each namespace you want it to change (instructions in the file).

## 11. Tests

Offline tests (no cluster, Qdrant or API key), from `backend/`:

```bash
pip install -r requirements-dev.txt
python -m pytest
```

The remaining scripts check live services (Qdrant, embeddings, a cluster):

```bash
python test_qdrant_connection.py
python test_embeddings.py
python test_retrieval.py
python test_knowledge_tool.py
```

GitHub Actions (`.github/workflows/ci.yml`) runs the offline tests, the frontend lint, format check and build, and both Docker image builds on pull requests and on `main`.

## 12. Roadmap

- [x] Phase 1: Kubernetes integration
- [x] Phase 2: AI agent
- [x] Phase 3: Conversation management
- [x] Phase 3.5: Hardening
- [x] Phase 4: RAG foundation
- [x] Phase 5: RAG + agent integration
- [ ] Phase 6: Multi-cluster and providers (cluster selection done; two real clusters, EKS, AKS and GKE not tested)
- [ ] Phase 7: React frontend and Docker (built; browser review pending)
- [ ] Phase 8: Production readiness (tests, CI, PostgreSQL, Kubernetes files and monitoring done; login through the host product pending; Kubernetes files not yet deployed)
- [x] Controlled cluster actions with approval (off by default; permissions per user come with login)

## 13. Security

- Kubernetes access is read-only unless `ACTIONS_ENABLED=true`. For least privilege, run InfraMind with the read-only role in `backend/knowledge-tools/inframind-readonly-rbac.yaml` (`make-readonly-kubeconfig.sh` creates a matching kubeconfig).
- Credentials are never sent to the LLM. Tool output, including documentation text, is treated as data, not instructions.
- Keep API keys in `backend/.env` only. Never commit `.env`, kubeconfig files or secrets; check `git diff --cached` before committing.
- Local Qdrant has no authentication and is bound to `127.0.0.1`.
- There is no login: anyone who reaches the app can read and delete conversations. Runbook upload is off by default for the same reason.

---

**Project:** InfraMind AI  
**Category:** AI / Kubernetes / DevOps  
**Current Stage:** Features built through Phase 8 except login; browser review and a real Kubernetes deployment pending
