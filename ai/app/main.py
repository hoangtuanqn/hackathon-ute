import hmac
import os
from pathlib import Path
from typing import Any

from anthropic import Anthropic
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

# absolute path: the default search fails when uvicorn --reload spawns the app from another working directory
load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def require_internal_key(x_internal_key: str = Header(default="")):
    """Only the backend may call this server. If AI_INTERNAL_KEY is set, the header must match it."""
    key = os.getenv("AI_INTERNAL_KEY", "")
    if key and not hmac.compare_digest(x_internal_key, key):
        raise HTTPException(401, "unauthorized")


app = FastAPI()

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")


class ChatIn(BaseModel):
    message: str = Field(max_length=4000)


class AgentStepIn(BaseModel):
    system: str = Field(max_length=20_000)
    messages: list[dict[str, Any]] = Field(max_length=60)
    tools: list[dict[str, Any]] = Field(default_factory=list, max_length=20)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/chat", dependencies=[Depends(require_internal_key)])
def chat(body: ChatIn):
    # TODO: thay bằng gọi model thật (xem .agents/skills/ai-service)
    return {"reply": f"echo: {body.message}"}


@app.post("/agent/step", dependencies=[Depends(require_internal_key)])
def agent_step(body: AgentStepIn):
    """One LLM turn with tool calling. Stateless: the backend owns the loop and the tools."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise HTTPException(503, "ANTHROPIC_API_KEY is not set in ai/.env")
    try:
        r = Anthropic(timeout=25).messages.create(
            model=MODEL, max_tokens=1024,
            system=body.system, messages=body.messages, tools=body.tools,
        )
    except Exception as e:  # model/network failure -> 502 so the backend can mark the run failed
        raise HTTPException(502, f"model error: {type(e).__name__}") from e
    return {"content": [b.model_dump(exclude_none=True) for b in r.content], "stop_reason": r.stop_reason}
