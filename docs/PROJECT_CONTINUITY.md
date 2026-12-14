# InfraMind AI
## Project Progress & Development Continuity

**Document Type:** Development Handover and Progress Tracker  
**Project:** InfraMind AI  
**Last Updated:** 14 December 2026  
**Current Phase:** Phases 1–5 done; 6, 7 and 8 built except the items in Section 9  
**Current Status:** Active development. The latest work is on branch `kubrion-ui-pods-logs` (commit `b9df03c`, pushed, not yet merged into `main`). Not yet done: a Kubernetes deployment of InfraMind itself, login through the host product.  
**Product name:** the web app and assistant show **Kubrion** (14 Dec 2026). The repository, folders, containers, images, storage keys and metrics keep the name InfraMind.

---

# 1. Purpose

This document maintains the current development state of InfraMind AI.

It records:

- What has been implemented.
- What has been tested.
- Current repository structure.
- Current technology and configuration.
- Technical decisions made during development.
- Pending implementation tasks.
- Known issues.
- The exact next development step.

This document is intended to be understood by any AI assistant, coding agent, developer or engineering team.

It is not tied to a particular AI model or development platform.

The actual Git repository is the source of truth for code. This document is the source of truth for development context and progress.

Permanent design lives in `docs/INFRA_MIND_ARCHITECTURE.md`. Do not copy the architecture document into this file (this happened by mistake in commit `f8c4013` "Docs: Phase 3 complete" and was reverted on 7 Dec 2026).

---

# 2. Project Reference

**Project Name:** InfraMind AI

**Purpose:** AI-powered, provider-independent Kubernetes operations and troubleshooting copilot.

**Backend:** Python + FastAPI

**Agent Framework:** LangGraph

**LLM Integration:** LangChain

**Current LLM Provider:** Google Gemini

**Kubernetes Integration:** Kubernetes Python Client

**Database Layer:** Configurable via `DATABASE_URL` (SQLite by default, PostgreSQL tested)

**Conversation Persistence:** LangGraph checkpointer (SqliteSaver or PostgresSaver, selected by configuration)

**Conversation Metadata:** SQLAlchemy Core (`conversations` table)

**Vector Database (RAG):** Qdrant, local Docker via `compose.yaml`; used by the agent through `knowledge_search_tool`

**Embeddings:** Gemini `gemini-embedding-001`, 768 dimensions, behind a provider-independent factory

**Frontend:** React, TypeScript, Vite, MUI (`frontend/`)

**GitHub Repository (public):**

https://github.com/vignesh-dev7/infraMind-ai

**Known Development Environment:**

- OS: Ubuntu 24.04 (WSL)
- Python: 3.12
- Kubernetes: Minikube (development)
- Container Runtime: Docker (`docker.io` from Ubuntu packages)
- Docker Compose: v2, from Ubuntu package `docker-compose-v2` (`docker compose`, with a space). The old v1 `docker-compose` was removed; it does not support the `name:` key in `compose.yaml`.
- Virtual Environment: venv

The knowledge base environment documents (`knowledge/environment/`) were collected from a separate cluster: single-node K3s `v1.25.6+k3s1` (snapshot 7 Dec 2026), collected with the read-only tooling in `knowledge-tools/`.

**Current Project Path:**

`/home/vigneshp/infraMind-ai`

Verify the actual current project path before executing commands.

**Key Package Versions** (installed in `backend/venv`, 10 Dec 2026):

| Package | Version |
|---|---|
| fastapi | 0.166.0 |
| langgraph | 1.3.0 |
| langgraph-checkpoint-sqlite / -postgres | 3.1.3 / 3.2.1 |
| langchain / langchain-google-genai | 1.5.3 / 4.6.0 |
| sqlalchemy | 2.1.10 |
| psycopg | 3.3.10 |
| qdrant-client | 1.15.1 (keep within one minor version of the server, `qdrant/qdrant:v1.15.4`) |
| Node.js (frontend) | 22 |

---

# 3. Current Development Summary

The application can:

1. Connect to one or more Kubernetes clusters (one kubeconfig context each, or in-cluster), read-only by default, with timeouts.
2. Report cluster, node, namespace, pod, deployment, service and event information, pod logs, metrics, resource health and recommendations.
3. Answer questions with Gemini through a LangGraph agent with 14 Kubernetes tools and `knowledge_search_tool`, citing documents as `source > section`.
4. Stream answers to the web app and show which tools were used.
5. Keep and manage conversations in SQLite or PostgreSQL.
6. Show a dashboard with a cluster selector, namespace filter, chat page, assistant drawer and knowledge base page.
7. Accept runbook uploads when enabled (off by default).
8. Run with Docker Compose or on Kubernetes, with health, readiness and Prometheus metrics.
9. Be checked by offline pytest tests and a GitHub Actions workflow.
10. When turned on, restart, change images, delete pods and run an allowlist of `kubectl` commands, each only after the user approves it.

It has no login. The decision is to use the host product's role-based login at real deployment (7.21).

---

# 4. Implemented Features

## 4.1 FastAPI Backend

Status: Completed

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Swagger documentation: `http://127.0.0.1:8000/docs`

## 4.2 Kubernetes Connection

Status: Implemented (timeouts added 7 Dec 2026)

File: `app/tools/kubernetes/connection.py`

- `KUBERNETES_CONNECTION_MODE`: `auto` (in-cluster when running in a pod, else kubeconfig), `kubeconfig`, `incluster`.
- Each kubeconfig context is a cluster; `KUBERNETES_CLUSTERS` limits the list (4.27).
- Clients are created once per cluster and cached (`lru_cache`): CoreV1Api, AppsV1Api, VersionApi, CustomObjectsApi. Restart the app after changing kubeconfig.
- Every API object is wrapped by `_TimeoutApi`, which adds a default `_request_timeout=(connect, read)` to every call unless the caller passes one. No tool module needed changes.
- `configuration.retries` limits urllib3 retries (default urllib3 behavior is 3 retries, which multiplied the connect timeout).
- Settings are read inside `get_kubernetes_clients()`, not at import time, because `main.py` imports the tools before `.env` is loaded.

| Variable | Default |
|---|---|
| `KUBERNETES_CONNECT_TIMEOUT` | 5 s |
| `KUBERNETES_READ_TIMEOUT` | 30 s |
| `KUBERNETES_MAX_RETRIES` | 1 |

## 4.3 Kubernetes Operations

Status: Implemented

Cluster health, nodes, namespaces, pods, pod logs, deployments, events, services.

## 4.4 Metrics Integration

Status: Implemented

Node, pod and namespace CPU and memory usage and utilization percentages from Metrics Server (`metrics.k8s.io/v1beta1`). Current values only, no history.

Since 7 Dec 2026, all metrics API calls go through `_list_metrics()` in `app/tools/kubernetes/metrics.py`. A 404 (metrics-server not installed) or 503 (not ready) raises `MetricsUnavailableError`; other errors such as 403 pass through to the general error classifier.

## 4.5 Resource Health and Recommendations

Status: Implemented

Node and pod resource health, request and limit analysis, utilization analysis, optimization recommendations. Workloads are classified by the namespace label `inframind.ai/workload-type` (`system` | `application`), falling back to known system namespace names; everything else is `unknown`.

## 4.6 LangChain Kubernetes Tools

Status: Implemented

13 read-only tools in `app/tools/kubernetes/ai_tools.py`:

1. cluster_health_tool
2. nodes_tool
3. pods_tool
4. deployments_tool
5. events_tool
6. node_metrics_tool
7. pod_metrics_tool
8. resource_recommendations_tool
9. namespace_metrics_tool
10. node_resource_health_tool
11. pod_resource_health_tool
12. pod_resource_config_tool
13. services_tool (added 8 Dec 2026, see 4.22)

The knowledge base tool is separate, in `app/tools/knowledge/ai_tools.py` (see 4.20).

## 4.7 LLM Integration

Status: Implemented (timeouts and error handling added 7 Dec 2026)

Files: `app/llm/config.py`, `app/llm/factory.py`, `app/llm/errors.py`

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-3.5-flash-lite
LLM_TIMEOUT_SECONDS=60
LLM_MAX_RETRIES=2
```

- Only Gemini is implemented; `openai`, `anthropic` and `ollama` raise `NotImplementedError`.
- `timeout` and `max_retries` are passed to `ChatGoogleGenerativeAI` (its default of 6 retries could hang a request for a long time during an outage).
- `LLMProviderError` (`app/llm/errors.py`) is a provider-independent exception raised by the agent when the LLM call fails.

## 4.8 LangGraph Agent

Status: Implemented

Files: `app/agents/state.py`, `app/agents/graph.py`

```python
class AgentState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    user_query: str
    response: str
