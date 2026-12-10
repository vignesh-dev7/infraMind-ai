"""Settings for offline tests. Set before any app module is imported."""

import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="inframind-tests-")
# TEST_DATABASE_URL runs the same tests against PostgreSQL. Use a throwaway database.
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{_tmp}/test.sqlite"
os.environ["LLM_PROVIDER"] = "gemini"
os.environ["GEMINI_API_KEY"] = "test-key-not-used"
