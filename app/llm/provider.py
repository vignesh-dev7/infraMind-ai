
import os

from dotenv import load_dotenv
from langchain_openai import ChatOpenAI


# Load environment variables from the project root .env file
load_dotenv()

def get_llm():
    """
    Initialize and return the OpenAI language model.
    """

    api_key = os.getenv("OPENAI_API_KEY")

    if not api_key:
        raise ValueError(
            "OPENAI_API_KEY is missing. Please configure it in the .env file."
        )

    model = ChatOpenAI(
        model="gpt-4o-mini",
        temperature=0,
        api_key=api_key,
    )

    return model