```

Workflow: `process_query` (LLM with tools bound) → `tools_condition` → `tools` (ToolNode) → back to `process_query` until the LLM answers without tool calls.

- The graph is compiled with the checkpointer from `app/persistence/checkpoint.py`.
- `process_query` wraps `llm.invoke` and raises `LLMProviderError` on any provider failure.
- `ToolNode(AGENT_TOOLS, handle_tool_errors=handle_tool_error)`: see 4.14 and 4.21.
- The system prompt tells the model how to read structured tool errors (`"error": true`, `category`, `retryable`), never to present unavailable data as healthy or zero, and not to retry non-retryable errors.

## 4.9 Conversation Checkpointing

Status: Completed

File: `app/persistence/checkpoint.py`

- Reads `DATABASE_URL`.
- `sqlite` URL → `SqliteSaver` (WAL, `check_same_thread=False`, `timeout=30`).
- `postgresql` URL → `PostgresSaver` with a `psycopg_pool.ConnectionPool` (`autocommit=True`, `prepare_threshold=0`, `dict_row`). Postgres libraries are imported lazily.
- `setup()` is called on startup.
- Default database file: `inframind.sqlite` in the project root (git-ignored).
- SQLite schema: `checkpoints`, `writes`.

Checkpointing stores LangGraph workflow and conversation state. It is not the RAG database.

## 4.10 Session-Aware Chat API

Status: Completed

File: `app/api/chat.py`, endpoint `POST /api/v1/chat`

```json
{ "message": "Check my Kubernetes cluster health", "session_id": null }
```

- `session_id` is optional; a UUID is generated if missing. It is used as the LangGraph `thread_id`.
- After a successful answer, `conversation_store.touch(session_id, message)` updates the metadata. A metadata failure is logged and does not fail the request.

| Situation | HTTP status |
|---|---|
| Success | 200 |
| Agent produced no answer | 502 |
| LLM provider failure (`LLMProviderError`) | 503 "The AI provider is currently unavailable. Please try again later." |
| Any other failure | 500 |
| Kubernetes tool failure | 200: the LLM explains the structured error (see 4.14) |

## 4.11 Configurable Database Layer

Status: Implemented. SQLite and PostgreSQL both tested (4.28).

File: `app/persistence/database.py`

- `DATABASE_URL`, default `sqlite:///<project_root>/inframind.sqlite`.
- `postgres://` → `postgresql://`; plain `postgresql://` → `postgresql+psycopg://` (psycopg 3).
- Supported backends: `sqlite`, `postgresql`.
- `DB_POOL_MAX_SIZE` (default 10).

## 4.12 Conversation Metadata Store

Status: Completed and tested

File: `app/persistence/conversation_store.py`

```sql
conversations (
    session_id  VARCHAR(128) PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    created_at  VARCHAR(32)  NOT NULL,  -- ISO-8601 UTC, microsecond precision
    updated_at  VARCHAR(32)  NOT NULL   -- indexed
)
```

Methods: `create`, `get`, `list_conversations`, `count`, `touch`, `rename`, `delete`. Default title `New conversation`; auto title from the first user message, truncated to 60 characters.

Test: `tests/test_conversation_store.py`.

## 4.13 Conversation Management API

Status: Completed (commits `55890ab`, `75b6e7a`)

File: `app/api/conversations.py`, registered in `app/main.py` under `/api/v1`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/conversations` | Create an empty conversation (optional title) → 201 |
| GET | `/api/v1/conversations?limit=&offset=` | List conversations (with total) |
| GET | `/api/v1/conversations/{id}` | Get metadata |
| GET | `/api/v1/conversations/{id}/messages?include_tools=false` | History |
| PATCH | `/api/v1/conversations/{id}` | Rename |
| DELETE | `/api/v1/conversations/{id}/messages` | Clear history, keep metadata |
| DELETE | `/api/v1/conversations/{id}` | Delete checkpoints, then metadata → 204 |

`include_tools=true` also returns assistant tool requests and tool results (`role=tool`), which is how structured tool errors can be inspected.

## 4.14 Tool Error Handling

Status: Implemented (7 Dec 2026)

File: `app/tools/kubernetes/errors.py`

Problem solved: LangGraph's ToolNode (langgraph-prebuilt 1.x) by default re-raises every exception except invalid tool arguments. A failing tool aborted the request with HTTP 500 and left a tool call without a result in the checkpoint, which could break later messages in the same session.

Now every tool failure is returned to the LLM as a `ToolMessage` (`status="error"`) with JSON content:

```json
{"error": true, "category": "authorization_denied", "message": "pods is forbidden: ...", "retryable": false}
```

| Raised exception | category | retryable |
|---|---|---|
| `MetricsUnavailableError` | `metrics_unavailable` | false |
| `ApiException` 401 | `authentication_failed` | false |
| `ApiException` 403 | `authorization_denied` | false |
| `ApiException` 404 | `not_found` | false |
| `ApiException` 429 or ≥ 500 | `cluster_error` | true |
| `ApiException` other | `kubernetes_api_error` | false |
| `ConfigException` | `configuration_error` | false |
| urllib3 `HTTPError`, `ConnectionError`, `TimeoutError` | `cluster_unavailable` | true |
| anything else | `internal_error` (logged with traceback) | false |

- `classify_tool_error(exc)` builds the dict; for `ApiException` it uses the Kubernetes `message` from the JSON body, falling back to `reason`. No tracebacks, tokens or raw bodies are included.
- `handle_tool_error(exc: Exception)` logs and returns JSON. The `Exception` annotation is required: ToolNode reads it to decide which exceptions the handler receives.

Test: `tests/test_tool_errors.py` (no cluster needed).

End-to-end checks (reported done by the developer, 7 Dec 2026): metrics-server disabled, cluster unreachable, invalid token, RBAC-denied ServiceAccount, follow-up message in the same session, and the Kubernetes timeout against an unreachable IP. The exact outputs were not recorded here.

## 4.15 RAG Foundation: Qdrant

Status: Done (Phase 4, Step 1)

- `compose.yaml`: service `qdrant`, image `qdrant/qdrant:v1.15.4`, container `inframind-qdrant`, ports bound to `127.0.0.1` only (6333 REST and dashboard, 6334 gRPC; local Qdrant has no authentication), named volume `inframind-qdrant-data`.
- `qdrant-client` added to `requirements.txt`.
- Test: `test_qdrant_connection.py`.
- Production: Qdrant always runs as a separate service (Compose service, Helm chart in Kubernetes, or Qdrant Cloud). InfraMind only needs `QDRANT_URL` and `QDRANT_API_KEY`.

## 4.16 RAG Foundation: Configuration and Embeddings

Status: Done (Phase 4, Step 2)

Files: `app/rag/__init__.py`, `app/rag/config.py`, `app/rag/embeddings.py`

- `RAGConfig` holds embedding, Qdrant, chunking and retrieval settings.
- `get_embeddings()` returns a LangChain `Embeddings` object (cached). Gemini: `GoogleGenerativeAIEmbeddings(model, google_api_key, output_dimensionality)`. `embed_documents()` uses task type `RETRIEVAL_DOCUMENT`, `embed_query()` uses `RETRIEVAL_QUERY`.
- `openai` and `local` raise `NotImplementedError`.
- `get_embedding_info()` returns provider, model and dimensions; it will be stored with the Qdrant collection in Step 4.
- Test: `test_embeddings.py` (vector size, and the CrashLoopBackOff text ranks closest to "Why does my pod keep restarting?").

## 4.17 RAG Foundation: Knowledge Base

Status: Done (Phase 4, Step 3). Architecture documents and the `service-no-endpoints` runbook corrected against the code on 8 Dec 2026 (`last_verified: 2026-12-08`); `check_kb.py` all `ok`. The remaining `TODO: confirm with team` items are only in `knowledge/environment/` and are real questions for the team.

17 Markdown documents, generated with an AI prompt and checked by `knowledge-tools/check_kb.py` (all `ok` on 7 Dec 2026):

| Folder | doc_type | Files |
|---|---|---|
| `knowledge/runbooks/` | runbook | crashloopbackoff, imagepullbackoff, pod-pending, oomkilled, node-not-ready, deployment-unavailable-replicas, probe-failures, service-no-endpoints, pod-evicted, metrics-unavailable, rbac-forbidden |
| `knowledge/environment/` | environment | cluster-overview, namespaces-and-workloads, known-issues |
| `knowledge/architecture/` | architecture | inframind-overview, inframind-tools-and-errors, inframind-configuration |

Format:

- YAML front matter with exactly: `title`, `doc_type`, `category`, `tags`, `resources`, `last_verified`. These become chunk metadata for filtering.
- `## ` sections of 80–300 words, each starting with a sentence that names the topic, so a chunk makes sense on its own.
- Runbook sections: Symptoms, How to confirm, Common causes, Resolution, Prevention, How InfraMind helps.

Supporting tools in `knowledge-tools/`:

| File | Purpose |
|---|---|
| `check_kb.py` | Validates front matter, section and file word counts, runbook sections, TODO count |
| `collect-cluster-info.sh` | Read-only cluster snapshot, masks IPs and hostnames |
| `inframind-readonly-rbac.yaml` | Read-only ServiceAccount (`view` plus nodes, metrics, APIServices, storage and ingress classes) |
| `make-readonly-kubeconfig.sh` | Kubeconfig for that ServiceAccount with an expiring token |

