---
name: workspace-and-docs
description: Use whenever you create notes, drafts, prompts, test data, credentials-like info, pitch scripts or any personal/internal file (put it in _workspace/), and when documenting finished project code (put it in docs/).
---

# Where files go

## Personal / internal data -> `_workspace/` (git-ignored)

- Anything private or team-internal goes in `_workspace/`: personal notes, scratch drafts, brainstorm output, raw hackathon brief, pitch/demo scripts, sample data with real names, API keys notes, meeting notes, temporary scripts.
- `_workspace/` is listed in `.gitignore`. Never commit or push it, never move its content into tracked files.
- Never write secrets in tracked files either; real secrets live in `.env` (also ignored).
- If unsure whether something is private, put it in `_workspace/`.

## Project documentation -> `docs/` (tracked)

- `docs/` holds documentation of the project **after the code exists**: architecture, API reference (`/api/v1/...`), database schema, AI flow, how to run/deploy, demo guide.
- Start from `docs/README.md` (index). Add one file per topic (`docs/api.md`, `docs/database.md`, `docs/ai.md`), link it from the index.
- Write in English, describe what the code actually does now, keep it short. Update the doc in the same branch as the code change.
- Do not put plans, drafts or personal notes in `docs/`; those belong in `_workspace/`.
