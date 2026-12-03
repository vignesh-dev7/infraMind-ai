# InfraMind AI
## Architecture, System Design & Technical Blueprint

**Document Type:** Technical Architecture & Design Specification  
**Project:** InfraMind AI  
**Status:** Architecture in Development  
**Last Updated:** 3 December 2026

---

# 1. Project Overview

## 1.1 What is InfraMind AI?

InfraMind AI is an AI-powered, provider-independent Kubernetes Operations and Troubleshooting Copilot.

Its primary purpose is to help DevOps engineers, developers, platform engineers and administrators understand, monitor, analyze and troubleshoot Kubernetes environments using natural-language interactions.

Instead of manually executing multiple Kubernetes commands, inspecting logs, checking events and searching documentation, users should be able to ask questions in natural language.

Examples:

- Is my Kubernetes cluster healthy?
- Which nodes are experiencing high CPU utilization?
- Why is my application pod restarting?
- Which deployments have unavailable replicas?
- Show me pods consuming high memory.
- Why is a pod stuck in Pending state?
- What caused this CrashLoopBackOff?
- Are there any resource allocation issues?
- What is the recommended solution for this Kubernetes event?

InfraMind AI should collect actual operational information from the Kubernetes environment, analyze it and provide contextual explanations and recommendations.

The long-term objective is to evolve InfraMind AI into an intelligent Kubernetes operations assistant that combines:

1. Live Kubernetes cluster intelligence.
2. AI-powered reasoning.
3. Documentation-based knowledge retrieval.
4. Troubleshooting recommendations.
5. Resource and health analysis.
6. Multi-cluster and multi-provider support.
7. Controlled operational automation.

---

# 2. Vision and Goals

## 2.1 Primary Goal

Build a Kubernetes operations copilot that works across different Kubernetes distributions and deployment environments without requiring provider-specific changes to the core application.

The application should use standard Kubernetes APIs and Kubernetes client libraries wherever possible.

The same InfraMind AI application should be capable of connecting to:

- Minikube
- Kind
- K3s
- Self-managed Kubernetes
- On-premises Kubernetes
- Amazon EKS
- Azure AKS
- Google GKE
- Other Kubernetes API-compatible distributions

The application must not be tightly coupled to a particular cloud provider.

## 2.2 Core Design Goals

### Provider Independence

Kubernetes operations must remain independent of the underlying infrastructure provider.

For example, retrieving pods should use the standard Kubernetes API regardless of whether the cluster runs on Minikube, EKS, AKS, GKE or an on-premises environment.

Provider-specific authentication and credential acquisition may differ, but the core Kubernetes operations should remain the same.

### Environment Independence

The application should support execution in different environments:

- Developer workstation
- Local Kubernetes cluster
- Virtual machine
- Docker container
- Kubernetes deployment
- Cloud-hosted infrastructure
- On-premises infrastructure

The application must not assume that it is always running inside Kubernetes.

### AI-Powered Operations

Users should interact with Kubernetes through natural language.

The LLM should understand the user's intent, select relevant tools, interpret returned operational data and generate useful explanations.

### Knowledge-Augmented Troubleshooting

InfraMind AI should combine live cluster information with technical knowledge from:

- Kubernetes documentation
- Internal troubleshooting guides
- Operational runbooks
- Platform documentation
- Product-specific documentation
- Engineering knowledge bases

### Extensibility

New Kubernetes tools, LLM providers, embedding models, document sources and infrastructure integrations should be addable without redesigning the entire application.

### Security

The application should follow least-privilege access principles.

The initial implementation should be read-only.

Any future operation that changes cluster state must require authorization, validation and explicit confirmation.

---

# 3. High-Level System Architecture

InfraMind AI consists of the following logical layers:

1. API Layer
2. Agent Orchestration Layer
3. LLM Integration Layer
4. Kubernetes Integration Layer
5. Knowledge Retrieval Layer
6. Persistence Layer
7. Configuration and Security Layer

## 3.1 Architecture Diagram

