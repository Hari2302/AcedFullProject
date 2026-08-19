import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.constants import QUICK_SUGGESTIONS
from app.core.security import get_current_admin
from app.db.dashboard_repository import get_dashboard_context
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.openai_service import generate_reply

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["chatbot"])


@router.post("", response_model=ChatResponse)
def chat(
    payload: ChatRequest,
    _: dict[str, Any] = Depends(get_current_admin),
) -> ChatResponse:
    try:
        context = get_dashboard_context()
        reply = generate_reply(payload.message.strip(), context)
    except Exception as error:
        error_msg = str(error)
        logger.error(f"Chat endpoint error: {error_msg}", exc_info=True)
        raise HTTPException(
            status_code=503,
            detail=f"The AI chatbot is temporarily unavailable: {error_msg}",
        ) from error

    return ChatResponse(reply=reply, suggestions=QUICK_SUGGESTIONS)