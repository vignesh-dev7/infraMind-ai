---
title: InfraMind Configuration
doc_type: architecture
category: platform
tags: [inframind, configuration, environment-variables, llm, persistence, kubeconfig, qdrant, rag, embeddings]
resources: [ServiceAccount]
last_verified: 2026-12-10
---

# InfraMind Configuration

## Where InfraMind configuration comes from

InfraMind AI is configured with environment variables, which are loaded from a `.env` file in the project root through `python-dotenv` when the app starts. The repository contains a template, `.env.example`, that lists every variable with an empty or default value. A new machine starts with `cp .env.example .env` and then fills in the secrets. The names and defaults in this document come from the application code: `app/llm/config.py`, `app/persistence/database.py`, `app/tools/kubernetes/connection.py` and `app/rag/config.py`. Secret values, such as API keys and database passwords, must never be committed to Git, written into documents or printed in logs. In local development they live only in the untracked `.env` file, and the template keeps them empty. In Docker or Kubernetes they should come from a secret-management mechanism, for example a Kubernetes Secret mounted as environment variables. Changing a variable requires restarting InfraMind, because the values are read once at startup and the clients are created once and then reused.

## LLM settings

InfraMind's LLM settings choose the language model provider and model the agent uses. `LLM_PROVIDER` selects the provider and defaults to `gemini`. Only `gemini` is implemented. The values `openai`, `anthropic` and `ollama` are recognized but fail with "not implemented yet", and any other value fails as unsupported. `LLM_MODEL` sets the model name; the code default is `gemini-2.5-flash`, and the value in `.env` overrides it. `GEMINI_API_KEY` has no default and is required when the provider is `gemini`. `LLM_TIMEOUT_SECONDS` (default `60`) limits how long one model call may take, and `LLM_MAX_RETRIES` (default `2`) sets how many times a failed call is retried. When the provider still fails, for example with "model is experiencing high demand", the chat endpoint returns HTTP 503 instead of hanging. `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` and `OLLAMA_BASE_URL` (default `http://localhost:11434`) are read for future providers. The model is asked for temperature 0, although some models use fixed sampling and ignore it. Any provider used must support tool calling.

## Persistence settings

InfraMind's persistence settings control where conversation checkpoints and conversation metadata are stored. `DATABASE_URL` selects the database for both. When it is empty, InfraMind uses a SQLite file named `inframind.sqlite` in the project root. Supported backends are SQLite and PostgreSQL. A `postgres://` URL is accepted and rewritten to `postgresql://`, and PostgreSQL connections use the psycopg 3 driver. Any other backend fails at startup as unsupported. SQLite runs in WAL mode so reads and writes can happen together, and an in-memory SQLite database is rejected because checkpoints need a file. `DB_POOL_MAX_SIZE` sets the maximum PostgreSQL connection pool size and defaults to `10`. A PostgreSQL URL contains a password, so it is a secret and must be handled like an API key.

## Kubernetes connection settings

InfraMind's Kubernetes connection settings decide how the app loads cluster credentials and how long it waits for the API server. `KUBERNETES_CONNECTION_MODE` defaults to `auto` and accepts three values. `incluster` uses the ServiceAccount token that Kubernetes mounts into the InfraMind pod. `kubeconfig` loads the file named by `KUBECONFIG`, or `~/.kube/config`; each context is a selectable cluster, and `KUBERNETES_CLUSTERS` limits the list. `auto` uses the in-cluster configuration inside a pod and the kubeconfig elsewhere. Any other value fails with "Invalid KUBERNETES_CONNECTION_MODE". `KUBERNETES_CONNECT_TIMEOUT` (default `5` seconds) and `KUBERNETES_READ_TIMEOUT` (default `30` seconds) apply to every API call, and `KUBERNETES_MAX_RETRIES` (default `1`) limits retries, so an unreachable API server fails fast with `cluster_unavailable`. The identity should only have read access, such as a ServiceAccount bound to the `view` ClusterRole plus read access to nodes and `metrics.k8s.io`. The cluster then refuses changes even if a bug tried to make one.

## Qdrant and embedding settings

InfraMind's Qdrant and embedding settings configure where knowledge chunks are stored and how text becomes vectors. `QDRANT_URL` defaults to `http://localhost:6333`, the local Qdrant started by `docker compose up -d qdrant`. `QDRANT_API_KEY` is empty for local Qdrant and is required for Qdrant Cloud. `QDRANT_COLLECTION` defaults to `inframind_knowledge`, and `QDRANT_TIMEOUT_SECONDS` defaults to `10`. `EMBEDDING_PROVIDER` defaults to `gemini` and is independent of `LLM_PROVIDER`, so the chat model can change without re-embedding anything. `EMBEDDING_MODEL` defaults to `gemini-embedding-001` and `EMBEDDING_DIMENSIONS` to `768`. Gemini embeddings use `GEMINI_API_KEY`. The provider and model are stored with every chunk, and the collection is checked before ingestion and on the first search after startup. If they do not match the configuration, ingestion and search stop with an embedding mismatch error, because vectors from different models cannot be compared. The fix is `python -m app.rag.ingest --rebuild`. `QDRANT_API_KEY` is a secret.

## Knowledge ingestion and retrieval settings

InfraMind's ingestion and retrieval settings control how documents are split and how many results the agent receives. `KNOWLEDGE_DIR` defaults to the `knowledge/` folder in the project root, where Markdown files with YAML front matter live. `RAG_CHUNK_SIZE` and `RAG_CHUNK_OVERLAP` are measured in characters; the template sets `2000` and `200`, because each `## ` section becomes one chunk and only longer sections are split. `RAG_TOP_K` (default `4`) is the number of chunks returned per search. `RAG_MIN_SCORE` (default `0.60`) is the lowest cosine similarity accepted. In testing, matching runbooks scored about 0.65 to 0.80 and unrelated questions about 0.47, so results below the threshold are dropped and the agent reports that no documentation matched. Ingestion is incremental: `python -m app.rag.ingest` only embeds new or changed files. Changing any `EMBEDDING_*` or `RAG_CHUNK_*` setting requires `--rebuild`. `KNOWLEDGE_UPLOAD_ENABLED` (default `false`) allows uploading documents from the web app into `KNOWLEDGE_UPLOAD_DIR`. `LOG_LEVEL` sets log detail.