```mermaid
flowchart TB
    U[User / Developer / DevOps Engineer]

    UI[Future React UI]
    API[FastAPI Backend]

    subgraph AGENT["Agent Orchestration"]
        LG[LangGraph Workflow]
        STATE[Agent State]
        ROUTER[Conditional Routing]
        TOOLS[Tool Execution]
    end

    subgraph LLM["LLM Integration"]
        FACTORY[LLM Provider Factory]
        GEMINI[Google Gemini]
        OPENAI[OpenAI - Planned]
        OTHER[Other Providers - Extensible]
    end

    subgraph K8S["Kubernetes Integration"]
        CP[Cluster Connection Provider]
        CLIENT[Kubernetes Python Client]
        KT[Kubernetes Operations Tools]
        CLUSTER[Minikube / Kind / K3s]
        CLOUD[EKS / AKS / GKE]
        ONPREM[Self-managed / On-prem]
    end

    subgraph RAG["Knowledge Retrieval"]
        INGEST[Document Ingestion]
        CHUNK[Chunking]
        EMBED[Embedding Model]
        VECTOR[Qdrant Vector Database]
        RETRIEVER[Retriever]
    end

    subgraph STORAGE["Persistence (DATABASE_URL)"]
        SQLITE[Checkpointer - SQLite / PostgreSQL]
        META[Conversation Metadata]
    end

    U --> UI
    U --> API
    UI --> API
    API --> LG

    LG --> STATE
    STATE --> ROUTER
    ROUTER --> FACTORY
    FACTORY --> GEMINI
    FACTORY --> OPENAI
    FACTORY --> OTHER

    ROUTER --> TOOLS
    TOOLS --> KT
    KT --> CP
    CP --> CLIENT
    CLIENT --> CLUSTER
    CLIENT --> CLOUD
    CLIENT --> ONPREM

    ROUTER --> RETRIEVER
    INGEST --> CHUNK
    CHUNK --> EMBED
    EMBED --> VECTOR
    VECTOR --> RETRIEVER

    LG --> SQLITE
    API --> META
```

The diagram represents the intended logical architecture. Some components are implemented, while others remain planned.

---

# 4. Technology Stack

| Layer | Technology | Purpose | Status |
|---|---|---|---|
| Programming Language | Python | Core application | Implemented |
| API Framework | FastAPI | REST API layer | Implemented |
| LLM | Google Gemini | Natural-language reasoning | Implemented |
| LLM Integration | LangChain | LLM and tool integrations | Implemented |
| Agent Orchestration | LangGraph | Stateful agent workflow | Implemented |
| Kubernetes Client | Kubernetes Python Client | Cluster communication | Implemented |
| Conversation Persistence | LangGraph checkpointer (SQLite / PostgreSQL via `DATABASE_URL`) | Conversation state | SQLite implemented; PostgreSQL planned |
| Database Access | SQLAlchemy Core | Conversation metadata | Implemented |
| Production Database | PostgreSQL (external service) | Multi-replica persistence | Planned |
| Vector Database | Qdrant | Semantic document retrieval | Planned |
| Embeddings | Configurable embedding model | Vector generation | Planned |
| Frontend | React | Chat interface | Planned |
| Containerization | Docker | Application packaging | Planned |
| Deployment | Kubernetes | Application deployment | Planned |

The technology stack should remain modular. New providers and infrastructure integrations should not require changes to unrelated application layers.

---

# 5. Detailed Component Architecture

## 5.1 API Layer

Technology: FastAPI

Responsibilities:

- Expose REST endpoints.
- Validate incoming requests.
- Handle request and response schemas.
- Manage API-level errors.
- Invoke the LangGraph agent.
- Provide Kubernetes operational APIs.
- Expose chat and conversation management APIs.

The API layer should not contain the core AI reasoning logic or provider-specific Kubernetes operations.

It should delegate responsibilities to the appropriate service or agent components.

Expected API groups:

- Application health
- Cluster health
- Nodes
- Namespaces
- Pods
- Deployments
- Services
- Events
- Logs
- Metrics
- Resource health
- Recommendations
- AI chat
- Conversation management

## 5.2 Agent Orchestration Layer

Technology: LangGraph

LangGraph is responsible for managing the AI agent workflow.

Responsibilities:

- Maintain agent state.
- Process user queries.
- Invoke the configured LLM.
- Determine whether external tools are required.
- Execute requested tools.
- Route execution based on model output.
- Continue processing tool results.
- Produce the final response.
- Persist conversation state.

