from app.rag.config import RAGConfig
from app.rag.documents import chunk_document, load_documents


def test_knowledge_files_parse_and_chunk():
    documents = load_documents(RAGConfig.KNOWLEDGE_DIR)
    assert documents
    for document in documents:
        assert chunk_document(document, 2000, 200), document.source