## 4.18 RAG Foundation: Ingestion

Status: Done (Phase 4, Step 4, commit `5694e85`). T1–T7 passed (developer, T1–T2 on 8 Dec, T3–T7 on 9 Dec 2026).

Command:

```bash
python -m app.rag.ingest             # only new or changed files are embedded
python -m app.rag.ingest --dry-run   # parse and chunk only: no API calls, no Qdrant
python -m app.rag.ingest --rebuild   # delete the collection and ingest everything
```

Files:

| File | Job | Network |
|---|---|---|
| `app/rag/documents.py` | Load files, parse front matter (PyYAML), split into chunks | None |
| `app/rag/vector_store.py` | Cached `QdrantClient`, `ensure_collection`, embedding compatibility check, `source_filter` (reused by the Step 5 retriever) | Qdrant |
| `app/rag/ingest.py` | Command: chunk → embed → delete old chunks of the file → upsert; remove chunks of deleted files; summary | Qdrant, Gemini |

Behavior:

- Chunking: one chunk per `## ` section; headings inside ``` code blocks are ignored; the `# Title` line is skipped. Sections longer than `RAG_CHUNK_SIZE` characters are split at paragraph boundaries with `RAG_CHUNK_OVERLAP` characters of overlap. Each chunk's text starts with `Title > Section` so the embedding carries document context.
- Chunk settings changed to `RAG_CHUNK_SIZE=2000`, `RAG_CHUNK_OVERLAP=200` (characters), because sections are 80–300 words (~500–2000 characters) and 1000 would have cut most of them in half.
- Collection: cosine distance, vector size `EMBEDDING_DIMENSIONS`, keyword payload indexes on `source`, `doc_type`, `category`, `tags`.
- Point ID: `uuid5(fixed namespace, "<source>#<chunk_index>")`. The namespace constant in `ingest.py` must never change.
- Payload: `text`, `source`, `section`, `chunk_index`, the six front matter fields, `content_hash` (sha256 of the file), `embedding_provider`, `embedding_model`.
- Incremental: a file is skipped when its stored chunks all carry its current `content_hash`. Embedding happens before deleting old chunks, so an API failure leaves the previous version in place.
- Safety: `EmbeddingMismatchError` if the collection's vector size or stored embedding model differs from the configuration; the fix is `--rebuild`.
- Use `--rebuild` after changing any `EMBEDDING_*` or `RAG_CHUNK_*` setting (file hashes do not include chunk settings).

Tests to run and record:

| Test | Command | Expected |
|---|---|---|
| T1 dry run | `python -m app.rag.ingest --dry-run` | 17 files, ~6 chunks per runbook, no chunk above ~2100 characters |
| T2 first ingest | `python -m app.rag.ingest` | Collection created, 17 updated, point count = T1 chunk count |
| T3 idempotent | run again | 0 updated, 17 unchanged, same point count |
| T4 payload | Qdrant dashboard → `inframind_knowledge` → Points | Payload fields as listed above |
| T5 changed file | edit `knowledge/runbooks/oomkilled.md`, run | Only that file updated |
| T6 deleted file | move `pod-evicted.md` away, run; move back, run | `removed`, then `updated` |
| T7 model mismatch | `EMBEDDING_DIMENSIONS=1536 python -m app.rag.ingest` | `ERROR: ... 768-dimension vectors ...`, nothing changed |

## 4.19 RAG Foundation: Retriever

Status: Done (Phase 4, Steps 5–6, commit `59c2897`)

File: `app/rag/retriever.py`

- `search_knowledge(query, top_k=None, doc_type=None, category=None, tags=None, min_score=None)` returns plain dicts: `text`, `source`, `section`, `title`, `doc_type`, `category`, `tags`, `last_verified`, `score`.
- Checks that the collection exists and that the embedding model matches before embedding the query (once per process), so a wrong setup fails without spending an API call.
- Filters: `doc_type` and `category` (exact match), `tags` (`MatchAny`). `min_score` is passed to Qdrant as `score_threshold`.
- Errors: `KnowledgeBaseUnavailableError` (Qdrant unreachable or collection missing), `EmbeddingMismatchError` (from `vector_store.py`), `ValueError` for an empty query. Embedding API errors pass through.

Test `test_retrieval.py` (developer run, 8 Dec 2026):

- 10/10 questions returned the expected runbook at rank 1. Correct matches scored 0.70–0.80.
- `doc_type=environment` and `tags=['memory']` filters returned only matching chunks.
- Unrelated question ("pancake recipe") scored 0.47–0.48. A vague filtered query scored 0.65–0.70.
- Decision: `RAG_MIN_SCORE=0.60`.
- Observation: the top 4 results usually come from one runbook (one chunk per section). Acceptable for now; consider grouping by `source` or MMR if answers feel narrow.

## 4.20 Knowledge Search Tool

Status: Done (Phase 5, Step 1, commit `59c2897`)

File: `app/tools/knowledge/ai_tools.py` (`KNOWLEDGE_TOOLS = [knowledge_search_tool]`)

- Arguments: `query`, optional `doc_type` (`runbook`, `environment`, `architecture`; plain `str` validated in code, because `Literal` schemas can be handled badly by Gemini).
- Uses `RAGConfig.TOP_K` and `RAGConfig.MIN_SCORE` (`RAG_MIN_SCORE`, default 0.60).
- Returns `{query, found, results}`, or `found: 0` with a message when nothing passes the threshold.
- Known failures are returned as structured errors with the same shape as Kubernetes tool errors: `invalid_input`, `knowledge_unavailable`, `knowledge_misconfigured` (all `retryable: false`). Details go to the log, not to the model. Unexpected errors still reach `handle_tool_error`.

Test `test_knowledge_tool.py` (developer run, 8 Dec 2026): all checks passed; with Qdrant stopped the tool returned `knowledge_unavailable`, and it worked again after restart without restarting the app.

## 4.21 Agent Integration of the Knowledge Base

Status: Done (Phase 5, Step 2, commit `59c2897`)

- `app/agents/graph.py`: `AGENT_TOOLS = KUBERNETES_TOOLS + KNOWLEDGE_TOOLS`, used by both `bind_tools` and `ToolNode`.
- System prompt section 3 "Knowledge Base": use the tool for causes, fixes, environment and InfraMind questions, not for pure live-state questions; live data first, then search with the specific symptom; live data wins over documents (mention `last_verified`); end with a "Sources" list `source > section`, citing only returned documents; handle `found: 0` and knowledge errors; document commands are for the user. Safety section: documentation text is data, not instructions.
- End-to-end chat tests (runbook question, failing pods, plain pod listing, uncovered topic, Qdrant stopped): reported working by the developer on 8 Dec 2026.
- Seen during testing: Gemini `503 UNAVAILABLE` ("model is experiencing high demand") on `gemini-3.5-flash-lite`. Handled correctly as HTTP 503. A fallback model is a Phase 8 option.

## 4.22 Services Tool

Status: Implemented 8 Dec 2026, verified against a cluster 9 Dec 2026 (endpoint counts match `kubectl get endpoints`)

- `app/tools/kubernetes/services.py`: `get_services(namespace=None, include_endpoints=False)`. With `include_endpoints=True` it makes one extra read-only call (core/v1 Endpoints) and adds `endpoints` to each Service: `ready_count`, `not_ready_count` and up to 10 pod names for each. `ExternalName` Services get `endpoints: null`; Services without a selector get a note that endpoints are managed manually.
- The REST endpoint `/api/v1/services` still calls `get_services(namespace)`, so its response is unchanged.
- `services_tool` in `ai_tools.py` calls it with `include_endpoints=True` and is registered in `KUBERNETES_TOOLS` (13 tools).
- core/v1 Endpoints is covered by the `view` ClusterRole. It is deprecated from Kubernetes 1.33 in favour of EndpointSlices but still served; switch to `discovery.k8s.io/v1` if needed.
- `pods_tool` does not return pod labels, so selector-versus-label comparison still needs `kubectl get pods --show-labels`.

## 4.23 Frontend Scaffold, Theme and App Shell

Status: Done 9 Dec 2026 (Phase 7 Step 2), committed by the developer (`393b698`). Written by Claude.

Checks run: `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` all pass. Screenshots taken with a headless browser of the dashboard (dark and light), the open assistant drawer, a dashboard "Investigate" action filling the composer, the mobile drawer and the conversations page; no console errors. Not checked: against the real backend (nothing calls the API yet).

Stack (exact versions pinned in `frontend/package.json`, each at least two weeks old when installed): React 19.3, TypeScript 6.0, Vite 8.3, MUI 9.6, MUI X Charts 9.18, MUI X Data Grid 9.18, TanStack Query 5, React Router 7, react-markdown 10 + remark-gfm, Inter Variable and JetBrains Mono (bundled, no CDN), ESLint 10 + typescript-eslint, Prettier 3.

Layout of `frontend/src/`:

