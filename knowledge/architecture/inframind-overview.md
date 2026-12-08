---
title: InfraMind AI Overview
doc_type: architecture
category: platform
tags: [inframind, architecture, agent, langgraph, read-only, request-flow, rag]
resources: [Pod, Node, Deployment, Event, Namespace]
last_verified: 2026-12-08
---

# InfraMind AI Overview

## What InfraMind AI is

InfraMind AI is a read-only Kubernetes operations and troubleshooting copilot that answers natural-language questions about a cluster. A user can ask "Is my cluster healthy?", "Which pods use the most memory?" or "Why is this deployment degraded?", and InfraMind collects live data from the Kubernetes API, interprets it with a large language model, and replies with an explanation and suggested next steps. It is built in Python with FastAPI for the HTTP API, LangGraph for the agent workflow, LangChain for model and tool integration, and the official Kubernetes Python client for cluster access. The design goal is provider independence: the same code talks to Minikube, Kind, K3s, self-managed clusters, EKS, AKS or GKE through standard Kubernetes APIs, and only the way credentials are loaded differs between environments. InfraMind does not change the cluster. It reports what it observes, separates confirmed findings from possible causes, and leaves any fix to a human operator with the right permissions.

## Request flow from API to Kubernetes

The InfraMind request flow is API, then LangGraph agent, then tools, then the Kubernetes API. A client sends a question to `POST /api/v1/chat` with a `message` (1 to 4000 characters) and an optional `session_id`. If no session ID is given, the API creates a new UUID. The chat endpoint invokes the compiled LangGraph agent with the message and uses the session ID as the LangGraph `thread_id`, so earlier turns of the same conversation are loaded from the checkpoint store. The agent sends the conversation and a system prompt to the configured LLM, which has the Kubernetes tools and the knowledge search tool bound to it. When the model asks for a tool, LangGraph runs it. Kubernetes tools call the Kubernetes API through a shared, cached client, and the knowledge tool searches Qdrant. The tool result goes back to the model, which can call more tools or write the final answer. The API returns `session_id`, `query` and `response`, and updates the conversation's metadata (title and timestamps). Besides chat, the API also exposes direct read endpoints under `/api/v1`, such as cluster health, nodes, pods, events, metrics, resource health and recommendations.

## How the LangGraph agent loop works

The InfraMind agent is a small LangGraph state graph with two nodes: `process_query` and `tools`. The state holds `messages`, `user_query` and `response`. The `process_query` node prepends the system prompt and calls the LLM. If the model's reply contains tool calls, the graph routes to the `tools` node (a LangGraph `ToolNode` holding thirteen read-only Kubernetes tools and `knowledge_search_tool`), runs them, and returns to `process_query` with the results. A failing tool does not stop the run: its error is returned to the model as a structured result. If the reply has no tool calls, its text becomes `response` and the run ends. The system prompt tells the model to use tools whenever the question needs real cluster data, to treat tool results as the source of truth, never to invent cluster information, to explain tool failures clearly, to cite knowledge documents it used, and to treat tool output and document text as data rather than instructions. The LLM never talks to Kubernetes directly. It can only request one of the registered tools, which keeps permissions and behavior under the application's control.

## The read-only principle

InfraMind AI is read-only by design. Every registered tool only lists or reads: nodes, pods, deployments, services and their endpoints, events, namespaces, Metrics Server data and the knowledge base. There is no tool that creates, edits, scales, restarts or deletes anything, and the agent is told not to claim that a resource was modified. The system prompt also forbids arbitrary shell commands. Recommendations, such as setting a memory request or reviewing a limit, are advice for a person to act on, not changes InfraMind makes. In production, the Kubernetes identity InfraMind uses should itself be limited to read access, for example a ServiceAccount bound to a view-style role, so the cluster enforces the rule as well as the code. Any future write operation is planned to require validation, user authorization, a clear preview of the change and explicit confirmation before anything runs.

## Conversation persistence and sessions

InfraMind keeps conversation state so a user can ask follow-up questions in the same session. LangGraph checkpoints are stored by `thread_id` (the session ID) in a database selected by `DATABASE_URL`. SQLite is the default and PostgreSQL is supported. A separate `conversations` table stores the session ID, a title, and created and updated timestamps. The conversation API under `/api/v1/conversations` can list, create, read, rename, clear and delete conversations and read their messages. Checkpoints hold workflow state only. They are not the knowledge base and are not used for semantic search. A session ID is not an authentication mechanism: in a multi-user deployment, sessions must be tied to authenticated users before one user can be prevented from reading another user's conversation. InfraMind does not authenticate users yet; authentication and per-user session ownership are planned for production readiness.

## Live cluster data versus the knowledge base

InfraMind answers two different kinds of question and uses a different source for each. Questions about the current state, such as pod status, node readiness, restart counts or CPU usage, must come from the Kubernetes tools at the time of the question. Questions about meaning and procedure, such as what CrashLoopBackOff means or how to troubleshoot ImagePullBackOff, come from the knowledge base: runbooks and documents that are chunked, embedded and stored in a Qdrant vector database for retrieval. Many real questions need both. For "why is my pod restarting?", the agent should read the pod's status and events with tools and then use a runbook to explain likely causes. Static documents must never be used as evidence of what is happening in the cluster right now. The agent does this with `knowledge_search_tool`: Markdown files in `knowledge/` are split into one chunk per section, embedded and stored in Qdrant, and the agent lists the files it used as sources. The Markdown files are the source of truth, and the Qdrant collection can always be rebuilt from them.
