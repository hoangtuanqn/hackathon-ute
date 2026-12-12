import os
from typing import Any

from anthropic import Anthropic
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

load_dotenv()
app = FastAPI()

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")


class ChatIn(BaseModel):
    message: str


class AgentStepIn(BaseModel):
    system: str = Field(max_length=20_000)
    messages: list[dict[str, Any]] = Field(max_length=60)
    tools: list[dict[str, Any]] = Field(default_factory=list, max_length=20)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/chat")
def chat(body: ChatIn):
    # TODO: thay bằng gọi model thật (xem .agents/skills/ai-service)
    return {"reply": f"echo: {body.message}"}


@app.post("/agent/step")
def agent_step(body: AgentStepIn):
    """One LLM turn with tool calling. Stateless: the backend owns the loop and the tools."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise HTTPException(503, "ANTHROPIC_API_KEY is not set in ai/.env")
    try:
        r = Anthropic(timeout=25).messages.create(
            model=MODEL, max_tokens=1024, temperature=0,
            system=body.system, messages=body.messages, tools=body.tools,
        )
    except Exception as e:  # model/network failure -> 502 so the backend can mark the run failed
        raise HTTPException(502, f"model error: {type(e).__name__}") from e
    return {"content": [b.model_dump(exclude_none=True) for b in r.content], "stop_reason": r.stop_reason}
