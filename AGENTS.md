# Hackathon project

AI application (education). Monorepo with 3 parts: `frontend` -> `backend` -> `ai`; the backend also talks to MySQL.

- `frontend/` React + Vite + TS (dev :5173, `/api` proxied to :4000, alias `@` = `src`). Folders: api-requests, components/ui, constants, features (redux slices), hooks, layout, lib, pages, store, styles, types, utils.
- `backend/` Express 5 + TS (:4000) + Prisma (MySQL). Flow: routes -> controllers -> services -> repositories. Validation: `rules/requests` (zod) + `utils/validation.ts`. Call the AI server only via `services/ai.service.ts`. DB client: `configs/prisma.ts`.
- `ai/` Python FastAPI (:8000). The only place that talks to AI models.
- `mail-lab/` Express 5 + TS (:4500), demo only: a fake customer app (AI email assistant) that protects itself with BitHawk Shield through the public API `/api/v1/shield/*`. Start with `npm run dev:demo`; see `docs/mail-lab.md`. It reaches models only through the AI server.
- Docker: MySQL :3306, phpMyAdmin :8080, Redis :6379.

## Setup (if the project is freshly cloned or something is missing)
Read `README.md` and run `npm run setup` (it reports missing tools such as Node, Python, Docker; install them, then re-run). Then `npm run dev` starts Docker, DB and all 3 servers.

## CodeGraph
If a `.codegraph/` directory exists, use `codegraph_explore` (MCP) or `codegraph explore "<symbols or question>"` before grep/find to locate and understand code. If missing, run `codegraph init -y` (install with `npm i -g @colbymchenry/codegraph`).

## 200Lab AI Tutor MCP
`.mcp.json` registers `200lab-ai-tutor` (https://mcp.200lab.io/mcp/learner). Each person must approve it once and sign in with their own 200Lab account via `/mcp` -> Authenticate. Read its `ai_tutor` rules first before using it for courses, roadmaps, mentoring or project problems. Never store tokens in the repo.

## Rules
- 100% TypeScript in FE/BE, no `any`. Validate all backend input with zod.
- All REST endpoints live under `/api/v1/...` (mounted in `backend/src/index.ts`; routers register in `routes/root.routes.ts`). Breaking changes go to a new `v2`.
- The frontend never calls the AI server directly; always go through `/api/v1/*`.
- Backend and AI-server code follows the `backend-conventions` skill (layers, validation, error shape, pagination).
- Reuse first: anything repeated, or likely to be reused, becomes a shared component/hook/util/service. Search before writing new code. See the `reuse-first` and `composition-patterns` skills.
- Secrets live in `.env`, never committed.
- Personal/internal files (notes, drafts, raw brief, private data) go in `_workspace/` (git-ignored, never pushed). Documentation of finished code goes in `docs/`. See the `workspace-and-docs` skill.
- Prefer simple: working demo first, polish later. Follow the `git-workflow` skill for branches and commits.
- All skills and docs are written in English. Skills source of truth: `.agents/skills/`; after editing run `npm run sync-skills`.
