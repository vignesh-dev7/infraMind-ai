# InfraMind AI
## Project Progress & Development Continuity

**Document Type:** Development Handover and Progress Tracker  
**Project:** InfraMind AI  
**Last Updated:** 19 November 2026  
**Current Phase:** Phase 3: Conversation Management  
**Current Status:** Active Development (Phase 3 in progress)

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

**Future RAG Database:** Qdrant

**Future Frontend:** React

**GitHub Repository:**

https://github.com/vignesh-dev7/infraMind-ai

**Known Development Environment:**

- OS: Ubuntu 24.04 (WSL)
- Python: 3.12
- Kubernetes: Minikube
- Container Runtime: Docker
- Virtual Environment: venv

**Current Project Path:**

`/home/vigneshp/infraMind-ai`

(Previously: `/home/vigneshp/GEN-AI-PY/learning-journal/infraMind-ai`)

Verify the actual current project path before executing commands.

**Key Package Versions (verified 19 Nov 2026):**

| Package | Version |
|---|---|
| langgraph | 1.2.22 |
| langgraph-checkpoint-sqlite | 3.1.3 |
| sqlalchemy | >= 2.0 (installed 19 Nov 2026) |

`SqliteSaver.delete_thread` availability: verified (`True`).

---

# 3. Current Development Summary

The initial Kubernetes integration and AI agent implementation are completed.

The application can:

1. Connect to a Kubernetes cluster.
2. Retrieve cluster information.
3. Retrieve node, namespace, pod and deployment information.
4. Retrieve Kubernetes events and logs.
5. Retrieve resource metrics.
6. Analyze resource health.
7. Generate resource recommendations.
8. Answer natural-language questions using Gemini.
9. Invoke Kubernetes tools through LangGraph.
10. Maintain conversation context using checkpointing.

Phase 3 (Conversation Management) is in progress:

- Configurable database layer: implemented (SQLite path partially verified, PostgreSQL path untested).
- Conversation metadata store: implemented and tested.
- Conversation Management API: code written, not yet tested.
- Chat API integration with metadata: not started.

---

# 4. Implemented Features

## 4.1 FastAPI Backend

Status: Completed

The FastAPI application is configured and starts successfully using Uvicorn.

Startup command:

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Swagger documentation:

`http://127.0.0.1:8000/docs`

## 4.2 Kubernetes Connection

Status: Implemented

The Kubernetes connection abstraction supports:

- Automatic connection mode.
- Local kubeconfig.
- In-cluster ServiceAccount configuration.

The connection layer provides Kubernetes API clients such as:

- CoreV1Api
- AppsV1Api
- VersionApi
- CustomObjectsApi

The core Kubernetes operations are designed to use standard Kubernetes APIs.

## 4.3 Kubernetes Operations

Status: Implemented

The following operations are available:

- Cluster health
- Nodes
- Namespaces
- Pods
- Pod logs
- Deployments
- Events
- Services

## 4.4 Metrics Integration

Status: Implemented

Metrics functionality includes:

- Node CPU usage.
- Node memory usage.
- Pod CPU usage.
- Pod memory usage.
- Namespace-level metrics.
- CPU utilization percentages.
- Memory utilization percentages.

Metrics Server was enabled in the Minikube environment.

The following commands were verified:

```bash
kubectl top nodes
kubectl top pods -A
```

Metrics Server provides current metrics, not historical time-series data.

## 4.5 Resource Health and Recommendations

Status: Implemented

Implemented functionality includes:

- Node resource health analysis.
- Pod resource health analysis.
- Resource request and limit analysis.
- Resource utilization analysis.
- Resource optimization recommendations.

## 4.6 LangChain Kubernetes Tools

Status: Implemented

The following 12 read-only tools are registered in:

`app/tools/kubernetes/ai_tools.py`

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

These tools expose Kubernetes operational capabilities to the LLM.

## 4.7 LLM Integration

Status: Implemented

Google Gemini is currently configured.

Configuration is loaded from `.env`.

