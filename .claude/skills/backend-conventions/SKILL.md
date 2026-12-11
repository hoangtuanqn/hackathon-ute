---
name: backend-conventions
description: Use when writing or changing anything in backend/ (Express 5 + TypeScript + Prisma) or the ai/ FastAPI server: routes, validation, errors, responses, DB access, calling the AI server.
---

# Backend conventions

## Layers (do not skip or mix)
`routes` (wiring only) -> `controllers` (parse req, call service, send res; no logic) -> `services` (business logic, calls AI server) -> `repositories` (the only place that imports `configs/prisma.ts`).

## Requests and responses
- Every body/query/params is validated with a zod schema in `rules/requests/*.request.ts` through `utils/validation.ts`. Never read `req.body` unvalidated.
- Success: return the data directly as JSON (`{ reply }`, `{ items, page, total }`), status 200/201.
- Error: always `{ "error": { "message": string, "details"?: unknown } }` with a proper status (400 validation, 401/403 auth, 404 missing, 502 AI server failure, 500 other). One shape only; the frontend relies on it.
- Lists are paginated (`page`, `limit`, default 20, max 100). Never return an unbounded list.
- Express 5 forwards rejected async handlers to the error middleware: just `throw`, do not wrap in try/catch to format errors.

## Errors and safety
- Never leak stack traces or raw internal errors to the client; log them server-side.
- `helmet` and `cors` are enabled in `src/index.ts`; do not remove them. Restrict CORS origin via env when deploying.
- Secrets only via `configs/env.ts` (reads `.env`). Never hard-code keys or URLs.
- Anything exposed publicly that triggers an AI call must be rate-limited and size-limited (message length) before the demo goes public.

## Calling the AI server
- Only through `services/ai.service.ts`; one function per AI route, typed input/output, with a timeout (already set) so a hung model cannot hang the API.
- The backend decides what the frontend sees; the frontend never talks to `ai/`.

## Database
- Change `prisma/schema.prisma`, then `npm run db:push`. Use `@@map` snake_case table names, `String @id @default(uuid())` ids, `createdAt`/`updatedAt` on every model.
- Select only the fields you need; use transactions for multi-step writes.

## AI server (ai/)
- One FastAPI route per capability, pydantic models for input and output, prompts as named constants, a fallback answer if the model errors or times out.

Also follow `reuse-first` (shared helpers, no copy-paste).
