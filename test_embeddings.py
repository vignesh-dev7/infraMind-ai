import math

from app.rag.config import RAGConfig
from app.rag.embeddings import get_embedding_info, get_embeddings


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    return dot / (norm_a * norm_b)


embeddings = get_embeddings()
print("Embedding model:", get_embedding_info())

query = "Why does my pod keep restarting?"

documents = [
    "CrashLoopBackOff means a container starts, crashes, and Kubernetes "
    "keeps restarting it with increasing back-off delays.",
    "A Service of type ClusterIP exposes a set of pods on an internal "
    "virtual IP inside the cluster.",
    "ImagePullBackOff means the kubelet cannot pull the container image, "
    "often due to a wrong image name or missing registry credentials.",
]

query_vector = embeddings.embed_query(query)
document_vectors = embeddings.embed_documents(documents)

dims = RAGConfig.EMBEDDING_DIMENSIONS
assert len(query_vector) == dims, f"query vector has {len(query_vector)} dims, expected {dims}"
assert all(len(v) == dims for v in document_vectors), "document vector size mismatch"
print(f"Vector size: {dims}: OK")

scores = [cosine(query_vector, v) for v in document_vectors]

print(f"\nQuery: {query}")
for score, text in sorted(zip(scores, documents), reverse=True):
    print(f"  {score:.3f}  {text[:70]}...")

assert scores[0] == max(scores), "CrashLoopBackOff text should be the closest match"
print("\nClosest match is CrashLoopBackOff: OK")
print("All embedding checks passed.")