Latest reported settings:

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-3.5-flash-lite
```

The model is initialized through:

- `app/llm/config.py`
- `app/llm/factory.py`

The model is bound to the Kubernetes tools through LangChain.

Other provider integrations are not yet implemented.

## 4.8 LangGraph Agent

Status: Implemented

Main files:

- `app/agents/state.py`
- `app/agents/graph.py`

Current agent state:

```python
class AgentState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    user_query: str
    response: str
```

Current workflow:

1. Receive user query.
2. Load conversation state.
3. Invoke the LLM.
4. Check whether tools are requested.
5. Execute tools through ToolNode.
6. Return tool results to the LLM.
7. Generate final response.

Conditional routing uses `tools_condition`.

The graph is compiled with a checkpointer imported from `app/persistence/checkpoint.py` (changed on 19 Nov 2026; previously created inline in `graph.py` as a hardcoded `SqliteSaver`).

## 4.9 Conversation Checkpointing

Status: Completed and tested for SQLite (original implementation). Refactored to a configurable factory on 19 Nov 2026; the refactor still needs a startup and recall verification.

Original verified behavior:

- Conversation state identified by LangGraph `thread_id` (= `session_id`).
- Persistence verified across Uvicorn restarts.
- Earlier context recalled after restart.

Current implementation: `app/persistence/checkpoint.py`

- Reads `DATABASE_URL`.
- `sqlite` URL → `SqliteSaver` (WAL journal mode, `check_same_thread=False`, `timeout=30`).
- `postgresql` URL → `PostgresSaver` with a `psycopg_pool.ConnectionPool` (`autocommit=True`, `prepare_threshold=0`, `dict_row`).
- Postgres libraries are imported lazily, so they are only required when Postgres is configured.
- `setup()` is called on startup.

Database file (SQLite, default):

`inframind.sqlite` in the project root. It was renamed from `inframind_checkpoints.sqlite` on 19 Nov 2026 to keep existing sessions.

SQLite checkpoint schema (verified):

- `checkpoints` (PK: thread_id, checkpoint_ns, checkpoint_id)
- `writes` (PK: thread_id, checkpoint_ns, checkpoint_id, task_id, idx)

Important:

Checkpointing stores LangGraph workflow and conversation state.

It is not the RAG database.

`.gitignore` entries (confirm they are present):

```gitignore
*.sqlite
*.sqlite3
*.db
*-wal
*-shm
```

## 4.10 Session-Aware Chat API

Status: Completed and Tested

File:

`app/api/chat.py`

Endpoint:

`POST /api/v1/chat`

Request structure:

```json
{
  "message": "Check my Kubernetes cluster health",
  "session_id": null
}
```

The `session_id` is optional.

If no session ID is provided, the API generates a UUID.

For subsequent messages, the same session ID is supplied.

The API passes the session ID to LangGraph as:

```python
config={
    "configurable": {
        "thread_id": session_id
    }
}
```

Response structure:

```json
{
  "session_id": "generated-session-id",
  "query": "Check my Kubernetes cluster health",
  "response": "Your cluster health analysis..."
}
```

Verified scenarios:

- New session creation.
- Follow-up question with the same session ID.
- Previous conversation context recalled.
- Application restarted.
- Same session ID reused after restart.
- Previous conversation context successfully restored.

Not yet done: chat does not update conversation metadata (Phase 3, Step 3).

## 4.11 Configurable Database Layer

Status: Implemented (19 Nov 2026). SQLite path used by the passing metadata store test; PostgreSQL path not yet tested.

File: `app/persistence/database.py`

Responsibilities:

- Load `.env` (via python-dotenv if installed).
- Read `DATABASE_URL`; default is `sqlite:///<project_root>/inframind.sqlite`.
- Normalize URLs:
  - Accept `postgres://` and convert it to `postgresql://`.
  - Convert plain `postgresql://` to `postgresql+psycopg://` for SQLAlchemy (psycopg 3).
- Validate supported backends: `sqlite`, `postgresql`.
- `get_pool_max_size()` reads `DB_POOL_MAX_SIZE` (default 10).

Both the checkpointer and the metadata store use this module, so one `DATABASE_URL` controls all persistence.

## 4.12 Conversation Metadata Store

Status: Completed and Tested (19 Nov 2026)

