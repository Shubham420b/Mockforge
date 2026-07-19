# MockForge — Deployment Guide

MockForge is four moving parts:

1. **PostgreSQL** — control-plane data (users, mock configs).
2. **Redis** — per-mock runtime state and rate-limit counters.
3. **The Fastify server** (`apps/server`) — control plane (`/api`) **and** mock runtime (`/mock`), one Node process.
4. **The web dashboard** (`apps/web`) — a static React build served by any static host or reverse proxy.

This guide covers two paths:
- **A. Local development** — get it running on your machine.
- **B. Self-hosted production** — run the whole stack on infrastructure you control (a VM / server / cloud instance). *This is the primary, repo-accurate path.*
- **C. Managed cloud (PaaS)** — an alternative sketch using hosted platforms.

---

## A. Local development

See the [README setup section](../README.md#installation--setup) for the full walkthrough. In short:

```bash
nvm use && corepack enable && pnpm install
docker compose up -d                       # Postgres + Redis (+ demo DB)
cp apps/server/.env.example apps/server/.env   # set JWT_SECRET; keep LLM_PROVIDER=fake or add a Gemini key
pnpm db:migrate
pnpm dev                                    # server :3001, web :5173
```

---

## B. Self-hosted production

"Self-hosted" here means: **you** run all four parts on a box you control, rather than handing them to a managed platform. A single modest VM is enough for the project/demo scale.

### B.1 Provision the datastores

You need a PostgreSQL and a Redis instance the server can reach. Either:

- **Reuse Docker Compose** (simplest): the bundled [`docker-compose.yml`](../docker-compose.yml) runs `postgres:16-alpine` and `redis:7-alpine` with named volumes. For production, at minimum change the Postgres password from the demo `mockforge`/`mockforge`, and don't expose 5432/6379 publicly. The `demo-db` service (port 5433) is only for the "from database" demo and can be removed in production.
- **Or** use managed Postgres/Redis and just point `DATABASE_URL` / `REDIS_URL` at them.

### B.2 Configure environment

Create `apps/server/.env` (never commit it — `.env` is git-ignored):

```bash
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://<user>:<pass>@<host>:5432/mockforge
REDIS_URL=redis://<host>:6379
JWT_SECRET=<64-hex chars>            # openssl rand -hex 32
LLM_PROVIDER=gemini                  # or 'fake' to run without an API key
LLM_API_KEY=<your Gemini key>        # required when LLM_PROVIDER=gemini
# LLM_MODEL=gemini-2.5-flash         # optional override
```

Env is Zod-validated at startup: the server **refuses to boot** on missing/invalid config, so a bad deploy fails fast and loud.

### B.3 Build

```bash
pnpm install --frozen-lockfile
pnpm build            # builds shared, llm, server, and the web bundle
```

### B.4 Migrate the database

Apply the schema to the production DB before first boot:

```bash
# from apps/server, with DATABASE_URL pointing at production:
pnpm --filter @mockforge/server exec prisma migrate deploy
```

(`migrate deploy` applies committed migrations without prompting — the production-safe counterpart to the dev `db:migrate`.)

### B.5 Run the server

Run the built server as a long-lived process under a supervisor (systemd, pm2, or a container). It must have `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, and the LLM vars in its environment. Example with systemd:

```ini
# /etc/systemd/system/mockforge.service
[Service]
WorkingDirectory=/opt/mockforge/apps/server
ExecStart=/usr/bin/node dist/server.js
EnvironmentFile=/opt/mockforge/apps/server/.env
Restart=always
User=mockforge
[Install]
WantedBy=multi-user.target
```

### B.6 Serve the web build

`pnpm build` emits static assets for `apps/web` (Vite → `apps/web/dist`). Serve that directory with Nginx/Caddy/any static host. Two things matter:

- **Point the client at the API origin.** The dashboard is built with `VITE_SERVER_ORIGIN` baked in. Build the web app with, e.g.:
  ```bash
  VITE_SERVER_ORIGIN=https://api.your-domain.example pnpm --filter @mockforge/web build
  ```
  If the API is served same-origin behind a reverse proxy (recommended), you can proxy `/api`, `/health`, and `/mock` to the Node server and leave `VITE_SERVER_ORIGIN` at the default.
- **SPA fallback** — rewrite unknown routes to `index.html` so client-side routing works.

### B.7 Reverse proxy (recommended topology)

Put Nginx/Caddy in front:
- `/` → static web build (SPA fallback to `index.html`).
- `/api`, `/health`, `/mock` → `http://127.0.0.1:3001`.
- **WebSocket:** ensure the proxy upgrades connections for `/mock/*/ws` (`Upgrade`/`Connection` headers). Serve everything over HTTPS/WSS.

### B.8 Post-deploy checks

```bash
curl https://your-domain.example/health          # {"status":"ok"}
# register → create a mock → hit its live URL → confirm data + GraphiQL + ws
```

---

## C. Managed cloud (PaaS) — alternative

If you'd rather not run a box, the same four parts map onto managed services (accounts/config not included in this repo):

| Part | Option |
|---|---|
| Server (`apps/server`) | A container/Node service on Railway, Render, or Fly.io. Set the env vars there; run `prisma migrate deploy` as a release step. Expose port `3001`; keep the process warm (WebSocket streaming is in-process). |
| Web (`apps/web`) | A static host — Vercel, Netlify, or Cloudflare Pages — built with `VITE_SERVER_ORIGIN` set to the server's public URL. |
| PostgreSQL | A managed add-on (Railway/Render Postgres, Neon, Supabase, RDS). |
| Redis | A managed add-on (Upstash, Railway/Render Redis, ElastiCache). |

The application code is identical; only where the four parts run and how env is supplied change.

---

## Operational notes

- **Secrets** live only in the environment, never in git. Rotate `JWT_SECRET` and the Gemini key out of band.
- **Scaling:** the control plane and REST/GraphQL serving are stateless (state in Redis), so multiple server instances can sit behind a load balancer. WebSocket streaming timers are single-node today — pin WS traffic to one instance or keep a single server for WS mocks.
- **Logs:** structured pino output — ship stdout to your log aggregator.
- **Backups:** back up PostgreSQL (the durable store). Redis is ephemeral by design; losing it just resets per-mock runtime state.
