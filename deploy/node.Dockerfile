# Build context is the repo root: backend depends on packages/shield, frontend imports docs/*.md
FROM node:24-slim AS shield
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl
COPY packages/shield packages/shield
RUN cd packages/shield && npm ci && npm run build

FROM shield AS backend
COPY backend backend
# prisma.config.ts needs the variable to exist at build time; no connection is made
RUN cd backend && DATABASE_URL=mysql://build@localhost/build npm ci && npm run build
WORKDIR /app/backend
ENV NODE_ENV=production
# db push refuses destructive changes, so a bad schema stops the start instead of dropping data
CMD ["sh", "-c", "npx prisma db push && node dist/index.js"]

FROM node:24-slim AS frontend
WORKDIR /app
COPY frontend/package*.json frontend/
RUN cd frontend && npm ci
COPY frontend frontend
COPY docs docs
ARG VITE_GOOGLE_CLIENT_ID
RUN cd frontend && VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID npm run build

FROM nginx:alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend /app/frontend/dist /usr/share/nginx/html
