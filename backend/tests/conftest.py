"""Settings for offline tests. Set before any app module is imported."""

import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="inframind-tests-")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.sqlite"
os.environ["LLM_PROVIDER"] = "gemini"
os.environ["GEMINI_API_KEY"] = "test-key-not-used"