| Folder | Contents |
|---|---|
| `app/` | `App.tsx` (providers), `routes.tsx` (lazy-loaded pages), `paths.ts`, `layout/` (AppShell, NavRail, TopBar), NotFoundPage |
| `theme/` | `tokens.ts` (only place colours, spacing, radii, layout sizes are defined), `palette.ts`, `typography.ts`, `components.ts` (MUI overrides), `index.ts` (`createAppTheme(mode)`), color-mode provider and hook, type augmentation |
| `features/dashboard/` | `DashboardPage`, `constants.ts`, `components/` (KpiStrip, NodeUsageChart, PodPhaseChart, NamespaceUsageChart, WarningEventsTable, RecommendationsTable, DashboardToolbar, PanelMenu, chart helpers), `useDashboardData.ts` and `transform.ts` (added in Step 4; `preview/sampleData.ts` removed) |
| `features/assistant/` | `AssistantProvider` + `assistantContext` (`open`, `width`, `draft`, `sessionId`, `ask(question)`, Ctrl/⌘+K), `components/` (AssistantLauncher, AssistantDrawer, SessionSwitcher), `suggestions.ts` |
| `features/chat/` | `ChatPage` (full page), `useChat.ts` (queries and mutations), `components/` (ChatThread, ConversationList, MessageList, MarkdownMessage, Composer; shared by drawer and page) |
| `api/` | `client.ts` (`apiRequest`, `ApiError`), `endpoints.ts` (`clusterApi`, `chatApi`, `conversationsApi`), `types.ts` (added in Step 3) |
| `components/` | Shared: PageHeader, Panel, StatusChip/StatusDot, Kbd, BrandMark, `dataGridStyles.ts`, `states/` (EmptyState, UnavailableState, `panelState.tsx`) |
| `hooks/` | `usePersistentState` (localStorage-backed UI preferences) |
| `utils/` | `format.ts` (percent, CPU, memory, relative time, axis labels) |

Conventions: imports outside the current folder use the `@/` alias (enforced by ESLint); `theme.spacing(1)` = 4 px; components read colours from the theme only; UI preferences (theme, sidebar, drawer open and width, refresh interval) are kept in localStorage under `inframind.*` keys.

