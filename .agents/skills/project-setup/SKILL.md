---
name: project-setup
description: Use when the repo was just cloned, dependencies/.env/Docker/DB are missing, or the app will not start. Bootstraps the whole hackathon project.
---

# Project setup

1. Read `README.md` (Quick start).
2. Run `npm run setup`. It checks Node, Python 3.11+ and a RUNNING Docker, creates `.env` files from `.env.example`, installs frontend/backend/AI dependencies, starts MySQL/Redis, pushes the Prisma schema, and installs/initializes CodeGraph.
3. If it prints `MISSING: <tool>`, tell the user to install it (or install it if you can), then re-run.
4. Start with `npm run dev`. Verify: `curl localhost:4000/api/v1/health` and `curl -X POST localhost:5173/api/v1/chat -H "Content-Type: application/json" -d '{"message":"hi"}'`.
5. Docker errors like "pipe dockerDesktopLinuxEngine" mean Docker Desktop is not running.
