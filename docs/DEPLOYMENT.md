# MockForge — Deployment Guide

MockForge is four moving parts:

1. **PostgreSQL** — control-plane data (users, mock configs).
2. **Redis** — per-mock runtime state and rate-limit counters.
3. **The Fastify server** (`apps/server`) — control plane (`/api`) **and** mock runtime (`/mock`), one Node process.
4. **The web dashboard** (`apps/web`) — a static React build served by any static host or reverse proxy.

This guide covers three paths:
- **A. Local development** — get it running on your machine.
- **B. Self-hosted production** — run the whole stack on infrastructure you control (a VM / server / cloud instance).
- **C. Free-tier cloud (Render + Vercel + Neon + Upstash)** — the recommended zero-cost deployment; no self-hosting required. *This is the path to use if you don't have a server.*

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

## C. Free-tier cloud (Render + Vercel + Neon + Upstash)

The recommended way to get MockForge live at **zero cost with no self-hosting**. Four free-tier accounts, none requiring a credit card:

| Component | Service | Free-tier notes |
|---|---|---|
| **API** (`apps/server`) | **Render** — Web Service | Long-running Node; WebSocket OK. ⚠️ Sleeps after ~15 min idle → ~50 s cold start on the next request. |
| **Web** (`apps/web`) | **Vercel** (or Netlify / Cloudflare Pages) | Static host; built with `VITE_SERVER_ORIGIN` pointed at the Render URL. |
| **PostgreSQL** | **Neon** | 0.5 GB storage, 100 CU-hours/mo, scale-to-zero after 5 min idle. Ample — the DB only holds users + configs. |
| **Redis** | **Upstash** | Durable, ~256 MB, ~10k commands/day. No code change — just a `rediss://` URL. |
| **LLM** | **Google Gemini** (free key) *or* `LLM_PROVIDER=fake` | Generation is off the request path, so the free tier is plenty. |

> Figures reflect each provider's published free tier at time of writing — verify on their pricing pages, they change. The app treats Redis state as disposable, so Upstash's command cap / any eviction is not a correctness risk.

### C.0 Prerequisites (already in the repo)

The server is cloud-ready: it binds `0.0.0.0` by default (via `HOST`), reads all config from `process.env`, exposes `GET /health`, and reflects CORS origins. Production scripts exist:
- `pnpm --filter @mockforge/server start` → `tsx src/server.ts`
- `pnpm --filter @mockforge/server db:deploy` → `prisma migrate deploy`

### C.1 PostgreSQL — Neon

1. Create a Neon project; copy the connection string.
2. You'll use **two** forms of it:
   - **Pooled** URL (host contains `-pooler`) — for the running app's `DATABASE_URL`.
   - **Direct** (non-pooled) URL — for running migrations.
   Append `?sslmode=require` if it isn't already present.

### C.2 Redis — Upstash

1. Create an Upstash Redis database (pick a region near your Render region).
2. Copy the **`rediss://`** connection URL → this is `REDIS_URL`. `ioredis` handles the TLS automatically.

### C.3 API — Render Web Service

New → **Web Service** → connect the GitHub repo. Configure:

- **Build command:**
  ```
  corepack enable && pnpm install --frozen-lockfile && pnpm --filter @mockforge/server exec prisma generate
  ```
- **Pre-Deploy command** (Render "Pre-Deploy Command", runs each deploy before traffic switches):
  ```
  pnpm --filter @mockforge/server exec prisma migrate deploy
  ```
  *(Point `DATABASE_URL` at Neon's **direct** URL for this step, or run it once manually if you keep the pooled URL as the service env.)*
- **Start command:**
  ```
  pnpm --filter @mockforge/server start
  ```
- **Health Check Path:** `/health`
- **Environment variables:**

  | Key | Value |
  |---|---|
  | `NODE_ENV` | `production` |
  | `DATABASE_URL` | Neon **pooled** connection string |
  | `REDIS_URL` | Upstash `rediss://…` URL |
  | `JWT_SECRET` | `openssl rand -hex 32` output |
  | `LLM_PROVIDER` | `gemini` (or `fake`) |
  | `LLM_API_KEY` | your Gemini key (omit if `fake`) |

  Render injects `PORT` automatically — the server already reads it. Do **not** set `HOST` (the `0.0.0.0` default is what you want).

After the first deploy, note the public URL, e.g. `https://mockforge-api.onrender.com`.

### C.4 Web — Vercel

Import the repo. Vercel detects the pnpm workspace.
- **Build command:** `pnpm --filter @mockforge/web build`
- **Output directory:** `apps/web/dist`
- **Environment variable (build-time):** `VITE_SERVER_ORIGIN=https://mockforge-api.onrender.com` (your Render URL — no trailing slash).
- **SPA rewrite:** route all paths to `/index.html`. Create `apps/web/vercel.json`:
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```

`VITE_SERVER_ORIGIN` is baked in at build time and drives both the API calls and the live mock URLs shown to users (including `wss://` for WebSocket), so it must be the public Render URL.

### C.5 Verify

```bash
curl https://mockforge-api.onrender.com/health      # {"status":"ok"}
```
Then open the Vercel URL → register → create a mock → hit its live URL → confirm data, GraphiQL, and a `wscat` connection. (Allow for a cold start on the first API hit after idle.)

### C.6 Free-tier caveats

- **Cold starts:** Render sleeps when idle. A keep-alive ping avoids it but keeps Neon awake too, burning its 100 CU-hours/month — for a demo, let both sleep.
- **Single instance:** fine here — WebSocket streaming timers run in-process, and one instance means no multi-node WS concern.
- **Limits:** if Neon hits a monthly cap it suspends compute until the next month; Upstash throttles past its command cap. Neither causes data loss for this app.

---

## Operational notes

- **Secrets** live only in the environment, never in git. Rotate `JWT_SECRET` and the Gemini key out of band.
- **Scaling:** the control plane and REST/GraphQL serving are stateless (state in Redis), so multiple server instances can sit behind a load balancer. WebSocket streaming timers are single-node today — pin WS traffic to one instance or keep a single server for WS mocks.
- **Logs:** structured pino output — ship stdout to your log aggregator.
- **Backups:** back up PostgreSQL (the durable store). Redis is ephemeral by design; losing it just resets per-mock runtime state.
