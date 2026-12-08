"""
Knowledge tool test (Phase 5, Step 1).

Needs Qdrant running and the knowledge base ingested.
Run: python test_knowledge_tool.py
"""

import json

from app.tools.knowledge.ai_tools import knowledge_search_tool

print("=== Tool schema seen by the LLM ===")
print(json.dumps(knowledge_search_tool.args, indent=2))

print("\n=== Relevant question ===")
r = knowledge_search_tool.invoke({"query": "pod keeps restarting"})
print(f"found={r['found']}")
for item in r["results"]:
    print(f"  {item['score']:.3f}  {item['source']} > {item['section']}")
assert r["found"] > 0
assert r["results"][0]["source"] == "runbooks/crashloopbackoff.md"

print("\n=== Unrelated question (below min_score) ===")
r = knowledge_search_tool.invoke({"query": "What is a good recipe for pancakes?"})
print(r)
assert r["found"] == 0

print("\n=== doc_type filter ===")
r = knowledge_search_tool.invoke(
    {"query": "What runs in this cluster?", "doc_type": "environment"}
)
assert r["found"] > 0
assert all(item["doc_type"] == "environment" for item in r["results"])
print(f"found={r['found']}, all environment: OK")

print("\n=== Invalid doc_type ===")
r = knowledge_search_tool.invoke({"query": "pods", "doc_type": "blog"})
print(r)
assert r["error"] and r["category"] == "invalid_input"

print("\nAll knowledge tool checks passed")