### Agent Workflow

```mermaid
flowchart TD
    START([Start])
    INPUT[Receive User Query]
    LOAD[Load Conversation State]
    LLM[Invoke LLM]
    CHECK{Tool Call Required?}
    TOOLS[Execute Selected Tools]
    RESULT[Return Tool Results]
    RESPONSE[Generate Final Response]
    END([End])

    START --> INPUT
    INPUT --> LOAD
    LOAD --> LLM
    LLM --> CHECK
    CHECK -->|Yes| TOOLS
    TOOLS --> RESULT
    RESULT --> LLM
    CHECK -->|No| RESPONSE
    RESPONSE --> END
```

### Agent State

The current state includes:

- messages
- user_query
- response

The state can be extended when additional workflow requirements arise.

Examples of future state fields:

- retrieved_context
- selected_cluster
- tool_execution_status
- evidence
- response_sources

Avoid adding state fields without a clear requirement.

### Tool Execution

The LLM should not directly access Kubernetes.

Instead:

1. The LLM identifies the required operation.
2. It requests an available tool.
3. LangGraph routes execution to the tool execution node.
4. The tool communicates with the Kubernetes API.
5. The result is returned to the agent.
6. The LLM interprets the result and generates a response.

This separation provides better control over permissions and execution.

Tool failures (cluster unreachable, authentication or authorization errors, missing resources, unavailable metrics) should be returned to the LLM as structured error results, not raised through the graph. A raised exception aborts the request and leaves an unanswered tool call in the conversation state. See Section 12.

## 5.3 LLM Integration Layer

The LLM layer should abstract the underlying language model provider.

Current provider:

- Google Gemini

Potential future providers:

- OpenAI
- Anthropic
- Ollama
- Other compatible model providers

### Provider Factory

A centralized provider factory should initialize the configured model.

Example configuration:

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-3.5-flash-lite
```

The provider factory should:

- Read configuration.
- Initialize the selected provider.
- Validate required credentials.
- Return a consistent chat model interface.
- Support tool calling where available.

Core agent logic should not depend directly on a specific provider implementation.

Message content formats can differ between providers (e.g. plain strings versus lists of content parts). Code that reads stored messages should normalize content rather than assume one format.

## 5.4 Kubernetes Integration Layer

This is one of the most important architectural components.

The Kubernetes integration layer must remain provider-independent.

It should use the official Kubernetes Python client and standard Kubernetes APIs.

### Supported Environments

| Environment | Connection method |
|---|---|
| Minikube | Local kubeconfig |
| Kind | Local kubeconfig |
| K3s | Kubeconfig |
| On-prem Kubernetes | Kubeconfig or in-cluster ServiceAccount |
| Self-managed Kubernetes | Kubeconfig or in-cluster ServiceAccount |
| Amazon EKS | EKS-compatible kubeconfig or in-cluster identity |
| Azure AKS | AKS-compatible kubeconfig or in-cluster identity |
| Google GKE | GKE-compatible kubeconfig or in-cluster identity |

Cloud-specific credential acquisition may be necessary.

However, once Kubernetes API credentials and configuration are available, the actual cluster operations should use the same standard Kubernetes client interface.

### Connection Provider

The connection layer should abstract cluster authentication and client creation.

Initial supported modes:

1. Local kubeconfig
2. In-cluster ServiceAccount
3. Automatic configuration selection

Conceptual implementation:

```python
class KubernetesConnectionProvider:

    def get_core_api(self):
        pass

    def get_apps_api(self):
        pass

    def get_version_api(self):
        pass

    def get_custom_objects_api(self):
        pass
