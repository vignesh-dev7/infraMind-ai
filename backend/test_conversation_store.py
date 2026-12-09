import tempfile
import time
from pathlib import Path

from app.persistence.conversation_store import (
    DEFAULT_TITLE,
    ConversationExistsError,
    ConversationStore,
)

with tempfile.TemporaryDirectory() as tmp:
    store = ConversationStore(f"sqlite:///{Path(tmp) / 'test.sqlite'}")

    # Create
    c1 = store.create("s1")
    assert c1["title"] == DEFAULT_TITLE
    try:
        store.create("s1")
        raise AssertionError("Duplicate create should fail")
    except ConversationExistsError:
        pass
    print("create: OK")

    # Touch an unknown session -> auto-created with a truncated title
    time.sleep(0.01)
    long_msg = "Why is my   payment-service pod restarting again and again in the production namespace?"
    c2 = store.touch("s2", long_msg)
    assert c2["title"].startswith("Why is my payment-service pod")
    assert len(c2["title"]) <= 60
    print("touch (new):", c2["title"])

    # Touch an existing session with the default title -> title replaced
    time.sleep(0.01)
    c1 = store.touch("s1", "Check cluster health")
    assert c1["title"] == "Check cluster health"
    assert c1["updated_at"] > c1["created_at"]
    print("touch (existing):", c1["title"])

    # Touch again -> title must NOT change
    c1 = store.touch("s1", "Something else")
    assert c1["title"] == "Check cluster health"
    print("touch (keeps title): OK")

    # List is newest first
    ids = [c["session_id"] for c in store.list_conversations()]
    assert ids == ["s1", "s2"], ids
    assert store.count() == 2
    print("list:", ids)

    # Rename
    assert store.rename("s2", "Payment pod restarts")["title"] == "Payment pod restarts"
    assert store.rename("missing", "x") is None
    print("rename: OK")

    # Delete
    assert store.delete("s2") is True
    assert store.delete("s2") is False
    assert store.get("s2") is None
    assert store.count() == 1
    print("delete: OK")

    store._engine.dispose()

print("\nAll conversation store checks passed.")