File: `app/persistence/conversation_store.py`

Table:

```sql
conversations (
    session_id  VARCHAR(128) PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    created_at  VARCHAR(32)  NOT NULL,  -- ISO-8601 UTC, microsecond precision
    updated_at  VARCHAR(32)  NOT NULL   -- indexed
)
```

`ConversationStore` methods:

| Method | Behavior |
|---|---|
| `create(session_id, title=None)` | Insert; raises `ConversationExistsError` on duplicate |
| `get(session_id)` | Returns a dict or `None` |
| `list_conversations(limit, offset)` | Newest `updated_at` first |
| `count()` | Total conversations |
| `touch(session_id, message=None)` | Updates `updated_at`; auto-creates if missing; replaces the default title with one derived from the message |
| `rename(session_id, title)` | Returns the updated record or `None` |
| `delete(session_id)` | Returns `True` or `False` |

Title rules:

- Default title: `New conversation`.
- Auto title: first user message, whitespace collapsed, truncated to 60 characters with `…`.

A module-level instance `conversation_store` is created on import (this creates the `conversations` table in the configured database).

Test: `test_conversation_store.py` (project root, uses a temporary SQLite DB).

Verified output (19 Nov 2026):

```text
create: OK
touch (new): Why is my payment-service pod restarting again and again in…
touch (existing): Check cluster health
touch (keeps title): OK
list: ['s1', 's2']
rename: OK
delete: OK

All conversation store checks passed.
```

## 4.13 Conversation Management API

Status: Code written (19 Nov 2026). The file may still need to be created and has not been tested.

File: `app/api/conversations.py` (full code was provided in the 19 Nov session; recreate if missing)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/conversations` | Create an empty conversation (optional title) → 201 |
| GET | `/api/v1/conversations?limit=&offset=` | List conversations (with total) |
| GET | `/api/v1/conversations/{id}` | Get metadata |
| GET | `/api/v1/conversations/{id}/messages?include_tools=false` | History |
| PATCH | `/api/v1/conversations/{id}` | Rename |
| DELETE | `/api/v1/conversations/{id}/messages` | Clear: `checkpointer.delete_thread`, keep metadata, update `updated_at` |
| DELETE | `/api/v1/conversations/{id}` | Delete: `delete_thread` first, then the metadata record → 204 |

Design details:

- History reads `agent_graph.get_state(config).values["messages"]`.
- Default history: `HumanMessage` → `user`; `AIMessage` without tool calls → `assistant`.
- With `include_tools=true`: also includes AI tool-request messages (tool names listed) and `ToolMessage` results (`role=tool`).
- Unknown session IDs return 404 (based on the metadata store).
- Endpoints are sync (`def`), matching the sync checkpointer.

Pending `main.py` change (needs to be applied):

```python
from app.api.conversations import router as conversations_router