```

This is a conceptual interface, not the exact current implementation.

The connection provider should be responsible for:

- Loading cluster configuration.
- Initializing Kubernetes API clients.
- Handling authentication/configuration errors.
- Managing client reuse.
- Providing a consistent interface to Kubernetes operations.

### Important Architectural Rule

Avoid writing separate implementations for:

- EKS pod retrieval
- AKS pod retrieval
- GKE pod retrieval
- Minikube pod retrieval

Instead, implement one standard Kubernetes pod retrieval operation and use the connection provider to supply the correct API client.

### Multi-Cluster Support

The long-term design should support multiple Kubernetes clusters.

A user should be able to select a cluster and ask:

- Check the health of production.
- Compare staging and production.
- Which cluster has the highest resource consumption?
- Show unhealthy pods across all connected clusters.

Multi-cluster support requires explicit cluster identity, authentication, authorization and session-to-cluster access control.

It is a future capability, not an assumption of the current single-cluster implementation.

## 5.5 Kubernetes Operations Tools

The Kubernetes tools layer exposes controlled operations to the AI agent.

Current tool categories include:

### Cluster Operations

- Cluster health
- Kubernetes version
- Node information
- Namespace information

### Workload Operations

- Pod listing
- Pod status
- Pod logs
- Deployment information
- Service information
- Kubernetes events

### Metrics Operations

- Node CPU usage
- Node memory usage
- Pod CPU usage
- Pod memory usage
- Namespace resource usage

### Health and Recommendations

- Node health analysis
- Pod health analysis
- Resource configuration analysis
- Resource optimization recommendations

The tools should return structured, predictable results.

Avoid returning unnecessarily large raw Kubernetes objects to the LLM.

Prefer normalized responses containing relevant fields and operational evidence.

Deterministic work such as sorting, ranking and aggregation should be done in the tools, not left to the LLM. For example, a "top pods by CPU" result should arrive already sorted.

## 5.6 Knowledge Retrieval Layer (RAG)

Status: Planned

RAG stands for Retrieval-Augmented Generation.

Its purpose is to provide the LLM with relevant external knowledge before it generates an answer.

InfraMind AI should use RAG for technical knowledge such as:

- Kubernetes documentation
- Troubleshooting guides
- Internal runbooks
- Product documentation
- Deployment guides
- Network troubleshooting procedures
- Storage troubleshooting guides
- Security and configuration documentation

### RAG Architecture

```mermaid
flowchart TD
    DOCS[Documents and Runbooks]
    EXTRACT[Document Extraction]
    CLEAN[Text Normalization]
    CHUNK[Document Chunking]
    EMBED[Embedding Model]
    QDRANT[(Qdrant)]

    QUERY[User Question]
    QUERY_EMBED[Query Embedding]
    SEARCH[Similarity Search]
    CONTEXT[Retrieved Context]
    LLM[LLM]

    DOCS --> EXTRACT
    EXTRACT --> CLEAN
    CLEAN --> CHUNK
    CHUNK --> EMBED
    EMBED --> QDRANT

    QUERY --> QUERY_EMBED
    QUERY_EMBED --> SEARCH
    QDRANT --> SEARCH
    SEARCH --> CONTEXT
    CONTEXT --> LLM
