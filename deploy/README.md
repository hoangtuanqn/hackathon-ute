# Deploy (WSL2 + Docker + Cloudflare Tunnel)

Needs `backend/.env`, `ai/.env` and `deploy/.env` (never committed):

```
MYSQL_PASSWORD=<random hex>
JWT_SECRET=<random hex>
AI_INTERNAL_KEY=<random hex>
VITE_GOOGLE_CLIENT_ID=<google oauth client id>
TUNNEL_TOKEN=<token from Cloudflare>
```

Telegram approvals (optional): put `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` in `deploy/telegram/.env`, not in `backend/.env`. Only one process can poll a bot, so a local dev server with the same token would take production's updates.

Run from the repo root, inside WSL:

```
docker compose --env-file deploy/.env -f docker-compose.prod.yml up -d --build                   # local: http://localhost:8088
docker compose --env-file deploy/.env -f docker-compose.prod.yml --profile tunnel up -d          # public
```

## Domain and SSL (once)

1. Cloudflare: add the domain (Free plan), then set the two nameservers it shows at the registrar.
2. Zero Trust > Networks > Tunnels: create a `cloudflared` tunnel, copy its token into `TUNNEL_TOKEN`.
3. In the tunnel add a public hostname: your domain, service `http://web:80`. Cloudflare issues the certificate.
4. SSL/TLS > Edge Certificates: turn on "Always Use HTTPS".
5. Google Cloud Console > the OAuth client: add `https://<domain>` to Authorized JavaScript origins.

The site is up only while this machine is on, awake and running Docker Desktop.