app.include_router(
    conversations_router,
    prefix="/api/v1",
    tags=["Conversations"],
)
```

---

# 5. Current Repository Structure

Known structure as of 19 Nov 2026 (items marked * are new today):

```text
infraMind-ai/
│
├── app/
│   ├── main.py                     (needs conversations router registration)
│   │
│   ├── api/
│   │   ├── chat.py
│   │   └── conversations.py        * (written, verify it exists)
│   │
│   ├── agents/
│   │   ├── graph.py                (modified: imports checkpointer)
│   │   └── state.py
│   │
│   ├── llm/
│   │   ├── config.py
│   │   ├── factory.py
│   │   └── provider.py
│   │
│   ├── persistence/                *
│   │   ├── database.py             *
│   │   ├── checkpoint.py           *
│   │   └── conversation_store.py   *
│   │
│   └── tools/
│       └── kubernetes/
│           ├── ai_tools.py
│           ├── connection.py
│           ├── cluster.py
│           ├── nodes.py
│           ├── namespaces.py
│           ├── pods.py
│           ├── deployments.py
│           ├── events.py
│           ├── services.py
│           └── metrics.py
│
├── docs/
│   ├── INFRA_MIND_ARCHITECTURE.md
│   └── PROJECT_CONTINUITY.md
│
├── inframind.sqlite                (git-ignored)
├── requirements.txt                (add sqlalchemy>=2.0 if not done)
├── README.md
├── test_connection.py
├── test_metrics.py
├── test_node_metrics.py
└── test_conversation_store.py      *
```

Inspect the actual repository before assuming no additional files exist.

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
| `/api/v1/services` | List services |
| `/api/v1/metrics/nodes` | Node metrics |
| `/api/v1/metrics/pods` | Pod metrics |
| `/api/v1/metrics/namespaces` | Namespace metrics |
| `/api/v1/health/nodes` | Node health |
| `/api/v1/health/pods` | Pod health |
| `/api/v1/health/resources` | Resource health |
| `/api/v1/recommendations/resources` | Resource recommendations |
| `/api/v1/chat` | AI chat |
| `/api/v1/conversations...` | Conversation management (pending registration and testing; see 4.13) |

Check Swagger for the current endpoint schemas and query parameters.

---

# 7. Important Architecture Decisions

## 7.1 Provider Independence

The application must work with different Kubernetes environments.

Do not introduce cloud-provider-specific logic into ordinary Kubernetes operations.

Keep authentication and connection configuration separate from Kubernetes business logic.

## 7.2 Read-only Operations

Initial Kubernetes integration is read-only.

Do not introduce cluster-changing operations without a separate security design.

## 7.3 RAG and Conversation Persistence Are Different

Checkpoint database:

- Conversation checkpointing.
- LangGraph workflow state.
- Session continuity.

Qdrant:

- Document embeddings.
- Semantic similarity search.
- Technical knowledge retrieval.

Do not use conversation checkpoints as a replacement for RAG.

## 7.4 Live Cluster Data and Documentation

Kubernetes tools provide current cluster information.

RAG provides static technical knowledge.

Both should be combined when troubleshooting requires live evidence and documented guidance.

## 7.5 Incremental Development

Implement one module at a time.

For every module:

1. Understand the requirement.
2. Inspect existing code.
3. Agree on the design.
4. Implement the change.
5. Run tests.
6. Verify expected output.
7. Update this document.

Avoid unnecessary refactoring of working components.

## 7.6 Configurable, Database-Agnostic Persistence (decided 19 Nov 2026)

- A single `DATABASE_URL` controls both LangGraph checkpoints and conversation metadata.
- SQLite is used for development and single-instance setups.
- PostgreSQL is the target for production (multiple replicas, backups, high availability). Postgres is an external service provided by the deployment environment (Docker Compose container, in-cluster Postgres, RDS, Azure Database, Cloud SQL or on-prem). InfraMind only connects to it.
- Rationale: SQLite does not support multiple replicas, is lost on ephemeral pod storage, is unsafe on network filesystems and allows a single writer.
- Switching backends must require configuration changes only, not code changes.

## 7.7 Conversation Metadata Is Separate From Checkpoints

- Titles and timestamps are stored in the `conversations` table, not derived from checkpoint blobs.
- Checkpoint rows are deleted only through the checkpointer API (`delete_thread`), never by direct SQL.
- Clear = delete checkpoints, keep metadata. Delete = delete checkpoints, then metadata.
- Pre-existing sessions (created before metadata existed) are not backfilled. They get metadata automatically the next time chat uses them (after Step 3).
- Titles are derived automatically from the first user message; no LLM call is used.

---

# 8. Current Development Roadmap

## Phase 1: Kubernetes Integration

Status: Completed

- [x] FastAPI backend.
- [x] Kubernetes connection abstraction.
- [x] Cluster health.
- [x] Node operations.
- [x] Namespace operations.
- [x] Pod operations.
- [x] Deployment operations.
- [x] Event operations.
- [x] Service operations.
- [x] Pod logs.
- [x] Metrics integration.
- [x] Resource health analysis.
- [x] Resource recommendations.

## Phase 2: AI Agent Integration

Status: Completed

- [x] Gemini integration.
- [x] LangChain integration.
- [x] Kubernetes tool definitions.
- [x] LangGraph state.
- [x] Agent workflow.
- [x] Conditional tool routing.
- [x] ToolNode integration.
- [x] AI chat API.
- [x] SQLite checkpointing.
- [x] Session-aware chat.
- [x] Persistent conversation verification.

## Phase 3: Conversation Management

Status: In Progress

- [x] Inspect graph, state, chat, main, package versions and checkpoint schema.
- [x] Confirm `delete_thread` availability (`True`).
- [x] Design: metadata table, endpoints, clear and delete semantics.
- [x] Configurable database layer (`app/persistence/database.py`).
- [x] Checkpointer factory (`app/persistence/checkpoint.py`).
- [x] Update `graph.py` to import the checkpointer.
- [x] Conversation metadata store plus test (passed).
- [ ] Verify the app starts with the new checkpointer and old sessions are still recalled.
- [ ] Create or verify `app/api/conversations.py`.
- [ ] Register the conversations router in `main.py`.
- [ ] Test all conversation endpoints (curl sequence in Section 9).
- [ ] Step 3: integrate `conversation_store.touch()` into `chat.py`.
- [ ] End-to-end test: chat → list → history → rename → clear → delete.
- [ ] Add `sqlalchemy>=2.0` to `requirements.txt` (confirm).
- [ ] Update `INFRA_MIND_ARCHITECTURE.md` (tech stack: SQLAlchemy, configurable `DATABASE_URL`, persistence module).

## Phase 4: RAG Foundation

Status: Planned

- [ ] Finalize embedding model selection.
- [ ] Integrate Qdrant.
- [ ] Configure vector collection.
- [ ] Define document metadata.
- [ ] Implement document loading.
- [ ] Implement document extraction.
- [ ] Implement chunking.
- [ ] Generate embeddings.
- [ ] Store vectors in Qdrant.
- [ ] Implement similarity search.
- [ ] Implement metadata filtering.
- [ ] Build retriever.

## Phase 5: RAG + Agent Integration

Status: Planned

- [ ] Create retrieval component.
- [ ] Integrate retrieval into LangGraph.
- [ ] Provide retrieved context to the LLM.
- [ ] Combine RAG results with live Kubernetes data.
- [ ] Add source references.
- [ ] Handle missing or irrelevant retrieval results.
- [ ] Test troubleshooting workflows.

## Phase 6: Multi-Cluster and Provider Support

Status: Future

- [ ] Define cluster identity and connection management.
- [ ] Support multiple kubeconfig contexts.
- [ ] Design cluster registry.
- [ ] Add cluster-specific authentication configuration.
- [ ] Evaluate EKS integration.
- [ ] Evaluate AKS integration.
- [ ] Evaluate GKE integration.
- [ ] Test on-premises Kubernetes.
- [ ] Implement cluster access authorization.

The core Kubernetes tools must remain provider-independent.

## Phase 7: Frontend

Status: Future

- [ ] React application.
- [ ] Chat interface.
- [ ] Conversation sidebar.
- [ ] Conversation history.
- [ ] Cluster selection.
- [ ] Tool execution visibility.
- [ ] Source references.
- [ ] Resource visualization.

## Phase 8: Production Readiness

Status: Future

- [ ] Authentication.
- [ ] Authorization.
- [ ] Session ownership (add owner field to `conversations`).
- [ ] Test the PostgreSQL backend (checkpointer and metadata store).
- [ ] Docker packaging (plus docker-compose with Postgres).
- [ ] Kubernetes deployment manifests.
- [ ] ServiceAccount and RBAC.
- [ ] Logging and monitoring.
- [ ] Error handling.
- [ ] Automated tests (move root test scripts into `tests/` with pytest).
- [ ] Deployment documentation.
- [ ] zMan integration evaluation.

---

# 9. Immediate Next Task

## Finish Phase 3: Verify Step 2, Then Step 3

### Step A: Check files

```bash
cd ~/infraMind-ai
source venv/bin/activate
ls app/persistence/ app/api/
grep -n "persistence.checkpoint" app/agents/graph.py
grep -n "conversations" app/main.py
grep -in sqlalchemy requirements.txt
```

Expected:

- `app/persistence/` contains `database.py`, `checkpoint.py`, `conversation_store.py`.
- `app/api/` contains `chat.py`, `conversations.py`.
- `graph.py` imports `from app.persistence.checkpoint import checkpointer` and no longer creates `SqliteSaver` itself.
- `main.py` registers `conversations_router` (if not, apply the change in 4.13).

### Step B: Start the app and verify the checkpointer refactor

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- The app must start without errors.
- Optionally, chat using an old `session_id` and confirm context is recalled.

### Step C: Test the conversation endpoints (second terminal)

```bash
BASE=http://127.0.0.1:8000/api/v1

