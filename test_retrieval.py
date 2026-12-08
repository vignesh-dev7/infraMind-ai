"""
Retrieval test (Phase 4, Step 6).

Needs Qdrant running and the knowledge base ingested:
  docker compose up -d qdrant
  python -m app.rag.ingest

Run: python test_retrieval.py
"""

import sys

from app.rag.retriever import search_knowledge

# (question, runbook that should rank first)
CASES = [
    ("Why does my pod keep restarting?", "runbooks/crashloopbackoff.md"),
    ("Container was killed with exit code 137", "runbooks/oomkilled.md"),
    ("Pod is stuck in Pending and never gets scheduled", "runbooks/pod-pending.md"),
    ("ErrImagePull when pulling from a private registry", "runbooks/imagepullbackoff.md"),
    ("A node shows NotReady status", "runbooks/node-not-ready.md"),
    ("My service has no endpoints", "runbooks/service-no-endpoints.md"),
    ("kubectl top says metrics are not available", "runbooks/metrics-unavailable.md"),
    ("forbidden: User cannot list pods in the namespace", "runbooks/rbac-forbidden.md"),
    ("Pods were evicted because the node ran low on disk", "runbooks/pod-evicted.md"),
    ("Readiness probe keeps failing", "runbooks/probe-failures.md"),
]


def show(results):
    for r in results:
        print(f"    {r['score']:.3f}  {r['source']} > {r['section']}")


failures = 0

print("=== Questions -> expected runbook ===")
for question, expected in CASES:
    results = search_knowledge(question, top_k=4)
    sources = [r["source"] for r in results]

    if sources and sources[0] == expected:
        status = "OK"
    elif expected in sources:
        status = f"WEAK (rank {sources.index(expected) + 1})"
    else:
        status = "FAIL"
        failures += 1

    print(f"\n[{status}] {question}")
    show(results)

print("\n=== Filter: doc_type=environment ===")
results = search_knowledge("What workloads run in this cluster?", doc_type="environment")
show(results)
assert results, "no environment results"
assert all(r["doc_type"] == "environment" for r in results), "filter leaked other doc types"
print("  filter OK")

print("\n=== Filter: tags=['memory'] ===")
results = search_knowledge("container restarts", tags=["memory"])
show(results)
assert results, "no results for tag 'memory'"
assert all("memory" in (r["tags"] or []) for r in results), "tag filter leaked"
print("  filter OK")

print("\n=== Unrelated question (use these scores to pick min_score) ===")
show(search_knowledge("What is a good recipe for pancakes?"))

print(f"\n{len(CASES) - failures}/{len(CASES)} questions found their runbook in the top 4")
sys.exit(1 if failures else 0)