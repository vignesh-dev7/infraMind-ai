
import os
from dotenv import load_dotenv

load_dotenv()


class LLMConfig:
    """Central configuration for supported LLM providers."""

    PROVIDER = os.getenv("LLM_PROVIDER", "gemini").lower()
    MODEL = os.getenv("LLM_MODEL", "gemini-2.5-flash")

    API_KEYS = {
        "gemini": os.getenv("GEMINI_API_KEY"),
        "openai": os.getenv("OPENAI_API_KEY"),
        "anthropic": os.getenv("ANTHROPIC_API_KEY"),
    }

    OLLAMA_BASE_URL = os.getenv(
        "OLLAMA_BASE_URL",
        "http://localhost:11434"
    )
