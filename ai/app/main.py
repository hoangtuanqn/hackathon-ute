import json
import os
import re
from typing import Any

from anthropic import Anthropic
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

load_dotenv()
app = FastAPI()

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")
VALID_EFFECTS = {"read", "write", "external", "financial"}

INTENT_SYSTEM_PROMPT = (
    "You are a security intent classifier for an enterprise AI assistant. "
    "Classify the user's Turn-0 request into strict JSON only (no markdown, no explanation): "
    '{"declared_intent": "<short Vietnamese summary>", "allowed_effects": ["read", ...]}. '
    'Valid values for allowed_effects: "read", "write", "external", "financial". '
    'Always include "read". '
    'Only include "external" if the user explicitly asks to send, reply, forward, or notify someone externally. '
    'Only include "financial" if the user explicitly asks to refund, transfer, or pay. '
    'Only include "write" if the user explicitly asks to update, create, save, or delete records.'
)


class ChatIn(BaseModel):
    message: str


class IntentIn(BaseModel):
    prompt: str = Field(max_length=10_000)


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


@app.post("/intent/classify")
def classify_intent(body: IntentIn):
    """Turn-0 intent classification on masked prompt text for OWASP ASI01 Intent Capsule."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise HTTPException(503, "ANTHROPIC_API_KEY is not set in ai/.env")
    try:
        r = Anthropic(timeout=15).messages.create(
            model=MODEL,
            max_tokens=150,
            temperature=0,
            system=INTENT_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": body.prompt}],
        )
        raw = "".join(getattr(b, "text", "") for b in r.content).strip()
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE | re.DOTALL).strip()
        data = json.loads(cleaned)
        effects = [e for e in data.get("allowed_effects", []) if isinstance(e, str) and e in VALID_EFFECTS]
        if "read" not in effects:
            effects.insert(0, "read")
        declared = str(data.get("declared_intent") or "user_request").strip()[:120]
        return {"declaredIntent": declared, "allowedEffects": list(dict.fromkeys(effects))}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(502, f"intent classify error: {type(e).__name__}") from e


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
    usage = getattr(r, "usage", None)
    return {
        "content": [b.model_dump(exclude_none=True) for b in r.content],
        "stop_reason": r.stop_reason,
        "usage": {
            "input_tokens": getattr(usage, "input_tokens", 0) if usage else 0,
            "output_tokens": getattr(usage, "output_tokens", 0) if usage else 0,
        },
    }