SID=$(curl -s -X POST $BASE/conversations -H "Content-Type: application/json" -d '{}' \
  | python -c "import sys, json; print(json.load(sys.stdin)['session_id'])")
echo $SID

curl -s -X POST $BASE/chat -H "Content-Type: application/json" \
  -d "{\"message\": \"How many nodes are in my cluster?\", \"session_id\": \"$SID\"}" | python -m json.tool

curl -s $BASE/conversations | python -m json.tool
curl -s $BASE/conversations/$SID/messages | python -m json.tool
curl -s "$BASE/conversations/$SID/messages?include_tools=true" | python -m json.tool

curl -s -X PATCH $BASE/conversations/$SID -H "Content-Type: application/json" \
  -d '{"title": "Node count check"}' | python -m json.tool

curl -s -X DELETE $BASE/conversations/$SID/messages | python -m json.tool
curl -s $BASE/conversations/$SID/messages | python -m json.tool

curl -s -o /dev/null -w "%{http_code}\n" -X DELETE $BASE/conversations/$SID   # expect 204
curl -s -o /dev/null -w "%{http_code}\n" $BASE/conversations/$SID             # expect 404
```

Expected at this stage:

- The title stays `New conversation` after chatting (chat does not touch metadata yet).
- Sessions created only through chat return 404 on conversation endpoints (until Step 3).

### Step D: Integrate chat with metadata (Step 3, not yet written)

Planned change in `app/api/chat.py`:

- After a successful `agent_graph.invoke` and a non-empty answer, call `conversation_store.touch(session_id, request.message)`.
- This creates metadata for new or old sessions, sets the auto title and updates `updated_at`.
- A metadata failure should be logged but should not fail the chat response (to be confirmed during design).

Then run the end-to-end test: chat without a session_id → appears in list with an auto title → history → rename → clear → delete.

---

# 10. Known Environment and Commands

## Activate Virtual Environment

```bash
source venv/bin/activate
```

## Start Minikube

```bash
minikube start
```

## Verify Kubernetes

```bash
kubectl get pods -A
```

## Start FastAPI

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Swagger

```text
http://127.0.0.1:8000/docs
```

## Run Tests

```bash
python test_conversation_store.py
```

## Configuration

Current reported `.env` settings:

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-3.5-flash-lite
```

