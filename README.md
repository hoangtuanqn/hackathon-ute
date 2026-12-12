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
- Change DB: edit `backend/prisma/schema.prisma`, then `npm run db:push`.
- API base path: `/api/v1` (e.g. `POST /api/v1/chat`, `GET /api/v1/health`).
- Public API for customers (`x-api-key`, Team plan): `/api/v1/shield/*`; reference in `docs/api-reference.vi.md`.
- Stop DB: `npm run db:down`.
- Demo customer app for showing an email prompt-injection attack and its fix: `npm run dev:demo`, then http://localhost:4500 (needs a Team API key; see `docs/mail-lab.md`).

## Sensitive data detection

Two layers mask data before it reaches an AI model:

| Layer | Runs in | Masks |
|---|---|---|
| Patterns and checksums | `packages/shield` | phone, email, CCCD, CMND, card, secrets, database connection strings, health insurance numbers, tax code after `MST` / `mã số thuế` |
| [seal-pii](https://huggingface.co/flowops-vn/seal-pii) model (Apache-2.0) | AI server | names, addresses, bank account numbers, tax codes, hospitals and clinics; order codes are found by a rule next to it |

```bash
npm run model:pii   # download and load the model (about 1.2 GB, once). Optional: `npm run dev` also does it on first start
```

- No Hugging Face account is needed. The model is cached in `~/.cache/huggingface` and runs on this machine; text is not sent anywhere for detection.
- Wait about half a minute after `npm run dev` for the model to load. Until then, or if it fails, the playground warns and masks by patterns only, and the public API answers `503` without returning text.
- A session created with `generalize: true` also rounds amounts (`28.500.000đ` -> `~28 triệu`) and turns birth dates into ages.
- On CPU it takes about 1 second per 1,000 characters.
- Download fails with `429 Too Many Requests`: wait a few minutes and run the command again, or download the files at the top level of the [model page](https://huggingface.co/flowops-vn/seal-pii/tree/main) (not `onnx/` or `slim/`) into `ai/models/seal-pii/`.
- Already set up before this model was added: `node scripts/py.mjs -m pip install -r ai/requirements.txt`.
- `NER_MODEL_DIR=<folder>` in `ai/.env` switches to our own tagger (`ai/train`).
- Tests: `node scripts/py.mjs -m unittest discover -s ai`.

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
