
from langchain_google_genai import ChatGoogleGenerativeAI

from app.llm.config import LLMConfig


def get_llm():
    """
    Initialize an LLM based on the configured provider.
    """

    provider = LLMConfig.PROVIDER
    model = LLMConfig.MODEL

    if provider == "gemini":
        api_key = LLMConfig.API_KEYS.get("gemini")

        if not api_key:
            raise ValueError("GEMINI_API_KEY is missing.")

        return ChatGoogleGenerativeAI(
            model=model,
            google_api_key=api_key,
            temperature=0,
            timeout=LLMConfig.TIMEOUT_SECONDS,
            max_retries=LLMConfig.MAX_RETRIES,
        )

    elif provider == "openai":
        raise NotImplementedError(
            "OpenAI provider integration is not implemented yet."
        )

    elif provider == "anthropic":
        raise NotImplementedError(
            "Anthropic provider integration is not implemented yet."
        )

    elif provider == "ollama":
        raise NotImplementedError(
            "Ollama provider integration is not implemented yet."
        )

    else:
        raise ValueError(
            f"Unsupported LLM provider: {provider}"
        )