```

### Document Ingestion

The ingestion pipeline should:

1. Accept supported document formats.
2. Extract document text.
3. Normalize content.
4. Split documents into meaningful chunks.
5. Generate embeddings.
6. Store vectors and metadata in Qdrant.

### Embeddings

An embedding model converts text into numerical vectors.

These vectors represent semantic characteristics of the content and allow semantically related text to be retrieved.

The embedding model should be configurable and consistent between document ingestion and query retrieval.

### Vector Database

Planned technology: Qdrant.

Responsibilities:

- Store document embeddings.
- Store document metadata.
- Perform similarity searches.
- Support metadata filtering.
- Return relevant document chunks.

### Retriever

The retriever should:

1. Receive a user question.
2. Generate a query embedding.
3. Search Qdrant.
4. Apply relevant metadata filters.
5. Retrieve relevant document chunks.
6. Return context to the agent.

## 5.7 Live Kubernetes Data vs RAG

These two systems have different responsibilities.

| Requirement | Data source |
|---|---|
| What is the current pod status? | Kubernetes tools |
| What is the current node CPU usage? | Kubernetes metrics tools |
| Why can a pod enter CrashLoopBackOff? | RAG |
| What does ImagePullBackOff mean? | RAG |
| What is the recommended troubleshooting procedure? | RAG |
| Why did this specific pod restart? | Kubernetes tools + RAG |
| What is the current cluster health? | Kubernetes tools |

The agent should combine both sources when necessary.

Example:

User question:

"Why is my application pod restarting?"

Expected workflow:

1. Identify the namespace and pod.
2. Retrieve current pod status and restart count.
3. Retrieve relevant pod events.
4. Inspect container termination information.
5. Retrieve relevant troubleshooting documentation.
6. Combine actual cluster evidence with documented explanations.
7. Generate a grounded response.

The LLM must not invent live cluster facts from static documentation.

## 5.8 Persistence Layer

All persistence goes through `app/persistence/` and is configured by a single `DATABASE_URL`. Switching backends requires configuration only, not code changes.

| Backend | Use |
|---|---|
| SQLite | Development and single-instance deployments |
| PostgreSQL | Production: multiple replicas, backups, high availability. Provided by the environment (container, in-cluster, RDS, Azure Database, Cloud SQL, on-prem); InfraMind only connects to it. |

SQLite is not suitable for multi-replica deployments: it allows one writer at a time, is lost on ephemeral pod storage and is unsafe on network filesystems.

### Checkpointer

Status: Implemented (SQLite); PostgreSQL untested

- LangGraph `SqliteSaver` or `PostgresSaver`, chosen from `DATABASE_URL`.
- Stores workflow and conversation state by `thread_id` (= `session_id`).
- Supports conversation continuation and preserves state across application restarts.
- Checkpoint data is deleted only through the checkpointer API (`delete_thread`), never by direct SQL.

### Conversation Metadata

Status: Implemented

- `conversations` table (SQLAlchemy Core): `session_id`, `title`, `created_at`, `updated_at`.
- Titles are derived from the first user message without an LLM call; users can rename.
- Chat updates metadata only after a successful response; a metadata failure does not fail the chat.
- Clear removes checkpoints and keeps metadata; delete removes both (checkpoints first).
- Exposed through the Conversation Management API (`/api/v1/conversations`).

Planned: an owner field and ownership checks once authentication exists (Section 9.3).

Important distinction:

Checkpointing is not RAG.

It stores workflow and conversation state, not semantic document knowledge.

---

# 6. Directory Structure

## 6.1 Current Known Structure

The following represents the project structure from the latest reported implementation (3 Dec 2026):

```text
infraMind-ai/
│
├── app/
│   ├── main.py
│   │
│   ├── api/
│   │   ├── chat.py
│   │   └── conversations.py
│   │
│   ├── agents/
│   │   ├── graph.py
│   │   └── state.py
│   │
│   ├── llm/
│   │   ├── config.py
│   │   ├── factory.py
│   │   └── provider.py
│   │
│   ├── persistence/
│   │   ├── database.py
│   │   ├── checkpoint.py
│   │   └── conversation_store.py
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
├── requirements.txt
├── README.md
├── test_connection.py
├── test_metrics.py
├── test_node_metrics.py
└── test_conversation_store.py
```

This is the known implementation snapshot. Verify it against the actual repository before treating it as an exhaustive file listing.

## 6.2 Proposed Long-Term Structure

The following is a proposed logical organization for future development.

It is not a claim that all these modules currently exist.

```text
infraMind-ai/
│
├── app/
│   │
│   ├── main.py
│   │
│   ├── api/
│   │   ├── health.py
│   │   ├── chat.py
│   │   ├── conversations.py
│   │   ├── clusters.py
│   │   ├── documents.py
│   │   └── dependencies.py
│   │
│   ├── agents/
│   │   ├── graph.py
│   │   ├── state.py
│   │   ├── prompts.py
│   │   ├── routing.py
│   │   └── nodes/
│   │       ├── llm_node.py
│   │       ├── tool_node.py
│   │       └── retrieval_node.py
│   │
│   ├── llm/
│   │   ├── config.py
│   │   ├── factory.py
│   │   └── providers/
│   │       ├── gemini.py
│   │       ├── openai.py
│   │       ├── anthropic.py
│   │       └── ollama.py
│   │
│   ├── tools/
│   │   └── kubernetes/
│   │       ├── ai_tools.py
│   │       ├── connection.py
│   │       ├── cluster.py
│   │       ├── nodes.py
│   │       ├── namespaces.py
│   │       ├── pods.py
│   │       ├── deployments.py
│   │       ├── events.py
│   │       ├── services.py
│   │       ├── metrics.py
│   │       └── recommendations.py
│   │
│   ├── integrations/
│   │   └── kubernetes/
│   │       ├── providers/
│   │       │   ├── base.py
│   │       │   ├── kubeconfig.py
│   │       │   └── incluster.py
│   │       └── clients.py
│   │
│   ├── rag/
│   │   ├── ingestion/
│   │   │   ├── loaders.py
│   │   │   ├── parser.py
│   │   │   └── chunker.py
│   │   ├── embeddings.py
│   │   ├── vector_store.py
│   │   └── retriever.py
│   │
│   ├── services/
│   │   ├── conversation_service.py
│   │   ├── cluster_service.py
│   │   └── document_service.py
│   │
│   ├── persistence/
│   │   ├── database.py
│   │   ├── checkpoint.py
│   │   ├── conversation_store.py
│   │   └── repositories/
│   │
│   ├── schemas/
│   │   ├── chat.py
│   │   ├── conversation.py
│   │   ├── cluster.py
│   │   └── document.py
│   │
│   ├── core/
│   │   ├── config.py
│   │   ├── logging.py
│   │   └── exceptions.py
│   │
│   └── security/
│       ├── authentication.py
│       ├── authorization.py
│       └── permissions.py
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── docs/
│   ├── INFRA_MIND_ARCHITECTURE.md
│   └── PROJECT_CONTINUITY.md
│
├── scripts/
│
├── deployment/
│   ├── docker/
│   └── kubernetes/
│
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
└── Dockerfile
```

### Directory Design Principles

- Keep API endpoints separate from business logic.
- Keep agent orchestration separate from Kubernetes implementation.
- Keep provider-specific authentication separate from Kubernetes operations.
- Keep LLM provider integrations separate from agent workflows.
- Keep document ingestion separate from document retrieval.
- Keep persistence mechanisms separate from API request handling.
- Keep security and authorization centralized.
- Avoid creating empty abstractions without an actual requirement.

The proposed structure should be introduced incrementally. Do not move all existing files simply to match the diagram.

---

# 7. Kubernetes Provider Independence

This is a mandatory architectural requirement.

## 7.1 Standard Kubernetes API

InfraMind AI should use standard Kubernetes APIs wherever possible.

Examples:

- CoreV1Api
- AppsV1Api
- VersionApi
- CustomObjectsApi

Operations such as listing pods, nodes, namespaces, services and deployments should use the same standard client interface across supported Kubernetes distributions.

## 7.2 Authentication Abstraction

Authentication differs between environments.

Examples:

- Local kubeconfig credentials
- EKS IAM-based authentication
- AKS authentication mechanisms
- GKE authentication mechanisms
- In-cluster ServiceAccount tokens
- On-premises cluster credentials

These differences should be isolated inside the connection/authentication layer.

The core Kubernetes tools should receive initialized API clients rather than implement provider-specific authentication.

## 7.3 Avoid Provider Lock-in

Do not:

- Make the core pod listing implementation depend on AWS SDK.
- Require EKS-specific libraries for ordinary Kubernetes API operations.
- Hardcode cloud-specific endpoints.
- Assume the application runs inside a managed cloud cluster.
- Mix cloud credential acquisition with business logic.

Cloud-specific integration should only be introduced when required for authentication, discovery or a capability not exposed through standard Kubernetes APIs.

## 7.4 Kubernetes Compatibility

Not every Kubernetes distribution exposes identical optional features or extensions.

The application should:

- Detect unavailable APIs.
- Handle unsupported resources gracefully.
- Distinguish missing metrics from zero metrics.
- Handle RBAC permission errors clearly.
- Avoid assuming every cluster has Metrics Server installed.
- Support Custom Resource Definitions only when the relevant API is available.

---

# 8. Metrics and Resource Analysis

Metrics Server is used for current resource usage information.

Expected capabilities:

- Node CPU usage
- Node memory usage
- Pod CPU usage
- Pod memory usage
- Namespace-level aggregation

Important limitation:

Metrics Server provides current resource metrics, not a complete historical time-series database.

For historical trends and long-term observability, a future integration with Prometheus or another metrics backend may be required.

Resource analysis should distinguish:

- Current usage
- Resource requests
- Resource limits
- Utilization percentages
- Potential over-provisioning
- Potential under-provisioning

Recommendations should be evidence-based and clearly identified as recommendations rather than automatic changes.

---

# 9. Security Architecture

Security must be considered before introducing production deployment or write operations.

## 9.1 Read-only by Default

The initial Kubernetes integration should use read-only permissions.

The application should not be allowed to:

- Delete pods.
- Scale deployments.
- Modify deployments.
- Change ConfigMaps.
- Modify Secrets.
- Delete namespaces.
- Execute arbitrary commands.

## 9.2 Future Controlled Operations

If write operations are introduced:

1. Validate the requested operation.
2. Verify user authorization.
3. Check the target cluster and namespace.
4. Present the proposed action.
5. Require explicit user confirmation.
6. Execute through a controlled Kubernetes operation.
7. Record the operation and result.

Never allow the LLM to execute arbitrary shell commands against the host or cluster.

## 9.3 Session Security

A session ID is not an authentication mechanism.

In multi-user deployments:

- Associate sessions with authenticated users.
- Verify session ownership.
- Restrict access to connected clusters.
- Prevent users from accessing another user's conversation.
- Protect stored conversation data.

The current Conversation Management API has no ownership checks: any caller who knows a session ID can read, rename, clear or delete it. This is acceptable for single-user development only.

## 9.4 Secrets

- Never commit API keys.
- Use environment variables for local development.
- Use an appropriate secret-management mechanism in production.
- Avoid logging credentials or sensitive configuration.
- Database credentials in `DATABASE_URL` must be treated as secrets.

---

# 10. Deployment Architecture

InfraMind AI should support different deployment models.

## 10.1 Local Development

```text
Developer Machine
    |
    ├── Python Virtual Environment
    ├── FastAPI
    ├── Gemini API
    ├── Local kubeconfig
    ├── SQLite (inframind.sqlite)
    └── Minikube / Kind
