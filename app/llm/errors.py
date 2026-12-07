class LLMProviderError(Exception):
    """
    Raised when the LLM provider call fails (unreachable, invalid API key,
    quota exceeded, provider server error).

    Provider-independent: the API layer handles this one type no matter
    which LLM provider is configured.
    """