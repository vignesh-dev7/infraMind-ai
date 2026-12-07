import os

from dotenv import load_dotenv
from qdrant_client import QdrantClient

load_dotenv()

url = os.getenv("QDRANT_URL", "http://localhost:6333")
api_key = os.getenv("QDRANT_API_KEY") or None

client = QdrantClient(url=url, api_key=api_key, timeout=10)

collections = client.get_collections().collections

print("Qdrant connection successful!")
print("URL:", url)
print("Collections:", [c.name for c in collections] or "none")