```

## 10.2 Docker Deployment

```text
Docker Host
    |
    ├── InfraMind AI Container
    │       |
    │       ├── FastAPI
    │       ├── LangGraph
    │       ├── LLM Provider
    │       └── Kubernetes API Connection
    │
    └── PostgreSQL (container or external service)
```

The container must receive Kubernetes credentials and configuration securely.

## 10.3 Kubernetes Deployment

```text
Kubernetes Cluster
    |
    ├── InfraMind AI Pod(s)
    │       |
    │       ├── FastAPI
    │       ├── LangGraph
    │       └── Kubernetes Python Client
    │
    ├── ServiceAccount
    ├── RBAC
    ├── PostgreSQL (in-cluster or managed service)
    └── Kubernetes API Server
```

When running inside Kubernetes, the application should use an appropriately scoped ServiceAccount.

Multiple replicas require PostgreSQL; SQLite must not be used with more than one replica or on ephemeral storage.

The deployment must not require the same cluster provider as the cluster being managed.

For example, an application running in an EKS cluster should not be architecturally restricted to managing only EKS clusters.

---

# 11. Configuration Management

Configuration should be centralized.

Examples:

```env
APP_ENV=development

LLM_PROVIDER=gemini
LLM_MODEL=gemini-3.5-flash-lite

