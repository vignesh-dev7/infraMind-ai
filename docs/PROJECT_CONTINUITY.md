# InfraMind AI
## Project Progress & Development Continuity

**Document Type:** Development Handover and Progress Tracker  
**Project:** InfraMind AI  
**Last Updated:** 9 December 2026  
**Current Phase:** Phase 7: Frontend and Docker deployment (in progress)  
**Current Status:** Active Development (Phase 7 Steps 1–6 and 8 done: dashboard and chat use live backend data; browser review, tool visibility and Docker remain, see 9.1)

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

**Database Layer:** Configurable via `DATABASE_URL` (SQLite in development, PostgreSQL planned for production)

**Conversation Persistence:** LangGraph checkpointer (SqliteSaver or PostgresSaver, selected by configuration)

**Conversation Metadata:** SQLAlchemy Core (`conversations` table)

**Vector Database (RAG):** Qdrant, local Docker via `compose.yaml`; used by the agent through `knowledge_search_tool`

**Embeddings:** Gemini `gemini-embedding-001`, 768 dimensions, behind a provider-independent factory

**Future Frontend:** React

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

**Key Package Versions:**

| Package | Version | Verified |
|---|---|---|
| langgraph | 1.2.22 | 19 Nov 2026 |
| langgraph-checkpoint-sqlite | 3.1.3 | 19 Nov 2026 |
| sqlalchemy | >= 2.0 | 19 Nov 2026 |
| qdrant/qdrant (Docker image) | v1.15.4 (pinned in `compose.yaml`) | 7 Dec 2026 |
| qdrant-client | `>=1.15,<1.16` in `requirements.txt` (must stay within one minor version of the server; 1.20 printed a compatibility warning) | 8 Dec 2026 |
| langchain-google-genai | expected 4.x (needed for `output_dimensionality`) | confirm with `pip show` |

`SqliteSaver.delete_thread` availability: verified (`True`).

---

# 3. Current Development Summary

Phases 1–5 are complete (verified 9 Dec 2026). The application can:

1. Connect to a Kubernetes cluster (kubeconfig or in-cluster), with request timeouts.
2. Retrieve cluster, node, namespace, pod, deployment, service (with endpoints) and event information, and pod logs.
3. Retrieve resource metrics and analyze resource health.
4. Generate resource recommendations with workload classification.
5. Answer natural-language questions using Gemini through a LangGraph agent with 13 read-only Kubernetes tools and `knowledge_search_tool`.
6. Combine live cluster data with runbooks from the knowledge base (Qdrant) and cite sources as `source > section`.
7. Maintain and manage conversations (checkpointing, metadata, conversation API).
8. Return tool failures (Kubernetes and knowledge base) to the LLM as structured errors instead of failing the request.
9. Return HTTP 503 (not 500) when the LLM provider fails.
10. Show a web dashboard built from live cluster data (health, nodes, pods, warning events, node and namespace usage, resource recommendations), with namespace filter, auto refresh and explicit "unavailable" states (4.24).
11. Chat with the agent from the web UI, in a drawer on every page and on the full `/chat` page, with conversation list, search, rename, clear and delete (4.25).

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

- `KUBERNETES_CONNECTION_MODE`: `auto` (in-cluster, then kubeconfig), `kubeconfig`, `incluster`.
- Clients are created once and cached (`lru_cache`): CoreV1Api, AppsV1Api, VersionApi, CustomObjectsApi. Restart the app after changing kubeconfig.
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
- `app/llm/provider.py` is a legacy OpenAI loader that nothing imports. It is scheduled for removal (Section 12).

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
- `ToolNode(KUBERNETES_TOOLS, handle_tool_errors=handle_tool_error)`: see 4.14.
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

Status: Implemented. SQLite verified; PostgreSQL path untested.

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

Test: `test_conversation_store.py`.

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

Test: `test_tool_errors.py` (no cluster needed).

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

- pytest tests in `backend/tests/` (offline); `test_tool_errors.py` and `test_conversation_store.py` moved there. The live-service scripts stay in `backend/`. CI in `.github/workflows/ci.yml` (not yet run on GitHub).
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

# 5. Current Repository Structure

