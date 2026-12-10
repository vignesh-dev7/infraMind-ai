import os
import time

import pytest

from app.persistence.conversation_store import (
    DEFAULT_TITLE,
    ConversationExistsError,
    ConversationStore,
)


@pytest.fixture
def store(tmp_path):
    url = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{tmp_path / 'store.sqlite'}"
    store = ConversationStore(url)
    for conversation in store.list_conversations(limit=1000):
        store.delete(conversation["session_id"])
    yield store
    store._engine.dispose()


def test_create_and_duplicate(store):
    assert store.create("s1")["title"] == DEFAULT_TITLE
    with pytest.raises(ConversationExistsError):
        store.create("s1")


def test_touch_sets_title_once_and_orders_newest_first(store):
    store.create("s1")
    time.sleep(0.01)
    created = store.touch("s2", "Why is my   payment-service pod restarting again and again in production?")
    assert created["title"].startswith("Why is my payment-service pod")
    assert len(created["title"]) <= 60
    time.sleep(0.01)
    assert store.touch("s1", "Check cluster health")["title"] == "Check cluster health"
    assert store.touch("s1", "Something else")["title"] == "Check cluster health"
    assert [c["session_id"] for c in store.list_conversations()] == ["s1", "s2"]


def test_rename_and_delete(store):
    store.create("s1")
    assert store.rename("s1", "New name")["title"] == "New name"
    assert store.rename("missing", "x") is None
    assert store.delete("s1") is True
    assert store.delete("s1") is False
    assert store.count() == 0
