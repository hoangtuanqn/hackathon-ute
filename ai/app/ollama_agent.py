"""One agent turn on Ollama, speaking the same message blocks as the Anthropic path so the backend does not change."""

import json
import urllib.request
import uuid
from typing import Any


def to_ollama(system: str, messages: list[dict[str, Any]], tools: list[dict[str, Any]], model: str) -> dict:
    out: list[dict[str, Any]] = [{"role": "system", "content": system}]
    names: dict[str, str] = {}  # tool_use id -> tool name
    for message in messages:
        content = message["content"]
        if isinstance(content, str):
            out.append({"role": message["role"], "content": content})
            continue
        text = "\n".join(b["text"] for b in content if b["type"] == "text")
        calls = [b for b in content if b["type"] == "tool_use"]
        results = [b for b in content if b["type"] == "tool_result"]
        names.update({c["id"]: c["name"] for c in calls})
        if text or calls:
            entry: dict[str, Any] = {"role": message["role"], "content": text}
            if calls:
                entry["tool_calls"] = [{"function": {"name": c["name"], "arguments": c["input"]}} for c in calls]
            out.append(entry)
        out.extend({"role": "tool", "tool_name": names.get(r["tool_use_id"], ""), "content": r["content"]} for r in results)
    return {
        "model": model, "stream": False, "think": False, "keep_alive": "30m",
        "options": {"temperature": 0, "num_ctx": 8192, "num_predict": 1024},
        "messages": out,
        "tools": [{"type": "function", "function": {"name": t["name"], "description": t.get("description", ""), "parameters": t["input_schema"]}} for t in tools],
    }


def from_ollama(reply: dict) -> dict:
    message = reply["message"]
    content: list[dict[str, Any]] = []
    if message.get("content"):
        content.append({"type": "text", "text": message["content"]})
    for call in message.get("tool_calls") or []:
        args = call["function"].get("arguments") or {}
        if not isinstance(args, dict):
            raise ValueError("tool arguments are not an object")
        content.append({"type": "tool_use", "id": f"ollama_{uuid.uuid4().hex}", "name": call["function"]["name"], "input": args})
    usage = {"input_tokens": reply.get("prompt_eval_count", 0), "output_tokens": reply.get("eval_count", 0)}
    return {"content": content, "stop_reason": "tool_use" if message.get("tool_calls") else "end_turn", "usage": usage}


def step(url: str, model: str, system: str, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict:
    req = urllib.request.Request(
        f"{url.rstrip('/')}/api/chat", json.dumps(to_ollama(system, messages, tools, model)).encode(),
        {"Content-Type": "application/json", "User-Agent": "bithawk-ai"},
    )
    # under the 100s a Cloudflare tunnel allows for one request
    with urllib.request.urlopen(req, timeout=90) as r:
        return from_ollama(json.load(r))


def classify_intent(url: str, model: str, system: str, prompt: str) -> str:
    payload = {
        "model": model,
        "stream": False,
        "think": False,
        "format": "json",
        "keep_alive": "30m",
        "options": {"temperature": 0, "num_predict": 150},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
    }
    req = urllib.request.Request(
        f"{url.rstrip('/')}/api/chat",
        json.dumps(payload).encode(),
        {"Content-Type": "application/json", "User-Agent": "bithawk-ai"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        reply = json.load(r)
    return str((reply.get("message") or {}).get("content") or "").strip()