As of 9 Dec 2026 (Phase 7 Step 1: backend moved into `backend/`; contents unchanged since 8 Dec):

```text
infraMind-ai/
├── backend/
│   ├── app/
│   │   ├── main.py                       (REST endpoints, routers registered)
│   │   ├── api/
│   │   │   ├── chat.py                   (503 on LLMProviderError)
│   │   │   └── conversations.py
│   │   ├── agents/
│   │   │   ├── graph.py                  (AGENT_TOOLS, knowledge prompt rules)
│   │   │   └── state.py
│   │   ├── llm/
│   │   │   ├── config.py                 (timeout, retries)
│   │   │   ├── errors.py
│   │   │   └── factory.py
│   │   ├── persistence/
│   │   │   ├── __init__.py               (empty)
│   │   │   ├── database.py
│   │   │   ├── checkpoint.py
│   │   │   └── conversation_store.py
│   │   ├── rag/
│   │   │   ├── __init__.py
│   │   │   ├── config.py                 (+ MIN_SCORE)
│   │   │   ├── embeddings.py
│   │   │   ├── documents.py              (load and chunk)
│   │   │   ├── vector_store.py           (Qdrant client, collection)
│   │   │   ├── ingest.py                 (python -m app.rag.ingest)
│   │   │   └── retriever.py              (search_knowledge)
│   │   └── tools/
│   │       ├── knowledge/
│   │       │   └── ai_tools.py           (knowledge_search_tool)
│   │       └── kubernetes/
│   │           ├── ai_tools.py           (13 tools, + services_tool)
│   │           ├── connection.py         (timeouts, retries)
│   │           ├── errors.py
│   │           ├── metrics.py            (_list_metrics, MetricsUnavailableError)
│   │           ├── services.py           (+ endpoints summary)
│   │           ├── cluster.py, nodes.py, namespaces.py, pods.py,
│   │           └── deployments.py, events.py
│   ├── knowledge/                        (runbooks/, environment/, architecture/)
│   ├── knowledge-tools/
│   ├── .env.example                      (complete template, no secret values)
│   ├── requirements.txt                  (qdrant-client pinned)
│   ├── test_connection.py
│   ├── test_metrics.py
│   ├── test_node_metrics.py
│   ├── test_conversation_store.py
│   ├── test_tool_errors.py
│   ├── test_qdrant_connection.py
│   ├── test_embeddings.py
│   ├── test_retrieval.py
│   └── test_knowledge_tool.py
├── frontend/                         (React app: live dashboard and chat; see 4.23–4.25)
├── docs/
│   ├── INFRA_MIND_ARCHITECTURE.md
│   └── PROJECT_CONTINUITY.md
├── compose.yaml
├── README.md
└── .gitignore                        (+ node_modules/, dist/)
```

`app/llm/provider.py` (legacy, unused) was deleted on 8 Dec 2026.

---

# 6. Existing API Endpoints

