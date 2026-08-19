import logging
from typing import Any

import jwt
from fastapi import Header, HTTPException

from app.core.config import get_required

logger = logging.getLogger(__name__)


def get_current_admin(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Validate the JWT produced by the existing Node login API."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization token is required")

    try:
        user = jwt.decode(
            authorization.removeprefix("Bearer "),
            get_required("JWT_SECRET"),
            algorithms=["HS256"],
        )
    except jwt.ExpiredSignatureError as error:
        logger.warning("Chatbot rejected an expired JWT")
        raise HTTPException(status_code=401, detail="Login token expired. Please log out and log in again.") from error
    except jwt.InvalidSignatureError as error:
        logger.warning("Chatbot rejected a JWT because its signature does not match JWT_SECRET")
        raise HTTPException(status_code=401, detail="Login token signature is invalid. Restart Node, Python, then log in again.") from error
    except (jwt.PyJWTError, RuntimeError) as error:
        logger.warning("Chatbot rejected JWT: %s", type(error).__name__)
        raise HTTPException(status_code=401, detail="Invalid login token. Please log out and log in again.") from error

    if str(user.get("role", "")).strip().lower() not in {"admin", "superadmin"}:
        raise HTTPException(status_code=403, detail="Only admin users can access the chatbot")

    return user