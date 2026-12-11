---
name: ai-service
description: Use when working in the ai/ folder (Python FastAPI) or calling an LLM/model: prompts, streaming, RAG, generating quizzes or explanations for an education app.
---

# AI server

- Run: `npm run dev:ai` (port 8000). Auto docs: http://localhost:8000/docs
- Add dependencies to `ai/requirements.txt`, then `ai/.venv/Scripts/pip install -r ai/requirements.txt`.
- Keep prompts as separate constants in `ai/app/`; return JSON matching a pydantic schema so the backend can consume it easily.
- For demos, always provide a fallback (canned answer) if the model errors or times out.