| Endpoint | Purpose |
|---|---|
| `/` | Root |
| `/api/v1/health` | Application health |
| `/api/v1/cluster/health` | Kubernetes cluster health |
| `/api/v1/nodes` | List nodes |
| `/api/v1/namespaces` | List namespaces |
| `/api/v1/pods` | List pods |
| `/api/v1/pods/{namespace}/{pod_name}/logs` | Retrieve pod logs |
| `/api/v1/deployments` | List deployments |
| `/api/v1/events` | Retrieve Kubernetes events |
| `/api/v1/services` | List services (without endpoints; the agent's `services_tool` adds them) |
| `/api/v1/metrics/nodes` | Node metrics |
| `/api/v1/metrics/pods` | Pod metrics |
| `/api/v1/metrics/namespaces` | Namespace metrics |
| `/api/v1/health/nodes` | Node health |
| `/api/v1/health/pods` | Pod health |
| `/api/v1/health/resources` | Resource health |
| `/api/v1/recommendations/resources` | Resource recommendations |
| `/api/v1/chat` | AI chat |
| `/api/v1/conversations...` | Conversation management (see 4.13) |

The REST endpoints still return a generic 503 for any Kubernetes failure; they do not use `classify_tool_error` yet.

---

# 7. Important Architecture Decisions

## 7.1 Provider Independence

The application must work with different Kubernetes environments. Do not introduce cloud-provider-specific logic into ordinary Kubernetes operations. Keep authentication and connection configuration separate from Kubernetes business logic.

## 7.2 Read-only Operations

Kubernetes integration is read-only. Do not introduce cluster-changing operations without a separate security design.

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
- Later: an upload API (`POST /api/v1/knowledge/documents`) reusing the same chunk → embed → store code.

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

- Services on one Compose network: `frontend` (nginx, container 8080, host 3000), `backend` (uvicorn, container 8000, host `127.0.0.1:8000` optional), `qdrant` (localhost only).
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

# 8. Current Development Roadmap

## Phase 1: Kubernetes Integration

Status: Completed

## Phase 2: AI Agent Integration

Status: Completed

## Phase 3: Conversation Management

Status: Completed

- [x] Configurable database layer and checkpointer factory.
- [x] Conversation metadata store plus test.
- [x] Conversation Management API, router registered in `main.py`.
- [x] Chat integration with `conversation_store.touch()`.
- [x] `sqlalchemy>=2.0` in `requirements.txt`.
- [x] Update `INFRA_MIND_ARCHITECTURE.md` Section 17 table (9 Dec 2026).

## Phase 3.5: Hardening

Status: Completed (8 Dec 2026), one optional item left

- [x] Structured tool error handling (`errors.py`, ToolNode handler, system prompt).
- [x] `MetricsUnavailableError` for metrics API 404/503.
- [x] Unit test `test_tool_errors.py` and end-to-end failure tests.
- [x] Kubernetes request timeouts and limited retries.
- [x] LLM timeout, retries and HTTP 503 on provider failure.
- [x] Duplicate import in `chat.py` removed.
- [x] Empty `app/persistence/__init__.py` (8 Dec).
- [x] Delete unused `app/llm/provider.py` (8 Dec).
- [x] Use `classify_tool_error` in the REST endpoints in `main.py` (10 Dec 2026).

## Phase 4: RAG Foundation

Status: Completed (8 Dec 2026)

- [x] Step 1: Qdrant in Docker Compose, `qdrant-client`, connection test.
- [x] Step 2: RAG config and embedding factory (`gemini-embedding-001`, 768 dimensions), embedding test.
- [x] Step 3: initial knowledge base (11 runbooks, 3 environment, 3 architecture documents) and `knowledge-tools/`.
- [x] Step 3 follow-up: architecture documents corrected (8 Dec).
- [x] Step 4: chunking and ingestion (`documents.py`, `vector_store.py`, `ingest.py`), commit `5694e85`.
- [x] Step 4 verification: T1–T7 passed (4.18, 9 Dec 2026).
- [x] Step 5: retriever `app/rag/retriever.py` (4.19).
- [x] Step 6: retrieval test `test_retrieval.py`, 10/10 (4.19).

## Phase 5: RAG + Agent Integration

Status: Core completed (8 Dec 2026)

- [x] Retrieval component `knowledge_search_tool` (4.20).
- [x] Integrated into LangGraph (`AGENT_TOOLS`) (4.21).
- [x] Retrieved context provided to the LLM as tool results.
- [x] Combine RAG results with live Kubernetes data (prompt rules: live data first, live data wins).
- [x] Source references (`source > section`).
- [x] Missing or irrelevant results (`RAG_MIN_SCORE`, `found: 0`).
- [x] Troubleshooting workflows tested end to end (developer, 8 Dec).
- [x] `services_tool` with endpoints (4.22), verified against a cluster 9 Dec 2026.
- [ ] Optional: diversify results across documents (group by `source` or MMR) if answers feel narrow.
- [ ] Optional: knowledge upload API `POST /api/v1/knowledge/documents` (7.12).

## Phase 6: Multi-Cluster and Provider Support

Status: Future

- [x] Cluster selection from kubeconfig contexts (10 Dec 2026, 4.27).
- [ ] Cluster-specific authentication configuration.
- [ ] Evaluate EKS, AKS, GKE; test on-premises Kubernetes (a K3s cluster is already used for the environment documents).
- [ ] Cluster access authorization.

## Phase 7: Frontend and Docker Deployment

Status: Built 10 Dec 2026; browser review (Step 7) pending (started 9 Dec 2026; estimate about 3 weeks). Claude writes the frontend code; the developer reviews each step. Steps 1–6 and 8 done 9 Dec 2026 (4.24, 4.25).

Step order revised 9 Dec 2026 after adding the floating assistant (7.18):

- [x] Step 1: Restructure into `backend/` (7.15). Done 9 Dec 2026, committed by the developer (`01237db`).
- [x] Step 2: Scaffold, theme and app shell for design review. Done 9 Dec 2026 (see 4.23). Dashboard and drawer use clearly labelled sample data; chat is not connected.
- [x] Step 3: Typed API client (`src/api/`: chat, conversations, cluster endpoints), `ApiError` with status and retryable flag (503 → retry message).
- [x] Step 4: Dashboard on live data: replace `preview/sampleData.ts` with TanStack Query hooks; namespace filter and auto refresh wired; per-panel loading, empty and unavailable states (metrics-server down → "unavailable", never zero).
- [x] Step 5: Chat components: message list, Markdown answers with Sources, loading and error states.
- [x] Step 6: Assistant drawer connected: send and receive, session switcher (search, grouped by date, rename, clear, delete), active session remembered.
- [ ] Step 7: Dashboard "Ask" actions verified end to end (panel menus, Investigate on events, Explain on recommendations, Summarize health). Code done in Steps 5–6; needs a browser check.
- [x] Step 8: Full-page `/chat` with permanent session list; drawer "expand" opens the same session.
- [x] Step 9: Tool visibility ("Tools used" panel from `include_tools=true`).
- [x] Step 10: Docker: `backend/Dockerfile`, `frontend/Dockerfile` (Node build → nginx) and `nginx.conf`, `.dockerignore` files, Compose services `backend` and `frontend` with health checks, volumes and ports (7.17); verify the full stack at `http://localhost:3000`. Resolve the npm registry question first (Section 12, item 17).
- [x] Step 11: README, Section 10 commands, architecture status updated; Phase 7 closed.

## Phase 8: Production Readiness

Status: Future

- [ ] Authentication, authorization, session ownership (owner field on `conversations`).
- [x] Test the PostgreSQL backend.
- [x] Postgres service in `compose.yaml` (Docker packaging of backend and frontend moved to Phase 7).
- [x] Kubernetes deployment manifests, ServiceAccount and RBAC (start from `knowledge-tools/inframind-readonly-rbac.yaml`).
- [x] Logging and monitoring.
- [x] Automated offline tests with pytest and CI (10 Dec 2026). Live-service scripts are still standalone.
- [x] Deployment documentation; update README.
- [ ] zMan integration evaluation.

---

# 9. Immediate Next Task

## 9.1 Close Phase 7: browser review

From `frontend/`, `npm run dev` with the backend, Qdrant and Minikube running. Check: dashboard panels in light and dark; namespace filter and auto refresh; metrics-server disabled shows "unavailable"; backend stopped shows "could not be reached"; each "Ask" action; chat in the drawer and on `/chat`; "Tools used"; narrow window. Then run the Docker stack with the read-only kubeconfig (README, "Run with Docker").

## 9.2 Open decision

Next phase: Phase 8 (authentication first, since chat history has no owner) or controlled cluster actions (9.3). Phase 6 can follow either.

## 9.3 Later List (after Phase 7)

| Item | Notes |
|---|---|
| Controlled cluster actions | Set image tag, restart deployment, delete pod. Proposed design: separate action tools behind `ACTIONS_ENABLED`; validation and server-side dry run; human approval for every action through LangGraph `interrupt()` and `POST /api/v1/chat/confirm`; `action_audit` table; `inframind-operator` RBAC role. Changes decision 7.2. Open questions: "service tag" = container image tag on a Deployment?; approval always required?; include scaling? About 1–1.5 weeks. The frontend will need an approve/reject dialog. |
| Per-user permissions for actions | User login, then Kubernetes impersonation so cluster RBAC decides per user. Needs Phase 8 authentication. |
| Phase 6: multi-cluster | Cluster registry, `cluster` parameter on tools, cluster selector in the UI, EKS/AKS/GKE tests. |
| Phase 8: production readiness | Authentication, Postgres test, Kubernetes manifests, logging and monitoring, pytest, CI. |
| RAG result diversity | Group by `source` or MMR if answers feel narrow. |

---

# 10. Known Environment and Commands

Since Phase 7 Step 1 (9 Dec 2026) the backend lives in `backend/`. Run all Python commands below from `backend/` with `backend/venv` active. Run `docker compose` commands from the repository root.

## Activate Virtual Environment

```bash
cd backend
source venv/bin/activate
```

New machine or after the move (a moved venv breaks because it stores absolute paths):

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
```

## Start Services

```bash
minikube start
```

```bash
docker compose up -d        # from the repository root
```

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Swagger: `http://127.0.0.1:8000/docs`. Qdrant dashboard: `http://localhost:6333/dashboard`.

## Frontend (development)

Requires Node.js 22 (`node -v`). Run from `frontend/`.

First time on a machine (or after `package.json` changes):

```bash
cd frontend
npm install
```

`package-lock.json` resolves packages from the private npm registry configured on the development machine. On another machine `npm install` works only if that machine's `~/.npmrc` has the same registry access (Section 12, item 17).

Start the dev server:

```bash
npm run dev
```

- Same machine: http://localhost:5173
- From another computer: http://<machine-ip>:5173 (the dev server listens on all interfaces; port 5173 must be open in the firewall).
- `/api` is forwarded to the backend at `http://localhost:8000`. If the backend runs elsewhere:

```bash
INFRAMIND_API_URL=http://<backend-ip>:8000 npm run dev
```

- The backend is not needed while the dashboard shows sample data (Phase 7 Step 2); from Step 3 start it first (Start Services above).

Other scripts:

| Task | Command |
|---|---|
| Production build (`dist/`) | `npm run build` |
| Serve the build locally (port 4173) | `npm run preview` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Format / check formatting | `npm run format` / `npm run format:check` |

`node_modules/` and `dist/` are git-ignored. Stop the dev server with Ctrl+C.

## Qdrant (Docker Compose)

| Task | Command |
|---|---|
| Status | `docker compose ps` |
| Logs | `docker compose logs -f qdrant` |
| Stop, keep data | `docker compose down` |
| Stop and delete all vectors | `docker compose down -v` (rebuild with ingestion) |
| Upgrade | change the tag in `compose.yaml`, then `docker compose up -d` |

## Knowledge Ingestion

```bash
python -m app.rag.ingest --dry-run
```

```bash
python -m app.rag.ingest
```

Point count:

```bash
curl -s http://localhost:6333/collections/inframind_knowledge | python3 -m json.tool | grep points_count
```

## Run Tests

```bash
python -m pytest
```

```bash
python test_qdrant_connection.py
```

```bash
python test_embeddings.py
```

```bash
python test_retrieval.py
```

```bash
python test_knowledge_tool.py
```

```bash
python knowledge-tools/check_kb.py knowledge
```

## Configuration

New machine (in `backend/`):

```bash
cp .env.example .env
```

Then fill in secrets. Settings by area:

| Area | Variables |
|---|---|
| LLM | `LLM_PROVIDER`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OLLAMA_BASE_URL` |
| Persistence | `DATABASE_URL`, `DB_POOL_MAX_SIZE` |
| Kubernetes | `KUBERNETES_CONNECTION_MODE`, `KUBERNETES_CONNECT_TIMEOUT`, `KUBERNETES_READ_TIMEOUT`, `KUBERNETES_MAX_RETRIES` (`KUBECONFIG` is read by the Kubernetes client) |
| Qdrant | `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION`, `QDRANT_TIMEOUT_SECONDS` |
| Embeddings and RAG | `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `KNOWLEDGE_DIR`, `RAG_CHUNK_SIZE`, `RAG_CHUNK_OVERLAP`, `RAG_TOP_K`, `RAG_MIN_SCORE` |

PostgreSQL extra dependencies (only when using Postgres):

```bash
pip install langgraph-checkpoint-postgres "psycopg[binary]" psycopg-pool
```

Inspect SQLite tables (the sqlite3 CLI is not installed):

```bash
python -c "import sqlite3; c=sqlite3.connect('inframind.sqlite'); print([r[0] for r in c.execute(\"SELECT name FROM sqlite_master WHERE type='table'\")])"
```

Never commit `.env` or expose API keys. The default SQLite file is `backend/inframind.sqlite`.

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
| 9 | Postgres path untested | Checkpointer and metadata store Postgres branches have not been run. | Phase 8. |
| 10 | Two connections to one SQLite file | Checkpointer (sqlite3) and metadata store (SQLAlchemy) both write to `inframind.sqlite`; WAL and 30 s timeouts are set. | Acceptable for development. |
| 11 | No services tool for the agent | | **Resolved 8 Dec 2026**: `services_tool` with endpoints (4.22). Verified against a cluster 9 Dec 2026. |
| 12 | REST endpoints return generic 503 | `main.py` does not use `classify_tool_error`. | **Resolved 10 Dec 2026**. |
| 13 | Tests are standalone scripts | Root-level `test_*.py`. | Move to pytest under `tests/` (Phase 8). |
| 14 | Concurrent requests on one session | Not handled specially. | Out of scope for now. |
| 15 | README outdated | Project structure and setup steps do not mention persistence, RAG, `compose.yaml` or the env template. | **Resolved 9 Dec 2026**: README rewritten (stack, structure, setup, endpoints, knowledge base, configuration, tests, roadmap). |
| 16 | Gemini 503 under high demand | `gemini-3.5-flash-lite` returned `503 UNAVAILABLE` during testing (8 Dec). Handled as HTTP 503. | Retry later or change `LLM_MODEL`; fallback model in Phase 8. |
| 17 | Frontend lockfile pointed at a private npm registry | `frontend/package-lock.json` resolved packages from the npm registry configured on the development machine. On 9 Dec 2026 the lockfile in the working tree was regenerated against `registry.npmjs.org` (same versions) and committed with the Step 3–8 work; `package-lock.backup.json` (the old private-registry lockfile) was left untracked. | **Resolved 10 Dec 2026**: `npm ci` succeeded in a clean container; the backup was moved out of the repository. |
| 18 | `frontend/node_modules` and `frontend/dist` owned by root | `npm install` was run with sudo, so Vite cannot write `node_modules/.vite-temp` and `npm run build` fails with `EACCES`. `npm run dev` already running is unaffected. | `sudo chown -R $USER frontend/node_modules frontend/dist`; never run npm with sudo. |
| 19 | Windows Node.js first on PATH in WSL | `~/.local/bin/node` links to `C:\Program Files\nodejs\node.exe` (v16), which shadows nvm's Node 22 in non-interactive shells. | **Resolved 10 Dec 2026**: link removed. |
| 20 | Frontend not reviewed in a browser after Steps 3–8 | Verified by typecheck, lint, build and API calls only. | Section 9.1 item 1. |

---

# 13. Current Status Summary

| Area | Status |
|---|---|
| FastAPI backend | Completed |
| Kubernetes integration | Completed (timeouts added) |
| Kubernetes tools (13, read-only) | Completed; `services_tool` verified 9 Dec |
| Metrics and resource analysis | Completed |
| LangGraph agent | Completed |
| Gemini integration | Completed (timeout, retries, 503 on failure) |
| Conversation checkpointing | Completed (SQLite) |
| Configurable database layer | Implemented; Postgres untested |
| Conversation metadata and management API | Completed |
| Tool error handling | Completed (Kubernetes and knowledge tools) |
| Qdrant (Docker Compose) | Completed |
| Embedding factory | Completed |
| Knowledge base | Completed; corrected documents re-ingested 9 Dec |
| Ingestion | Completed; T1–T7 passed |
| Retriever | Completed (10/10) |
| RAG + agent integration | Core completed |
| React frontend (MUI, MUI X Charts) | In progress: live dashboard and chat done (Steps 1–6, 8); browser review, tool visibility pending |
| Docker deployment (backend, frontend, Qdrant) | Planned, Phase 7 Step 10 |
| Multi-cluster support | Future |
| Production deployment | Future |

---

# 14. Latest Session Update

**Date:** 9 December 2026

### Session 4: Hardening and Phase 4 start

Completed:

- Restored this document from commit `f8c4013^` (it had been overwritten with the architecture document) and updated it.
- Phase 3 confirmed complete from Git history.
- Tool error handling: `errors.py`, `MetricsUnavailableError`, ToolNode handler, system prompt rules, `test_tool_errors.py`, end-to-end failure tests (reported done by the developer).
- Kubernetes timeouts and retries in `connection.py`.
- LLM timeout, retries, `LLMProviderError`, HTTP 503 in `chat.py`.
- A blocked push (GitHub push protection on `.env`) was resolved by removing `.env` from unpushed commits and ignoring it again.
- Qdrant via Docker Compose (Compose v2 installed from `docker-compose-v2`), `qdrant-client`, connection test.
- RAG config and Gemini embedding factory, embedding test.
- Knowledge base of 17 documents plus `knowledge-tools/`; `check_kb.py` reports all files `ok`.

Found during review (see Section 12): a Gemini key in `.env-example` pushed publicly, public environment documents, outdated architecture documents, cleanup not yet done.

### Session 5: Ingestion

Completed:

- Env template renamed to `.env.example` (`f5ed6ef`); key value not yet removed.
- Phase 4 Step 4: `documents.py`, `vector_store.py`, `ingest.py` (`5694e85`); chunk settings 2000/200.

Not done:

- Ingestion tests T1–T7 (4.18).
- Key removal from `.env.example`, repository visibility decision, cleanup (Section 12 items 1, 2, 5).

### Session 6: Retriever, agent integration, cleanup (8 Dec 2026)

Completed:

- Phase 4 Steps 5–6: `retriever.py`, `test_retrieval.py` (10/10, threshold 0.60).
- Phase 5: `knowledge_search_tool`, `RAG_MIN_SCORE`, `AGENT_TOOLS`, knowledge prompt rules, end-to-end chat tests (commit `59c2897`).
- `qdrant-client` pinned to `>=1.15,<1.16`.
- Secret fix (reported by the developer).
- `services_tool` with endpoints; corrected architecture documents and the `service-no-endpoints` runbook; `.env.example` completed; `app/persistence/__init__.py` emptied; `app/llm/provider.py` deleted; `compose.yaml` comment fixed. Checked with `py_compile`, a simulated `get_services` run, `check_kb.py` (all ok) and a local chunking dry run (17 files, 102 chunks). Not yet run against a cluster.

Not done:

- Re-ingestion after the document changes; `services_tool` against a cluster; T3–T7.

### Session 7: Phase 5 verification and docs (9 Dec 2026)

Completed (developer runs, results reported in session):

- Re-ingestion of the 4 corrected documents; `test_retrieval.py` still 10/10.
- `services_tool` verified against a cluster; the tool-errors question cites `architecture/inframind-tools-and-errors.md` and states HTTP 503.
- Ingestion tests T3–T7 passed (idempotent run, payload fields, changed file, deleted file, model mismatch).
- Architecture document status tables updated; README rewritten; this document updated.
- Phase order changed: Phase 7 next, with repository split and Docker deployment (7.14–7.17); remaining work moved to the Later list (9.3); architecture document Sections 4, 5.9, 6.1, 10.2 updated.

Not done:

- Repository visibility decision (9.1).
- Controlled cluster actions: moved to the Later list (9.3).

### Session 8: Frontend connected to the backend (9 Dec 2026)

Completed (written by Claude):

- Phase 7 Step 3: typed API client and `ApiError` (4.24).
- Phase 7 Step 4: dashboard on live data; sample data removed; recommendations table matched to the real API (4.24).
- Phase 7 Steps 5, 6 and 8: chat thread, Markdown answers, conversation list and management in the drawer and on `/chat`, shared session between them (4.25).
- Checks: typecheck, lint, build; dashboard transforms and all chat and conversation endpoints exercised against the running backend.

Not done:

- Browser review (Chrome extension was not connected), Step 7 check, Steps 9–11.

Found: root-owned `node_modules` and Windows Node on PATH (Section 12 items 18, 19).

### Next Action

Browser review of the dashboard and chat (9.1 item 1), then Step 9 (tools used) and Step 10 (Docker).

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

Add a new entry whenever a meaningful development milestone is completed.

---

# End of Project Continuity Document