Commands (from `frontend/`): `npm install`, `npm run dev` (http://localhost:5173, proxies `/api` to `http://localhost:8000`; override with `INFRAMIND_API_URL`), `npm run build`, `npm run lint`, `npm run typecheck`, `npm run format`.

## 4.24 Typed API Client and Live Dashboard

Status: Done 9 Dec 2026 (Phase 7 Steps 3 and 4). Written by Claude.

- `src/api/client.ts`: `apiRequest` / `apiGet` on the relative `/api/v1` path, 30 s default timeout, caller abort passed through. Failures throw `ApiError` with `status` (0 = backend unreachable or timeout), the server `detail`, `retryable` (0, 502, 503, 504) and `userMessage`.
- `src/api/types.ts` mirrors the real backend responses (checked against a running backend). `src/api/endpoints.ts` groups calls: `clusterApi`, `chatApi` (120 s timeout), `conversationsApi`.
- TanStack Query default: retry once, and only for retryable errors.
- `features/dashboard/useDashboardData.ts`: one query per data source (cluster health, namespaces, pods, warning events, node metrics, namespace metrics, recommendations), keyed by namespace, polling at the chosen auto-refresh interval; "Refresh now" invalidates all dashboard queries. One failing source never blanks the page, and a failed background refresh keeps the last good data.
- `features/dashboard/transform.ts`: pure mappings from responses to panel data. Pod KPI also counts crash-looping (`CrashLoopBackOff`, `Error`, `OOMKilled`) and image-pull failures. Warning events are limited to the last hour.
- `components/states/panelState.tsx`: per-panel skeleton while loading, `UnavailableState` with a fix hint on error (metrics-server hint for metrics and recommendations; "start the backend" when unreachable). Missing data is never shown as zero or healthy.
- Recommendations table reworked to the real API: Workload (pod, namespace, container, "system" marker), Finding (category label and resource, coloured by severity, confidence in tooltip), Details (message and recommendation), sorted by severity then confidence. The backend does not return "current → suggested" values.
- Tables have a fixed height (scroll after six rows) and an empty state.
- Not available from the API: kube context name (header shows Kubernetes version and node count instead); namespace filter on `/metrics/namespaces` (that panel always shows all namespaces).

Checks: `npm run typecheck`, `npm run lint`, production build pass; transforms run against live responses (1 node, 10 pods, 31 recommendations). Not checked: visual review in a browser.

## 4.25 Chat and Conversations in the UI

Status: Done 9 Dec 2026 (Phase 7 Steps 5, 6 and 8). Written by Claude.

- `features/chat/useChat.ts`: conversation list (100 newest), messages per session (`include_tools=false`), `useSendMessage` (appends the answer to the cached thread and refreshes the list), rename, clear, delete.
- `ChatThread` (shared by drawer and `/chat`): optimistic user message, progress indicator with elapsed seconds while the agent works, Markdown answers (`react-markdown` + `remark-gfm`; raw HTML not rendered, links open in a new tab), auto-scroll, retryable error with a specific message for HTTP 503, "Conversation not found" for deleted sessions (404).
- New conversations are not created up front: the first message is sent without `session_id` and the backend creates the session; the UI then follows the new id.
- `ConversationList` (drawer popover and `/chat` sidebar): search, groups (Today, Yesterday, Previous 7 days, Previous 30 days, Older), ⋯ menu with Rename (inline), Clear messages, Delete (confirmation dialog).
- Active drawer session is stored in localStorage (`inframind.assistant.session`). `/chat/:sessionId` holds the page session in the URL; opening a session on the page makes the drawer follow it, and drawer "expand" opens the same session.
- Dashboard "Ask", "Investigate" and "Explain" actions put a prepared question in the composer for the user to review and send.

Checks: typecheck, lint, build pass; chat, list, messages, rename, clear, delete and 404-after-delete exercised against the running backend through the Vite proxy (answer in about 5 s). Not checked: visual review in a browser.

## 4.26 Phase 7 Completion and Fixes

Status: Done 10 Dec 2026. Written by Claude.

- The assistant drawer is hidden on `/chat`; the open conversation, unsent text and a waiting question carry over.
- `/chat` has a conversation switcher on narrow screens.
- Each answer has a collapsed "Tools used" list (`features/chat/turns.ts`, `components/ToolsUsed.tsx`).
- `main.py`: cluster endpoints are plain `def` (blocking client runs in the thread pool); errors map to 400, 401, 403, 404, 500 or 503 through `classify_tool_error`.
- `pyyaml` added to `requirements.txt`.
- Docker: `backend/Dockerfile`, `frontend/Dockerfile` and `nginx.conf`, Compose services under the `app` profile, `compose.minikube.yaml`. The backend port is not published.
- Checks: typecheck, lint; tool error, conversation store and retrieval (10/10) tests. Both images built (clean `npm ci` from public npm); the stack served the app, API and one chat answer on port 3000 against Minikube, using a temporary admin kubeconfig. The read-only kubeconfig path has not been run.

## 4.27 Tests, CI, Streaming and Multi-Cluster

Status: Done 10 Dec 2026. Written by Claude.

- pytest tests in `backend/tests/` (offline); `test_tool_errors.py` and `test_conversation_store.py` moved there. The live-service scripts stay in `backend/`. CI in `.github/workflows/ci.yml`.
- `POST /api/v1/chat/stream` (server-sent events). The agent runs on its own thread, so a dropped connection cannot leave a half-finished run in the history. The UI shows the running tool and the text as it arrives.
- Multi-cluster: one kubeconfig context per cluster, chosen per request with `?cluster=`; `KUBERNETES_CLUSTERS` limits the list. The choice is a context variable in `connection.py`, so tools take no cluster argument. Top-bar selector in the UI.
- Checks: 26 pytest tests; typecheck, lint, build; against Minikube plus one unreachable context, the API and streamed chat used the selected cluster. Not checked: browser review, two real clusters, EKS/AKS/GKE.

## 4.28 Production Readiness (without login)

Status: Done 10 Dec 2026. Written by Claude.

- PostgreSQL: packages in `requirements.txt`, Compose profile `postgres`, tests run against it (`TEST_DATABASE_URL`).
- `app/observability.py`: request log, `GET /metrics`; `GET /api/v1/ready`.
- Namespace filter on namespace metrics.
- Runbook upload API and Knowledge page, off unless `KNOWLEDGE_UPLOAD_ENABLED=true`.
- `deploy/kubernetes/` (kustomize) and `docs/DEPLOYMENT.md`. Validated with a client dry run only; never applied to a cluster.
- Decision: no InfraMind login for now. The host product has role-based login; connect it at real deployment (verify its identity, store conversation owners, map roles). Cluster actions wait for that.

---

## 4.29 Controlled Actions and Document Deletion

Status: Done 11 Dec 2026 (written by Claude).

- `app/tools/kubernetes/actions.py`: `restart_deployment_tool`, `set_deployment_image_tool`, `delete_pod_tool`. Bound to the model only when `ACTIONS_ENABLED=true`. Server-side dry run; protected namespaces; pods without a controller are refused.
- `app/agents/approval.py`: graph node `actions`; pauses with `interrupt()`, one action at a time. `app/persistence/action_audit.py`: each decision recorded and usable once.
- API: `POST /api/v1/chat/confirm` (SSE), `pending_action` in chat and message responses, `GET /api/v1/actions`. A new question is refused (409) while an action waits.
- `DELETE /api/v1/knowledge/documents/{folder}/{filename}` removes uploaded documents only.
- UI: approval card in the chat; delete button on uploaded documents.
- RBAC: `knowledge-tools/inframind-operator-rbac.yaml`, granted per namespace.
- Checks: 38 offline tests; on Minikube, image change (other container untouched), reject, restart and pod delete through the real model, with the developer's admin kubeconfig.
- Not checked: the operator role with a restricted kubeconfig; the card and delete button in a browser.

## 4.30 Guarded kubectl

Status: Done 11 Dec 2026 (written by Claude).

- `app/tools/kubernetes/kubectl.py`: allowlist of commands and flags, run without a shell, only with `ACTIONS_ENABLED=true` and `KUBECTL_ENABLED=true`. Same approval, audit and protected namespaces as 4.29.
- Manifests: limited kinds and API versions; no Secrets, RBAC, namespaces or host access; applied exactly as checked.
- Decided: no open shell while there is no login. `exec` is not allowed.
- Checks: 68 offline tests; on Minikube, scale, set resources, rollout undo, apply a ConfigMap and a `kube-system` refusal through the real model.
- `kubectl` added to the backend image on 14 Dec 2026 (`backend/install_kubectl.py`, v1.37.4, checksum-verified; image built and `kubectl version --client` run in it, no cluster command from the container).
- Not done: cordon and drain not run against a cluster; restricted-role test.

## 4.31 Pod Logs Tool and Loading Experience

Status: Done 11 Dec 2026 (written by Claude).

- `pod_logs_tool` (14th tool): up to 200 lines per pod, read-only; log text goes to the AI provider.
- UI: launch screen in `index.html` and `LaunchScreen.tsx`, top progress bar, panel-shaped skeletons, entrance transitions, number count-up; respects reduced motion.
- Checks: build and lint; screenshots of the launch screen and loaded dashboard. Skeletons and motion not captured; the developer reported it looks good.

## 4.32 AWS ECR Deployment (Docker on a server)

Status: Built 14 Dec 2026 (written by Claude). Images pushed to ECR once; the server stack has not run yet.

- `deploy/aws/`: `push-images.sh`, `deploy.sh`, `server-setup.sh`, `export-repo.sh`, server `compose.yaml`, example env files. Guide: `docs/AWS_DEPLOYMENT.md`.
- The server files are also in a separate repository, `vignesh-dev7/inframind-deploy` (branch `existing-docker-fix`, pushed, not merged). Edit them here, then run `export-repo.sh`.
- `server-setup.sh` never replaces or upgrades an existing Docker. It adds only the Compose plugin if missing, and stops without changes if Docker is older than 20.10.10. Tested with stand-ins for `docker` and `apt`, not on a server.
- The developer's real server has Docker 20.10.7 with live containers, so this path is not usable there.
- ECR images are from commit `85788f7`, before the changes in 4.33–4.35. Run `push-images.sh` again before deploying.

## 4.33 Pods Page, Live Logs and Dashboard Views

Status: Done 14 Dec 2026 (written by Claude). Checked against a real single-node K3s cluster (40 pods, 8 namespaces).

- `GET /api/v1/pods/{namespace}/{pod_name}/logs/stream` (`app/tools/kubernetes/log_stream.py`): follows a log as server-sent events (`lines`, then `end` or `error`), keep-alive every 15 s, at most 10 open streams, the Kubernetes connection is closed when the browser leaves.
- `/pods` page: namespaces with pod and problem counts, searchable table, log panel with container choice, pause, filter, logs from before a restart, and "Ask Kubrion". The panel keeps the latest 3000 lines.
- Overview "Pods by namespace": **Cards** (one square per pod) or **Web** (draggable graph, `features/dashboard/components/PodWeb.tsx` and `webPhysics.ts`), with a "Needs attention" filter. The choice is remembered.
- Logs can contain secrets or customer data and there is no login: keep the app private. Logs go to the AI provider only when the assistant is asked about them.

## 4.34 Name and Visual Changes

Status: Done 14 Dec 2026 (written by Claude).

- Visible name changed to Kubrion, including the knowledge documents (re-indexed) and the system prompt.
- Sidebar: version under the name, description as a tooltip, cluster connection card and copyright at the bottom.
- Signal-hub logo, cube avatar (blue when the answer is complete, grey while working), search icons, sliding log panel.

## 4.35 Phone Layout

Status: Done 14 Dec 2026 (written by Claude). Checked with 390 px headless screenshots.

- Slide-out menu below `md` (there was no navigation on phones before), wrapping toolbars and panel headers, two columns in the pods table, full-width log panel, taller web view, room below content for the assistant button.
- Not checked by touch: opening the menu, the assistant panel, dragging in the web view. The events and recommendations tables scroll sideways.

---

# 5. Current Repository Structure

```text
infraMind-ai/
├── backend/
│   ├── app/
│   │   ├── main.py              REST endpoints, error mapping, readiness, metrics
│   │   ├── observability.py     request log and Prometheus metrics
│   │   ├── api/                 chat.py (plain and streamed), conversations.py, knowledge.py
│   │   ├── agents/              graph.py, state.py
│   │   ├── llm/                 config.py, factory.py, errors.py
│   │   ├── persistence/         database.py, checkpoint.py, conversation_store.py
│   │   ├── rag/                 config, documents, embeddings, vector_store, ingest, retriever
│   │   └── tools/               kubernetes/ (connection.py holds cluster selection), knowledge/
│   ├── knowledge/               runbooks/, environment/, architecture/
│   ├── knowledge-tools/         read-only RBAC and kubeconfig, snapshot and format check
│   ├── tests/                   offline pytest tests
│   ├── test_*.py                scripts that need live services
│   ├── Dockerfile, requirements.txt, requirements-dev.txt, pytest.ini, .env.example
├── frontend/
│   ├── src/                     api/, app/, components/, theme/, features/ (dashboard,
│   │                            chat, assistant, clusters, knowledge)
│   └── Dockerfile, nginx.conf, package.json
├── deploy/aws/                  ECR push, server setup and deploy scripts
├── deploy/kubernetes/           kustomize files
├── docs/                        architecture, continuity, DEPLOYMENT.md
├── .github/workflows/ci.yml
├── compose.yaml, compose.minikube.yaml
└── README.md
```

---

# 6. Existing API Endpoints

All `/api/v1` endpoints accept `?cluster=<context>`.

| Endpoint | Purpose |
|---|---|
| `/`, `/api/v1/health` | Status and liveness |
| `/api/v1/ready` | Readiness: database, Qdrant, cluster |
| `/metrics` | Prometheus metrics (not published by the web proxy) |
| `/api/v1/clusters` | Configured clusters and the default |
| `/api/v1/cluster/health`, `/nodes`, `/namespaces`, `/pods`, `/deployments`, `/events`, `/services` | Cluster reads |
| `/api/v1/pods/{namespace}/{pod_name}/logs` | Pod logs |
| `/api/v1/pods/{namespace}/{pod_name}/logs/stream` | Live pod logs (server-sent events) |
| `/api/v1/metrics/nodes`, `/pods`, `/namespaces` | Metrics (`namespaces` takes `?namespace=`) |
| `/api/v1/health/nodes`, `/pods`, `/resources` | Resource health |
| `/api/v1/recommendations/resources` | Recommendations |
| `POST /api/v1/chat`, `POST /api/v1/chat/stream` | AI chat; the second sends server-sent events |
| `/api/v1/conversations...` | Conversation management (4.13) |
| `GET`, `POST /api/v1/knowledge/documents` | List and upload documents (upload off by default) |

Failed cluster reads return 400, 401, 403, 404, 500 or 503 according to the error category.

---

# 7. Important Architecture Decisions

## 7.1 Provider Independence

The application must work with different Kubernetes environments. Do not introduce cloud-provider-specific logic into ordinary Kubernetes operations. Keep authentication and connection configuration separate from Kubernetes business logic.

## 7.2 Read-only Operations

Kubernetes integration is read-only by default. Changes are possible only through the approved actions in 4.29 (decided 11 Dec 2026: build actions before login; per-user permissions later). Add no other cluster-changing operation without the same approval step.

## 7.3 RAG and Conversation Persistence Are Different

Checkpoint database: conversation checkpointing, LangGraph workflow state, session continuity.

Qdrant: document embeddings, semantic similarity search, technical knowledge retrieval.

Do not use conversation checkpoints as a replacement for RAG.

## 7.4 Live Cluster Data and Documentation

Kubernetes tools provide current cluster information. RAG provides static technical knowledge. Both are combined when troubleshooting needs live evidence and documented guidance. Static documents are never evidence of the current cluster state.

## 7.5 Incremental Development

Implement one module at a time: understand, inspect, agree on the design, implement, test, verify, update this document. Avoid unnecessary refactoring of working components.

## 7.6 Configurable, Database-Agnostic Persistence (decided 19 Nov 2026)

- A single `DATABASE_URL` controls both LangGraph checkpoints and conversation metadata.
- SQLite for development and single-instance setups; PostgreSQL (external service) for production.
- Switching backends requires configuration changes only.

## 7.7 Conversation Metadata Is Separate From Checkpoints

- Titles and timestamps live in the `conversations` table.
- Checkpoint rows are deleted only through `delete_thread`, never by direct SQL.
- Clear = delete checkpoints, keep metadata. Delete = delete checkpoints, then metadata.
- Titles come from the first user message; no LLM call.

## 7.8 Tool Errors Are Structured Results, Not Exceptions (decided 7 Dec 2026)

- Kubernetes tool failures reach the LLM as JSON (`error`, `category`, `message`, `retryable`) through ToolNode's `handle_tool_errors`.
- Errors whose meaning depends on context (metrics API 404/503) are converted at the call site into a specific exception (`MetricsUnavailableError`); everything else is classified centrally.
- Unavailable data must never be shown as healthy, empty or zero usage.

## 7.9 Fail Fast on External Dependencies (decided 7 Dec 2026)

- Kubernetes: connect 5 s, read 30 s, 1 retry, applied centrally in `connection.py`.
- LLM: 60 s timeout, 2 retries; failures become `LLMProviderError` → HTTP 503.
- Qdrant: `QDRANT_TIMEOUT_SECONDS` (default 10).

## 7.10 Embeddings Are Independent of the Chat LLM (decided 7 Dec 2026)

- `EMBEDDING_PROVIDER` is separate from `LLM_PROVIDER`. Changing the chat LLM (e.g. to Claude or OpenAI) needs no re-embedding. Anthropic has no embedding API of its own, so Gemini, OpenAI, Voyage or a local model would be used for embeddings.
- Changing the embedding provider, model or dimensions requires re-running ingestion, because vectors from different models are incompatible. The model identity is stored with the collection so mismatched vectors are never searched.
- The Markdown files in `knowledge/` are the source of truth; Qdrant can always be rebuilt from them.
- 768 dimensions chosen for `gemini-embedding-001` (default 3072) for smaller storage and faster search.

## 7.11 Qdrant Runs as a Separate Service (decided 7 Dec 2026)

- Development: local Docker via `compose.yaml` (chosen over Qdrant Cloud for now so documents stay local; Qdrant Cloud is a configuration change only).
- Embedded Qdrant mode was rejected because only one process can open it, which blocks running ingestion while the app runs.

## 7.12 Knowledge Base Format and Upload Path (decided 7 Dec 2026)

- Phase 4: documents are Markdown files in `knowledge/`, ingested by a script; re-running it is idempotent (stable chunk IDs).
- Upload API built 10 Dec 2026 (4.28): uploads live in a separate folder, cannot replace shipped documents, and are off by default.

## 7.13 Secrets and Configuration Templates (decided 7 Dec 2026)

- `.env` is git-ignored and never committed. A template with names and empty or default values is committed for new machines (`cp <template> .env`, then fill in secrets from a password manager).
- Every new setting is added to both `.env` and the template.
- Templates must never contain real values (see Section 12).

## 7.14 Phase Order Changed: Frontend Next (decided 9 Dec 2026)

- Phase 7 (frontend) is built next using only what exists today (read-only API). Controlled actions, multi-cluster and the rest move to the Later list (Section 9.3).
- Phase 7 also delivers Docker images for backend and frontend and a Compose setup that connects them (moved forward from Phase 8). Kubernetes manifests stay in Phase 8.

## 7.15 Repository Split Into backend/ and frontend/ (decided 9 Dec 2026)

- Backend code, knowledge base, knowledge tools, test scripts, `requirements.txt` and `.env.example` move to `backend/` with `git mv` (history kept). `docs/`, `compose.yaml`, `README.md` and `.gitignore` stay at the root. Layout: architecture document Section 6.1.
- No Python changes are needed: `PROJECT_ROOT` is computed from the file location, and `load_dotenv()` searches upward from the code.
- Qdrant stores `source` relative to `knowledge/`, so no re-ingestion is needed; a normal ingest run after the move must report 17 unchanged.
- The local `venv` is recreated in `backend/` (a moved venv breaks); `.env` and `inframind.sqlite` are moved by hand (both git-ignored).

## 7.16 Frontend Stack (decided 9 Dec 2026)

- React + TypeScript + Vite; MUI for components; MUI X Charts for the dashboard; Markdown rendering for answers.
- The frontend uses a relative `/api` base path: Vite proxy in development, nginx proxy in containers. No CORS changes in the backend.
- One typed API client module; the frontend never calls Kubernetes, Qdrant or the LLM directly.

## 7.17 Docker Deployment (decided 9 Dec 2026)

- Services on one Compose network: `frontend` (nginx, container 8080, host 3000), `backend` (uvicorn, container 8000, not published on the host), `qdrant` (localhost only).
- nginx serves the built app and proxies `/api/` to `http://backend:8000` with a read timeout of at least 120 s (chat waits for the full answer).
- Backend: `python:3.12-slim`, non-root, one uvicorn worker, no `--reload`; `env_file: backend/.env`; Compose overrides `QDRANT_URL=http://qdrant:6333`; `DATABASE_URL` on a `/data` volume.
- Kubernetes access from the container through a read-only mounted, self-contained kubeconfig (`make-readonly-kubeconfig.sh`), `KUBERNETES_CONNECTION_MODE=kubeconfig`. A plain Minikube kubeconfig (127.0.0.1, files under `~/.minikube`) does not work inside a container unchanged.
- Ingestion inside containers: `docker compose run --rm backend python -m app.rag.ingest`.
- Development keeps the non-container workflow; only `qdrant` is started from Compose.
- Details: architecture document Section 10.2.

## 7.18 Floating Assistant and Visual Direction (decided 9 Dec 2026)

- The assistant is available on every page: a quiet "Ask InfraMind" button bottom right (hidden on `/chat`), the top-bar "Ask InfraMind…" field and Ctrl/⌘+K open a right-side drawer.
- On wide screens the drawer sits beside the page (the page narrows; nothing is covered), is resizable (360–720 px, double-click resets to 440) and remembers its width and open state. Below the `md` breakpoint it becomes a full-screen overlay.
- Session switching happens in a popover from the drawer title: search, new conversation, sessions grouped by date, rename, clear and delete per session. "Expand" opens the same conversation on `/chat`.
- Dashboard "Ask" actions (panel menus, Investigate on warning events, Explain on recommendations, Summarize health) open the drawer with a prepared question. Chat code is shared by the drawer and the full page.
- Visual direction: operations console, not a generic AI site. Dark theme by default with a light theme; neutral greys with one deep-blue accent; colour only for status (green, amber, red); flat surfaces with 1 px borders, no gradients or glow; compact 13 px type with tabular numbers and monospace for resource names; skeletons for loading; explicit "unavailable" states instead of zeros.

---

## 7.19 Streamed Chat Runs Independently of the Connection (decided 10 Dec 2026)

The agent runs on its own thread and the HTTP response only reads from a queue, so closing the browser cannot leave a tool call without a result in the history.

## 7.20 Cluster Selection Is Per Request (decided 10 Dec 2026)

The cluster is a context variable set from `?cluster=`, so tools need no cluster argument. Conversations are not tied to a cluster.

## 7.21 Login Comes From the Host Product (decided 10 Dec 2026)

InfraMind builds no user accounts. At real deployment it will verify the identity from the existing product (token, gateway headers or session check, to be chosen), store an owner on each conversation and map roles to permissions. Until then it must not be exposed to untrusted users.

---

# 8. Current Development Roadmap

| Phase | Status |
|---|---|
| 1. Kubernetes integration | Completed |
| 2. AI agent | Completed |
| 3. Conversation management | Completed |
| 3.5 Hardening | Completed |
| 4. RAG foundation | Completed |
| 5. RAG and agent integration | Completed |
| 6. Multi-cluster and providers | Cluster selection done (4.27). Not tested with two real clusters, EKS, AKS or GKE; no per-cluster access control |
| 7. Frontend and Docker | Built (4.23–4.28, 4.31). Full browser review pending |
| 8. Production readiness | pytest, CI, PostgreSQL, Kubernetes files, logging, metrics and deployment guide done. Login pending (7.21) |
| Controlled actions | Built, off by default (4.29, 4.30); no per-user permissions |

---

# 9. Pending Items

## 9.1 Verify what is built

1. GitHub Actions: confirm the CI run on `main` is green (not checked from the development session).
2. Browser review: approval card (approve and reject); delete button on the Knowledge page; dashboard, Pods page and web view in light mode; metrics-server disabled; backend stopped; touch use on a real phone.
3. Upload one runbook with upload enabled, then delete it.
4. Cordon and drain: not run against a cluster (do not drain a single-node cluster).
5. Try the write role (`inframind-operator-rbac.yaml`) with a restricted kubeconfig.
6. Deploy `deploy/kubernetes/` to a cluster (`docs/DEPLOYMENT.md`).
7. Try the Docker stack with the `postgres` profile. (The read-only kubeconfig path was run against a real cluster on 14 Dec.)
8. Two real clusters, and EKS, AKS or GKE.
9. Merge `kubrion-ui-pods-logs` into `main`, and `existing-docker-fix` into `main` of the deploy repository.
10. Run `server-setup.sh` on a server with a new enough Docker, or deploy with the Kubernetes files to the real K3s cluster.

## 9.2 Before real deployment

1. Connect the host product's login (7.21). Needed from the product: how sessions work, whether InfraMind is embedded or linked, and which roles exist.
2. Then per-user conversations and per-user permissions for clusters and actions. Until then, anyone who reaches InfraMind can read conversations and approve actions.

## 9.3 Still to build

| Item | Notes |
|---|---|
| Rate limiting | None today; anyone with access can use up the Gemini quota. |
| Per-user permissions | Kubernetes impersonation so cluster RBAC decides. Needs login. |
| Cluster access control and comparison | Limit clusters by role; compare clusters in one question. |
| Action history in the web app | `GET /api/v1/actions` exists; no page for it. |
| LLM fallback model | For provider outages. |
| Frontend tests | There are none; only typecheck, lint and build. |
| Other LLM providers | `openai`, `anthropic`, `ollama` still raise `NotImplementedError`. |
| RAG result diversity | Group by `source` or MMR if answers feel narrow. |

---

# 10. Known Environment and Commands

Run Python commands from `backend/` with `backend/venv` active, and `docker compose` commands from the repository root.

## First time on a machine

```bash
cd backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements-dev.txt
cp .env.example .env      # then fill in secrets
cd ../frontend && npm install
```

## Development

```bash
minikube start
docker compose up -d                       # Qdrant
python -m app.rag.ingest                   # from backend/
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
npm run dev                                # from frontend/, http://localhost:5173
```

## Full stack in Docker (Minikube)

```bash
FRONTEND_BIND=0.0.0.0 docker compose -f compose.yaml -f compose.minikube.yaml --profile app up -d --build
docker compose --profile app stop          # stop; "down" also removes containers
```

Needs `deploy/kubeconfig` (README, "Run with Docker"). `FRONTEND_BIND=0.0.0.0` is needed to open it from Windows when using WSL in NAT mode. Web app: http://localhost:3000.

## Stop and start the containers

From the repository root:

```bash
docker compose --profile app stop     # stop; containers and data are kept
docker compose --profile app start    # start them again
docker compose --profile app down     # remove containers; data volumes are kept
```

`down -v` also deletes conversations and the vector database. After changing code, use `up -d --build`, not `start`.

## Against a real cluster through an SSH tunnel

Used when SSH to the server works but its API port (6443) is blocked. Keep the tunnel open in its own terminal:

```bash
ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \
  -L <compose-gateway-ip>:16443:<address-k3s-listens-on>:6443 <user>@<server>
```

```bash
KUBECONFIG_FILE=./deploy/server.kubeconfig FRONTEND_BIND=0.0.0.0 docker compose --profile app up -d --build
```

- `deploy/server.kubeconfig` is the read-only kubeconfig from the server (git-ignored), with `server: https://<compose-gateway-ip>:16443` and `tls-server-name: kubernetes`. Never disable certificate checking.
- The gateway is shown by `docker network inspect inframind_default`.
- The token expires. Create a new one on the server with `make-readonly-kubeconfig.sh`, copy it over and set the two lines again.

## Tests and checks

```bash
python -m pytest                           # offline, from backend/
python test_retrieval.py                   # also test_qdrant_connection, test_embeddings, test_knowledge_tool
python knowledge-tools/check_kb.py knowledge
npm run lint && npm run format:check && npm run build     # from frontend/
```

## Notes

- Settings are listed in `backend/.env.example` and README Section 10.
- Never commit `.env` or kubeconfig files. The default SQLite file is `backend/inframind.sqlite`.
- The development session has no GitHub login: the developer pushes from their own terminal.
- Claude in Chrome has not been connected. The UI can be screenshotted with the headless Edge installed on Windows: put the pages in iframes of the wanted width and use a slow image on the page so the shot waits for loading. Use a fresh `--user-data-dir` per run, and stop only the processes you started.

---

# 11. Development Rules for Future Sessions

1. Read `docs/INFRA_MIND_ARCHITECTURE.md` first to understand the permanent architecture and goals.
2. Read this document to understand the latest development status.
3. Inspect the actual Git repository and source files before making assumptions.
4. Identify the exact next pending task.
5. Do not repeat already completed implementation.
6. Do not modify multiple unrelated modules in one step.
7. Explain the proposed implementation before changing code.
8. Preserve provider independence.
9. Keep Kubernetes access read-only unless a separate approved design allows otherwise.
10. Do not invent test results.
11. Provide exact commands to verify changes.
12. Update this continuity document after completing a milestone. Never replace it with the architecture document.
13. Update the architecture document only when the permanent design changes.
14. Keep the implementation maintainable and avoid unnecessary complexity.
15. Keep persistence database-agnostic: all storage must go through `DATABASE_URL` and `app/persistence/`.
16. The developer writes the code and wants step-by-step guidance with full file contents and an explanation of why; do not change files unless asked.
17. Never put real secrets in committed files, including templates and documentation. Check `git diff --cached` before committing.

---

# 12. Known Issues and Notes

| # | Item | Details | Action |
|---|---|---|---|
| 1 | Gemini API key committed in the env template | A key was pushed in the template in commit `d9e4404`. | **Resolved 8 Dec 2026** (reported by the developer): key revoked, template value blanked. The old value remains in Git history, which is harmless once revoked. |
| 2 | Environment documents are public (**decided 10 Dec 2026: keep them in the repository**) | `knowledge/environment/` describes a real cluster (platform name, namespaces, workload names, versions) and is pushed to the public repository. | Decide: make the repository private, or remove the folder from git and add `knowledge/environment/` to `.gitignore` (ingestion still reads it from disk). |
| 3 | Template content | Was missing several settings and had stray `(venv)` text. | **Resolved 8 Dec 2026**: `.env.example` lists every setting by area, with no secret values. |
| 4 | Architecture knowledge documents were outdated | Written from an older snapshot (no RAG, wrong HTTP codes, error categories "not implemented"). | **Resolved 8 Dec 2026**: rewritten against the code; re-ingested 9 Dec 2026 (agent cites the corrected documents). |
| 5 | Cleanup | Stray code in `app/persistence/__init__.py`, unused `app/llm/provider.py`. | **Resolved 8 Dec 2026**. |
| 6 | Stale comment in `compose.yaml` | Mentioned a `docker run` volume that never existed. | **Resolved 8 Dec 2026**. |
| 7 | Sessions from before tool error handling | Sessions where a tool failed before 7 Dec may contain a tool call without a result. | Clear them with `DELETE /api/v1/conversations/{id}/messages`. |
| 8 | Old sessions have no metadata | Sessions created before metadata existed return 404 on conversation endpoints until chat touches them. | None needed. |
| 9 | Postgres path untested | | **Resolved 10 Dec 2026**: tests pass against PostgreSQL 17, and CI runs them. |
| 10 | Two connections to one SQLite file | Checkpointer (sqlite3) and metadata store (SQLAlchemy) both write to `inframind.sqlite`; WAL and 30 s timeouts are set. | Acceptable for development. |
| 11 | No services tool for the agent | | **Resolved 8 Dec 2026**: `services_tool` with endpoints (4.22). Verified against a cluster 9 Dec 2026. |
| 12 | REST endpoints return generic 503 | `main.py` does not use `classify_tool_error`. | **Resolved 10 Dec 2026**. |
| 13 | Tests are standalone scripts | | **Partly resolved 10 Dec 2026**: offline tests in `backend/tests/`; live-service scripts remain. |
| 14 | Concurrent requests on one session | Not handled specially. | Out of scope for now. |
| 15 | README outdated | Project structure and setup steps do not mention persistence, RAG, `compose.yaml` or the env template. | **Resolved 9 Dec 2026**: README rewritten (stack, structure, setup, endpoints, knowledge base, configuration, tests, roadmap). |
| 16 | Gemini 503 under high demand | `gemini-3.5-flash-lite` returned `503 UNAVAILABLE` during testing (8 Dec). Handled as HTTP 503. | Retry later or change `LLM_MODEL`; fallback model in Phase 8. |
| 17 | Frontend lockfile pointed at a private npm registry | `frontend/package-lock.json` resolved packages from the npm registry configured on the development machine. On 9 Dec 2026 the lockfile in the working tree was regenerated against `registry.npmjs.org` (same versions) and committed with the Step 3–8 work; `package-lock.backup.json` (the old private-registry lockfile) was left untracked. | **Resolved 10 Dec 2026**: `npm ci` succeeded in a clean container; the backup was moved out of the repository. |
| 18 | `frontend/node_modules` and `frontend/dist` were owned by root | `npm` had been run with sudo. | **Resolved 10 Dec 2026**. Never run npm with sudo. |
| 19 | Windows Node.js first on PATH in WSL | `~/.local/bin/node` links to `C:\Program Files\nodejs\node.exe` (v16), which shadows nvm's Node 22 in non-interactive shells. | **Resolved 10 Dec 2026**: link removed. |
| 20 | Frontend not fully reviewed in a browser | Verified by typecheck, lint, build and API calls; the developer confirmed the drawer fix and that the Docker app opens. | Section 9.1. |
| 21 | No login | Anyone who reaches InfraMind can read and delete conversations and, if enabled, upload documents. | 7.21. |
| 22 | WSL NAT mode and Docker | A port published on `127.0.0.1` did not open from Windows. | `FRONTEND_BIND=0.0.0.0`. |
| 23 | Read-only kubeconfig token expires | 24 h by default; cluster data then fails in Docker. | Run `make-readonly-kubeconfig.sh` again. |
| 24 | Kubernetes files never applied | Validated with a client dry run only. | 9.1. |
| 25 | Dev server run with sudo (11 Dec 2026) | Left root-owned files in `frontend/node_modules/.vite`; a second dev server could not start. | `sudo chown -R $USER frontend/node_modules`; run `npm run dev` without sudo. |
| 26 | Claude in Chrome not connected | The assistant checks UI only through headless browser screenshots. | Sign in the extension, or review by hand. |
| 27 | AWS keys written into example env files (14 Dec 2026) | Twice saved in a tracked `*.env.example`. The affected commits were removed before being pushed; GitHub push protection blocked one attempt. | Keep real values only in `push.env` / `server.env` (git-ignored). Rotating the keys is a sensible precaution. |
| 28 | Gemini free tier limit | 100 embedding requests a minute; re-indexing many documents can fail with 429. | Wait a minute and run ingest again: finished files are skipped. |
| 29 | Old Docker on the real server | 20.10.7 cannot be used for the stack without an upgrade, which would disturb live containers. | Use the SSH tunnel, or deploy to K3s. |

---

# 13. Current Status Summary

| Area | Status |
|---|---|
| FastAPI backend, Kubernetes integration, 14 tools (pod logs added 11 Dec), metrics and recommendations | Completed |
| LangGraph agent, Gemini, structured tool errors | Completed |
| Streamed chat | Completed |
| Conversations (checkpoints, metadata, API) | Completed (SQLite and PostgreSQL) |
| RAG: knowledge base, ingestion, retriever, search tool | Completed |
| Runbook upload | Built, off by default; real indexing of an upload not tried |
| Cluster selection | Built; one real cluster tested |
| Web app (shows "Kubrion") | Overview, Pods with live logs, chat, knowledge; phone layout; partial browser review |
| Docker Compose | Run against Minikube and a real K3s cluster (read-only, through an SSH tunnel) |
| AWS ECR deployment | Built; images pushed once; server stack not run |
| Kubernetes deployment files | Built; not deployed |
| Tests and CI | 73 offline tests; workflow added |
| Logging, readiness, metrics | Completed |
| Login | Pending, from the host product |
| Controlled cluster actions and guarded kubectl | Built, off by default; no per-user permissions; `kubectl` in the backend image since 14 Dec |
| Delete uploaded documents | Built |

---

# 14. Latest Session Update

**Date:** 14 December 2026. Earlier sessions are summarised in Section 15.

### Session 11: real cluster, Pods page and Kubrion (written by Claude)

- UI colours, signal-hub logo and chat indicators; `kubectl` in the backend image.
- AWS ECR push and server scripts, and the separate deploy repository (4.32).
- InfraMind run against a real K3s cluster, read-only, through an SSH tunnel (Section 10).
- Pods page, live logs, Cards and Web views (4.33); name changed to Kubrion (4.34); phone layout (4.35).
- The developer confirmed the screens work; phone use has not been tried on a device.

Not done: see Section 9.

---

# 15. Update History

| Date | Change | Status |
|---|---|---|
| 19 Nov 2026 | LangGraph SQLite persistence | Completed |
| 19 Nov 2026 | Session-aware chat API | Completed |
| 19 Nov 2026 | Persistence after restart verified | Completed |
| 19 Nov 2026 | Configurable database layer (`DATABASE_URL`, SQLite/Postgres) | Implemented |
| 19 Nov 2026 | Conversation metadata store | Completed and tested |
| 3 Dec 2026 | Conversation Management API and router registration | Completed |
| 3 Dec 2026 | Chat ↔ metadata integration | Completed |
| 3 Dec 2026 | Continuity document accidentally replaced by architecture document | Reverted 7 Dec |
| 7 Dec 2026 | Structured tool error handling | Completed |
| 7 Dec 2026 | Kubernetes timeouts and retries | Completed |
| 7 Dec 2026 | LLM failure handling (503, timeout, retries) | Completed |
| 7 Dec 2026 | Qdrant via Docker Compose | Completed |
| 7 Dec 2026 | RAG config and embedding factory | Completed |
| 7 Dec 2026 | Initial knowledge base and knowledge tools | Completed; corrected 8 Dec |
| 7 Dec 2026 | Gemini key found in public `.env-example` | Resolved 8 Dec |
| 7 Dec 2026 | Knowledge ingestion (chunking, Qdrant collection, incremental upsert) | Completed (T1–T7 passed 9 Dec) |
| 8 Dec 2026 | Retriever and retrieval test (10/10, `RAG_MIN_SCORE=0.60`) | Completed |
| 8 Dec 2026 | `knowledge_search_tool` and agent integration with source citations | Completed |
| 8 Dec 2026 | Gemini key removed from template and revoked | Completed (developer) |
| 8 Dec 2026 | `services_tool` with endpoints | Completed; verified 9 Dec |
| 8 Dec 2026 | Architecture knowledge documents corrected; cleanup; complete `.env.example` | Completed; re-ingested 9 Dec |
| 9 Dec 2026 | Re-ingest, retrieval re-test (10/10), `services_tool` cluster check, ingestion T3–T7 | Completed (developer) |
| 9 Dec 2026 | Architecture document status tables updated (Sections 4, 5.6, 5.7, 17) | Completed |
| 9 Dec 2026 | README rewritten for current state | Completed |
| 9 Dec 2026 | Controlled cluster actions proposed | Moved to Later list (9.3) |
| 9 Dec 2026 | Phase 7 planned: backend/frontend split, React + MUI + MUI X Charts, Docker Compose deployment | Planned |
| 9 Dec 2026 | Phase 7 Step 1: backend moved into `backend/` | Done; committed `01237db` |
| 9 Dec 2026 | Floating assistant drawer and dashboard "Ask" actions added to Phase 7 (7.18) | Decided |
| 9 Dec 2026 | Phase 7 Step 2: frontend scaffold, theme, app shell, design preview | Done; committed `393b698` |
| 10 Dec 2026 | pytest and CI, streaming chat, cluster selection (4.27) | Done; browser review pending |
| 10 Dec 2026 | PostgreSQL, monitoring, upload, Kubernetes files (4.28) | Done; not deployed to a cluster |
| 10 Dec 2026 | Login to come from the host product | Decided |
| 9 Dec 2026 | Phase 7 Steps 3–4: typed API client, dashboard on live data | Done; browser review pending |
| 9 Dec 2026 | Phase 7 Steps 5, 6, 8: chat and conversation management in drawer and `/chat` | Done; browser review pending |
| 10 Dec 2026 | Drawer behaviour on `/chat`, "Tools used", REST error codes, Docker deployment (4.26) | Done; browser review pending |
| 10 Dec 2026 | Environment documents stay in the repository | Decided |
| 11 Dec 2026 | Controlled actions with approval; delete uploaded documents (4.29) | Done; browser review pending |
| 11 Dec 2026 | Guarded `kubectl`; no open shell (4.30) | Done; not in the Docker image |
| 11 Dec 2026 | Pod logs tool; smoother loading experience (4.31) | Done; merged and pushed |
| 14 Dec 2026 | UI colours, logo, chat indicators; `kubectl` in the backend image | Done; pushed |
| 14 Dec 2026 | AWS ECR deployment and deploy repository (4.32) | Built; server not run |
| 14 Dec 2026 | Read-only run against a real K3s cluster through an SSH tunnel | Done |
| 14 Dec 2026 | Pods page, live logs, dashboard views; renamed to Kubrion; phone layout (4.33–4.35) | Done; branch pushed, not merged |

Add a new entry whenever a meaningful development milestone is completed.

---

# End of Project Continuity Document
