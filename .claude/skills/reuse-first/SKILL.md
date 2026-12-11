---
name: reuse-first
description: Use whenever you design or write code (frontend, backend or AI server) and before creating any component, hook, helper, service or type. Defines how to avoid duplication and when to extract shared, reusable code.
---

# Reuse first

## Before writing anything
1. Search the codebase for an existing component, hook, util, schema, service or type that already does it (use CodeGraph). Reuse or extend it instead of writing a second one.
2. Check `components/ui`, `components`, `hooks`, `utils`, `lib` (frontend) and `utils`, `services`, `rules` (backend) first.

## Rule of three, with one exception
- Same code or markup needed a **second** time: stop, extract it into a shared piece, and use it in both places. Do not copy-paste.
- Something is written once but is **likely to be reused** (generic UI like button, modal, table, form field, loading/empty/error state; fetch wrappers; formatters; validators; pagination; auth checks): write it as a standalone reusable piece from the start, in its shared folder.
- A one-off, page-specific piece used once with no realistic reuse stays local. Do not over-abstract.

## Where shared code lives
- Frontend: generic UI -> `components/ui`; app-level shared components -> `components`; shared logic -> `hooks`; pure helpers -> `utils`/`lib`; shared types -> `types`; constants -> `constants`; one function per API call in `api-requests`.
- Backend: shared logic -> `services`; DB access -> `repositories`; shared validation -> `rules`; helpers -> `utils`; shared magic values -> `constants`. Controllers stay thin.
- AI server: one function per model call; prompts as named constants; shared helpers in a module, not copied between routes.

## How to design reusable pieces
- Small, single-purpose, named by what it is, not where it is used (`Modal`, not `HomeModal`).
- Configure through props/params with sensible defaults; avoid boolean-prop explosions, prefer composition and explicit variants (see the `composition-patterns` skill).
- No hard-coded page data, URLs, colors or strings inside a shared piece; pass them in or use tokens/constants.
- Fully typed (no `any`); export from the folder's own file, one concern per file.
- When you extract, update all existing usages in the same change so nothing stays duplicated.
