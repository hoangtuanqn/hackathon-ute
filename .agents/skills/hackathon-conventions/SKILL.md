---
name: hackathon-conventions
description: Use when adding a feature, endpoint or page in this hackathon repo (React TS + Express TS + Python AI server + MySQL/Prisma). Defines folder structure and data flow.
---

# Adding a feature end-to-end

1. **ai/app/main.py**: add a FastAPI route with pydantic models for input/output.
2. **backend/src**: `rules/requests/x.request.ts` (zod) -> add a function in `services/ai.service.ts` -> `controllers/x.controllers.ts` -> `routes/x.routes.ts` -> register in `routes/root.routes.ts` (served at `/api/v1/x`).
3. **Database**: edit `backend/prisma/schema.prisma`, run `npm run db:push`; use `configs/prisma.ts` from `repositories/`.
4. **frontend/src**: `api-requests/x.requests.ts` (axios `http`), types in `types/`, page in `pages/`, with loading and error states.

Keep route names aligned across the 3 layers. Do not add libraries unless necessary.
