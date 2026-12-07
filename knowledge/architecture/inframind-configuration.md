---
title: InfraMind Configuration
doc_type: architecture
category: platform
tags: [inframind, configuration, environment-variables, llm, persistence, kubeconfig]
resources: [ServiceAccount]
last_verified: 2026-12-07
---

# InfraMind Configuration

## Where InfraMind configuration comes from

InfraMind AI is configured with environment variables, which are loaded from a `.env` file in the project root through `python-dotenv` when the app starts. The variable names and defaults in this document were taken from the application code (`app/llm/config.py`, `app/persistence/database.py` and `app/tools/kubernetes/connection.py`), because the repository snapshot used to write it had no `.env.example` file. TODO: confirm with team that `.env.example` matches this list once it is added. Secret values, such as API keys and database passwords, must never be committed to Git, written into documents or printed in logs. In local development they live in the untracked `.env` file. In Docker or Kubernetes they should come from a secret-management mechanism, for example a Kubernetes Secret mounted as environment variables. Changing a variable requires restarting InfraMind, because the values are read once at startup and the Kubernetes clients are created once and then reused.

## LLM settings

InfraMind's LLM settings choose the language model provider and model the agent uses. `LLM_PROVIDER` selects the provider and defaults to `gemini`. Only `gemini` is implemented. The values `openai`, `anthropic` and `ollama` are recognized but fail at startup with "not implemented yet", and any other value fails as unsupported. `LLM_MODEL` sets the model name and defaults to `gemini-2.5-flash`. `GEMINI_API_KEY` has no default and is required when the provider is `gemini`. If it is missing, startup fails with "GEMINI_API_KEY is missing." `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` are read for future providers and have no default. `OLLAMA_BASE_URL` is read for a future local Ollama provider and defaults to `http://localhost:11434`. The model runs with temperature 0, so the same question and the same cluster data give stable answers. Because the agent binds tools to the model, any provider used must support tool calling.

## Persistence settings

InfraMind's persistence settings control where conversation checkpoints and conversation metadata are stored. `DATABASE_URL` selects the database for both. When it is empty, InfraMind uses a SQLite file named `inframind.sqlite` in the project root. Supported backends are SQLite and PostgreSQL. A `postgres://` URL is accepted and rewritten to `postgresql://`, and PostgreSQL connections use the psycopg 3 driver. PostgreSQL also needs the extra packages `langgraph-checkpoint-postgres`, `psycopg[binary]` and `psycopg-pool`. Any other backend fails at startup as unsupported. SQLite runs in WAL mode so reads and writes can happen together, and an in-memory SQLite database is rejected because checkpoints need a file. `DB_POOL_MAX_SIZE` sets the maximum PostgreSQL connection pool size and defaults to `10`. A PostgreSQL URL contains a password, so it is a secret and must be handled like an API key.

## Kubernetes connection settings

InfraMind's Kubernetes connection setting decides how the app loads cluster credentials. `KUBERNETES_CONNECTION_MODE` defaults to `auto` and accepts three values. `incluster` uses the ServiceAccount token that Kubernetes mounts into the InfraMind pod and is the right choice when InfraMind runs inside the cluster it monitors. `kubeconfig` loads a kubeconfig file. The Kubernetes Python client reads the path from the standard `KUBECONFIG` variable, or uses `~/.kube/config` when it is not set, together with that file's current context. `auto` tries the in-cluster configuration first and falls back to the kubeconfig. Any other value fails with "Invalid KUBERNETES_CONNECTION_MODE". With either method, the identity should only have read access, such as a ServiceAccount bound to a view-style ClusterRole plus read access to nodes and `metrics.k8s.io`. The cluster then refuses changes even if a bug tried to make one.

## Qdrant and RAG settings

InfraMind's Qdrant and retrieval settings configure the knowledge base used to answer how-to and troubleshooting questions. The architecture document lists `QDRANT_URL` and `QDRANT_API_KEY` as example names for the Qdrant connection, and says the embedding model must be configurable and the same for document ingestion and for queries. The repository snapshot used for this document did not contain any Qdrant, embedding or retrieval code, so the actual variable names, defaults, collection name, embedding model, chunk size and number of retrieved chunks could not be verified. TODO: confirm with team the final list of Qdrant and RAG variables and their defaults from `.env.example`. Whatever the final names are, `QDRANT_API_KEY` and any embedding-provider key are secrets. Changing the embedding model also means re-embedding every document already stored, because vectors from different models cannot be compared.