KUBERNETES_CONNECTION_MODE=auto

DATABASE_URL=sqlite:///inframind.sqlite
DB_POOL_MAX_SIZE=10

QDRANT_URL=
QDRANT_API_KEY=
```

`LLM_PROVIDER`, `LLM_MODEL`, `DATABASE_URL` and `DB_POOL_MAX_SIZE` are implemented. The others are illustrative; confirm actual settings and implementation before adding them.

Requirements:

- Avoid hardcoded credentials.
- Support environment-specific configuration.
- Validate required settings during startup.
- Keep provider selection configurable.
- Keep Kubernetes connection mode configurable.
- Keep the database backend configurable through `DATABASE_URL`.
- Keep secrets out of Git.

---

# 12. Observability and Error Handling

The application should provide useful logs and diagnostics.

Important areas:

- API request failures
- LLM provider failures
- Tool execution failures
- Kubernetes authentication errors
- Kubernetes RBAC errors
- Cluster connectivity errors
- Metrics availability
- RAG retrieval failures
- Persistence failures

The application should distinguish:

- Cluster unavailable
- Authentication failure
- Authorization failure
- Resource not found
- Metrics unavailable
- LLM provider unavailable
- Retrieval service unavailable

An unavailable data source must not be represented as a healthy result or as zero usage.

Tool errors should reach the LLM as structured tool results (category, message, whether retrying may help), so the agent can explain the problem to the user and the conversation state remains valid. Unhandled exceptions inside the agent graph should be the exception, not the normal failure path.

Secondary operations (such as conversation metadata updates) should not fail a primary request that already succeeded; their failures should be logged.

---

# 13. Testing Strategy

Testing should be performed at multiple levels.

## Unit Tests

Test individual components:

- Kubernetes data transformation
- Metrics calculations
- Resource health analysis
- Configuration validation
- Prompt and state transformations
- Conversation metadata store
- Document chunking
- Retrieval filtering

## Integration Tests

Test interactions between components:

- Kubernetes connection provider
- Kubernetes Python client
- LangGraph tool execution
- Tool error handling (cluster unavailable, RBAC denied, metrics missing)
- LLM integration
- Checkpointer (SQLite and PostgreSQL)
- Qdrant retrieval

## End-to-End Tests

Test complete user workflows:

- User asks for cluster health.
- Agent invokes Kubernetes tools.
- Agent analyzes returned information.
- Agent generates a response.
- Conversation continues using the same session.
- Conversation persists across application restart.
- Conversation is listed, renamed, cleared and deleted through the API.
- Chat still answers usefully when the cluster is unavailable.

Tests should not depend exclusively on a live production cluster. Use controlled test environments and mocks where appropriate.

---

# 14. Future Enhancements

Potential future capabilities:

1. Multi-cluster management.
2. Cross-cluster health comparison.
3. Advanced RAG and document management.
4. Prometheus integration for historical metrics.
5. Intelligent anomaly detection.
6. Kubernetes troubleshooting workflows.
7. Resource optimization recommendations.
8. React-based chat interface.
9. User authentication and role-based access.
10. Controlled remediation workflows.
11. Audit logs for operational actions.
12. zMan integration.
13. Additional LLM providers.
14. Additional embedding providers.
15. Cluster-specific operational knowledge.

These are roadmap possibilities, not currently implemented capabilities.

---

# 15. Non-Negotiable Engineering Principles

1. Provider-independent Kubernetes operations.
2. Standard Kubernetes APIs wherever possible.
3. Separation of concerns between API, agent, LLM, tools and persistence.
4. No hardcoded cloud-provider assumptions in core operations.
5. Read-only Kubernetes access by default.
6. No arbitrary shell execution.
7. Evidence-based AI responses.
8. Clear distinction between live cluster data and static documentation.
9. Secure session ownership in multi-user environments.
10. Incremental implementation with tests.
11. Avoid unnecessary abstractions and premature complexity.
12. Preserve working functionality during architectural changes.
13. Database-agnostic persistence through a single `DATABASE_URL`.

---

# 16. Architecture Change Policy

This document is the long-term technical design reference.

Update it when:

- A major architectural component is introduced.
- The technology stack changes.
- Provider support changes.
- The directory architecture changes significantly.
- Security or deployment architecture changes.
- A major design decision is revised.

Do not use this document as a daily development log.

Daily implementation progress belongs in:

`docs/PROJECT_CONTINUITY.md`

---

# 17. Current Architecture Maturity

| Component | Status |
|---|---|
| FastAPI backend | Implemented |
| Kubernetes integration | Implemented |
| Provider-independent connection abstraction | Initial implementation |
| Kubernetes operational tools | Implemented |
| Tool error handling | In progress (next) |
| Metrics and resource analysis | Implemented |
| Gemini integration | Implemented |
| LangChain integration | Implemented |
| LangGraph workflow | Implemented |
| Conversation checkpointing (SQLite) | Implemented |
| Configurable persistence (`DATABASE_URL`) | Implemented; PostgreSQL untested |
| Session-aware chat API | Implemented |
| Conversation metadata | Implemented |
| Conversation management API | Implemented |
| RAG pipeline | Planned |
| Embedding integration | Planned |
| Qdrant integration | Planned |
| React UI | Planned |
| Multi-cluster support | Future |
| Controlled remediation | Future |

**Important:** Status is based on the latest known project snapshot and should be verified against the actual repository.

---

# End of Architecture Specification