# MockForge — Troubleshooting Guide

Grouped by where the problem shows up: setup, the server, generation, the runtime, and the dashboard. For each: the symptom, the likely cause, and the fix.

---

## Setup & install

**`pnpm` not found / wrong version**
This repo pins `pnpm@11.10.0` and Node ≥ 22. Run `nvm use` (picks up `.nvmrc`) and `corepack enable` so the pinned pnpm is available. Then `pnpm install`.

**`pnpm install` fails on a native package (argon2 / prisma / esbuild)**
These need a build step that's explicitly allowed in `pnpm-workspace.yaml` (`allowBuilds`). Ensure you're on Node ≥ 22 with build tools present; re-run `pnpm install`. On a fresh clone, don't copy a partial `node_modules` from elsewhere.

**GraphiQL introspection looks broken / duplicate GraphQL errors**
There must be exactly one `graphql` version in the tree. The workspace pins it via `overrides: { graphql: ^16.11.0 }`. If you added a dep that pulls a different major, dedupe (`pnpm install`) and keep the override.

---

## Server won't start

**Boots then exits complaining about environment/config**
Env is Zod-validated at startup — the server refuses to boot on missing/invalid values (this is intentional). Check `apps/server/.env` against [`apps/server/.env.example`](../apps/server/.env.example). Most common: `JWT_SECRET` shorter than 32 chars. Generate one with `openssl rand -hex 32`.

**`.env` isn't being read**
The dev script loads `.env` if present (`--env-file-if-exists=.env`) and must be run from `apps/server` (it is, via `pnpm dev`). Confirm the file is at `apps/server/.env`, not the repo root.

**Can't connect to Postgres**
- Is it running? `docker compose up -d` and `docker compose ps`.
- Does `DATABASE_URL` match the compose credentials (`mockforge:mockforge@localhost:5432/mockforge`)?
- Migrations applied? Run `pnpm db:migrate` (dev) or `prisma migrate deploy` (prod).

**Can't connect to Redis**
Confirm the `redis` container is up and `REDIS_URL` (`redis://localhost:6379`) is correct. Without Redis, runtime CRUD state can't be stored, so runtime requests error.

**Port already in use (`EADDRINUSE`) on 3001 / 5173 / 5432 / 6379**
Another process holds the port. Find and stop it (`lsof -i :3001`), or change `PORT` (server) / the Vite port / the compose port mappings. When restarting the dev servers, stop the old process by **port** rather than a broad `pkill`, which can orphan a listener still holding the port.

---

## AI generation

**`502 GenerationFailed`**
The LLM call failed, timed out (25 s), or returned output that didn't pass schema validation after retries.
- Using `LLM_PROVIDER=gemini`? Verify `LLM_API_KEY` is set and valid, and that you have network access to `generativelanguage.googleapis.com`.
- Want to work offline / without a key? Set `LLM_PROVIDER=fake` and restart — the app runs fully with deterministic canned output.
- Try again with a more specific description; very vague prompts are likelier to produce invalid structures.

**`groq` provider throws**
`groq` is stubbed and not implemented. Use `fake` or `gemini`.

**"From database" → `400 DatabaseIntrospectionFailed`**
MockForge couldn't connect to or read the target database.
- The **server** must be able to reach the DB over the network (localhost, VPN, or an SSH tunnel) — a private DB isn't reachable from a hosted server by default.
- The connection string must start with `postgres://` or `postgresql://`, and the DB user needs read access to the schema. A read-only user against a dev/staging DB is ideal.
- If you named a non-default schema, pass `schemaName`; the default is `public`. An empty schema returns a clear error.
- Try the bundled demo DB: `postgresql://demo:demo@localhost:5433/projectmgmt` (started by `docker compose up -d`).

---

## Runtime (live mock URLs)

**Live URL returns `404`**
- The mock is **disabled** — enable it on the detail page.
- The **resource** in the path doesn't match the mock's `resource` (check the config preview).
- Wrong `publicId`, or you're hitting `/api/...` instead of `/mock/...`.

**`429 Too Many Requests`**
A rate limit is configured on the mock. Wait for the window (see the `Retry-After` header) or raise/remove the limit in Behaviour.

**Occasional `500`s I didn't cause**
An **error-injection rate** is set on the mock — that's the QA feature working. Set the error rate to 0 in Behaviour to stop it.

**Data resets unexpectedly**
Saving a new config or clicking **Reset state** re-seeds runtime data. Redis restarting also clears state (it's ephemeral by design).

**WebSocket won't connect through a proxy**
Ensure your reverse proxy forwards the `Upgrade`/`Connection` headers for `/mock/*/ws`. Locally, connect directly: `wscat -c ws://localhost:3001/mock/<publicId>/ws`.

---

## Dashboard (web)

**Page loads but every API call fails**
The server isn't running on `:3001`, or the client is pointed at the wrong origin. In dev, start the server (`pnpm dev`) — Vite proxies `/api` and `/health` to `:3001`. In a production build, confirm `VITE_SERVER_ORIGIN` was set at build time.

**Logged out unexpectedly / redirected to login**
The stored token is missing or invalid; on load the app validates it via `GET /api/me` and clears it if rejected (e.g. after `JWT_SECRET` changed, or the account was removed). Log in again.

**Copy button didn't copy**
Clipboard access requires a focused, secure context (HTTPS or localhost). In some embedded/headless previews the browser blocks it; copy the URL manually.

**Theme / layout preference didn't stick**
Both are stored in `localStorage` (`mockforge-theme`). Clearing site data resets them to defaults (dark theme).

---

## Still stuck?

- Check the server logs (structured pino output) for the real error — the API deliberately returns a clean message while logging the detail.
- Confirm all four parts are healthy: `curl http://localhost:3001/health`, `docker compose ps`, and the web dev server on 5173.
- Re-read the relevant doc: [DEPLOYMENT.md](DEPLOYMENT.md) for infra, [API.md](API.md) for endpoint shapes, [USER_GUIDE.md](USER_GUIDE.md) for the flow.
