import os
from pathlib import Path

from dotenv import load_dotenv

# Always load openapi/.env, even if Uvicorn is started from another folder.
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_FILE)


def get_required(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"{name} is not configured")
    return value


def get_cors_origins() -> list[str]:
    return [
        origin.strip()
        for origin in os.getenv("CHATBOT_CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]