Database configuration (optional; the default is SQLite `inframind.sqlite` in the project root):

```env
# SQLite
DATABASE_URL=sqlite:///inframind.sqlite

# PostgreSQL
DATABASE_URL=postgresql://user:password@db-host:5432/inframind
DB_POOL_MAX_SIZE=10
```

PostgreSQL extra dependencies (only when using Postgres):

```bash
pip install langgraph-checkpoint-postgres "psycopg[binary]" psycopg-pool
```

Local Postgres for testing (optional):

```bash
docker run -d --name inframind-pg \
  -e POSTGRES_USER=inframind -e POSTGRES_PASSWORD=inframind -e POSTGRES_DB=inframind \
  -p 5432:5432 postgres:16
```

Inspect SQLite tables (the sqlite3 CLI is not installed; use Python):

```bash
python -c "import sqlite3; c=sqlite3.connect('inframind.sqlite'); print([r[0] for r in c.execute(\"SELECT name FROM sqlite_master WHERE type='table'\")])"
```

Never commit `.env` or expose API keys.

---

# 11. Development Rules for Future Sessions

Any developer or AI assistant continuing this project should follow these rules.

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
12. Update this continuity document after completing a milestone.
13. Update the architecture document only when the permanent design changes.
14. Keep the implementation maintainable and avoid unnecessary complexity.
15. Keep persistence database-agnostic: all storage must go through `DATABASE_URL` and `app/persistence/`.

