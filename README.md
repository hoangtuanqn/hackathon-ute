# Hackathon

AI education app. `frontend` (React) -> `backend` (Express) -> `ai` (FastAPI), plus MySQL/Redis in Docker.

## Quick start (humans and AI agents: follow these steps exactly)

Prerequisites: **Node.js LTS**, **Python 3.11+**, **Docker Desktop (running)**, Git.

```bash
npm run setup   # checks prerequisites, creates .env files, installs everything, starts DB, syncs schema
npm run dev     # starts Docker services + frontend :5173, backend :4000, AI :8000
```

- If `setup` prints `MISSING: <tool>`, install that tool, then re-run `npm run setup`.
- Never hand-write `.env`: `setup` copies `backend/.env.example` and `ai/.env.example`. Put AI provider keys in `ai/.env`.
- URLs: app http://localhost:5173 - API docs http://localhost:8000/docs - phpMyAdmin http://localhost:8080
- Names, addresses, account numbers and order codes are detected by [seal-pii](https://huggingface.co/flowops-vn/seal-pii) inside the AI server. The first start downloads it (about 1.2 GB) into the Hugging Face cache; until then masking falls back to patterns. Tests: `node scripts/py.mjs -m unittest discover -s ai`.
- Change DB: edit `backend/prisma/schema.prisma`, then `npm run db:push`.
- API base path: `/api/v1` (e.g. `POST /api/v1/chat`, `GET /api/v1/health`).
- Public API for customers (`x-api-key`, Team plan): `/api/v1/shield/*` and `/api/v1/guard/proxy/:apiId/*`; reference in `docs/api-reference.vi.md`.
- Stop DB: `npm run db:down`.

## Structure

```
frontend/  React + Vite + TS   (src: api-requests, components/ui, constants, features, hooks, layout, lib, pages, store, styles, types, utils)
backend/   Express 5 + TS      (src: configs, constants, controllers, middlewares, routes, services, repositories, schemas, rules, utils)
ai/        Python FastAPI      (app/main.py)
.agents/skills/                skills for every AI tool (source of truth) -> `npm run sync-skills`
```

## AI tools (Claude Code, Antigravity, ...)

- Read `AGENTS.md` first. Skills live in `.agents/skills/`; `npm run sync-skills` copies them to `.claude/skills` (Claude Code); Antigravity and Gemini CLI read `.agents/skills` directly.
- **CodeGraph** (code index for faster, cheaper code search) is installed and initialized by `npm run setup`. Manual: `npm i -g @colbymchenry/codegraph && codegraph init -y`.
- **200Lab AI Tutor MCP** is preconfigured in `.mcp.json`. In Claude Code: approve it when prompted, then `/mcp` -> `200lab-ai-tutor` -> Authenticate (sign in with your own 200Lab account). Other tools (Antigravity, ...) must add the same URL in their own MCP settings: `https://mcp.200lab.io/mcp/learner`.
