import json
import os

from openai import OpenAI

from app.core.config import get_required
from app.core.constants import SYSTEM_INSTRUCTIONS


def generate_reply(message: str, dashboard_context: dict) -> str:
    client = OpenAI(api_key=get_required("OPENAI_API_KEY"))
    response = client.chat.completions.create(
        model=os.getenv("OPENAI_MODEL", "gpt-4-turbo"),
        messages=[
            {
                "role": "system",
                "content": SYSTEM_INSTRUCTIONS,
            },
            {
                "role": "user",
                "content": (
                    f"Dashboard data:\n{json.dumps(dashboard_context)}"
                    f"\n\nAdmin question: {message}"
                ),
            },
        ],
    )
    reply = (response.choices[0].message.content or "").strip()
    if not reply:
        raise RuntimeError("OpenAI returned an empty response")
    return reply