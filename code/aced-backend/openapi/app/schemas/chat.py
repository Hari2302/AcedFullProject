from pydantic import BaseModel, Field

from app.core.constants import QUICK_SUGGESTIONS


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2_000)


class ChatResponse(BaseModel):
    reply: str
    suggestions: list[str] = QUICK_SUGGESTIONS
    provider: str = "openai"