---

# 12. Known Issues and Notes

| Item | Details |
|---|---|
| Old sessions have no metadata | Sessions created before 19 Nov return 404 on conversation endpoints until chat touches them (after Step 3). |
| Postgres path untested | `checkpoint.py` Postgres branch and SQLAlchemy Postgres engine have not been run yet. |
| Two connections to one SQLite file | Checkpointer (sqlite3) and metadata store (SQLAlchemy) both write to `inframind.sqlite`. WAL and 30 s timeouts are set; acceptable for development. |
| Chat does not update metadata yet | Titles stay `New conversation` and `updated_at` is unchanged on chat until Step 3. |
| Tests are standalone scripts | Root-level `test_*.py`; migration to pytest under `tests/` is planned. |
| Concurrent requests on the same session | Not handled specially; out of scope for now. |

---

# 13. Current Status Summary

| Area | Status |
|---|---|
| Kubernetes integration | Completed |
| Metrics and resource analysis | Completed |
| LLM integration | Completed |
| LangChain tools | Completed |
| LangGraph workflow | Completed |
| AI chat endpoint | Completed |
| Checkpointing (SQLite) | Completed; refactored, re-verification pending |
| Configurable database layer | Implemented; Postgres untested |
| Conversation metadata store | Completed and tested |
| Conversation Management API | Written; registration and testing pending |
| Chat ↔ metadata integration | Not started (next after API tests) |
| RAG | Pending |
| Embeddings | Pending |
| Qdrant | Pending |
| React frontend | Pending |
| Multi-cluster support | Future |
| Production deployment | Future |

---

# 14. Latest Session Update

**Date:** 19 November 2026

### Session 1: Persistence

Completed:

- Reviewed and verified the existing LangGraph workflow.
- Integrated SQLite checkpointing.
- Added session-aware chat handling.
- Verified persistence across Uvicorn restarts and context recall.

### Session 2: Handover and Phase 3 Preparation

Completed:

- Reviewed both project documents and confirmed Phase 3 as next.

### Session 3: Phase 3 Implementation (in progress)

Completed:

- Inspected `graph.py`, `state.py`, `chat.py`, `main.py`.
- Verified versions: langgraph 1.2.22, langgraph-checkpoint-sqlite 3.1.3.
- Inspected the SQLite checkpoint schema (`checkpoints`, `writes`).
- Verified `SqliteSaver.delete_thread` exists (`True`).
- Decided on configurable, database-agnostic persistence (Section 7.6) and separate metadata (Section 7.7).
- Installed SQLAlchemy.
- Created `app/persistence/database.py`, `checkpoint.py`, `conversation_store.py`.
- Updated `graph.py` to import the checkpointer.
- Renamed `inframind_checkpoints.sqlite` to `inframind.sqlite`.
- Created `test_conversation_store.py`; all checks passed.
- Wrote `app/api/conversations.py` (code provided; creation not confirmed).

Not done:

- `main.py` router registration.
- App startup verification after the checkpointer refactor.
- Conversation endpoint tests.
- Chat integration (Step 3).

### Next Action

Follow Section 9, Steps A → D.

---

# 15. Update History

| Date | Change | Status |
|---|---|---|
| 19 Nov 2026 | LangGraph SQLite persistence | Completed |
| 19 Nov 2026 | Session-aware chat API | Completed |
| 19 Nov 2026 | Persistence after restart verified | Completed |
| 19 Nov 2026 | Project handover review and Phase 3 design inputs identified | Completed |
| 19 Nov 2026 | Configurable database layer (`DATABASE_URL`, SQLite/Postgres) | Implemented |
| 19 Nov 2026 | Checkpointer factory and `graph.py` refactor | Implemented, verification pending |
| 19 Nov 2026 | Conversation metadata store | Completed and tested |
| 19 Nov 2026 | Conversation Management API | Written, testing pending |
| — | Chat ↔ metadata integration | Pending |

Add a new entry whenever a meaningful development milestone is completed.

---

# End of Project Continuity Document