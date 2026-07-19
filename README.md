# MockForge

**AI-powered, no-code platform for creating dynamic mock APIs — REST, GraphQL, and WebSocket — from plain-English descriptions, pasted example responses, or a live database schema.**

Describe what you need, and MockForge returns a live, shareable URL that serves realistic, structurally consistent data — with configurable latency, error injection, rate limiting, and stateful CRUD. No code, no config files, no accounts on five different tools.

> Built as a solo, three-week, high-bar project for the Vibe Coding Initiative. The engineering conventions that govern this repo live in [`CLAUDE.md`](CLAUDE.md); the product spec lives in [`docs/PRD.md`](docs/PRD.md).

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [AI Models & AI Features](#ai-models--ai-features)
- [External Libraries, APIs & Resources](#external-libraries-apis--resources)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Project Folder Structure](#project-folder-structure)
- [Screenshots / Demo](#screenshots--demo)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)
- [Documentation](#documentation)

---

## Project Overview

### Problem

Frontend and backend teams constantly block each other. A screen is ready to build, but the endpoint it depends on doesn't exist yet. Teams work around this with brittle hand-written stubs, static JSON files, or heavyweight tools that demand accounts, collections, config files, or a Java runtime. Every option costs time, and none of them understands what the developer actually wants to mock. On top of that, REST, GraphQL, and WebSocket mocking are usually handled by different tools, so a single feature spans several products and mental models.

### Solution

MockForge turns intent into a running mock. A developer describes an endpoint in plain English — _"a paginated list of 50 e-commerce orders, each with a customer, line items, and a status"_ — and within seconds gets a live HTTP URL returning realistic, relationship-aware data. The same natural-language flow generates GraphQL schemas with working resolvers and stateful WebSocket streams. Latency, error rates, rate limits, and full stateful CRUD are all toggled from the dashboard with zero code.

Three architectural choices make this safe and fast:

- **A mock is _data_, never generated code.** Each mock is a validated configuration object that the runtime _interprets_. Nothing is `eval`'d, so mocks are safe, versionable, and instantly editable.
- **The LLM is called only at creation time — never on the request path.** Serving a mock never depends on an AI call. Large datasets are expanded locally in code from the inferred schema, so responses stay fast and free-tier friendly.
- **AI output is untrusted until validated.** Every model response is parsed against a strict Zod schema before it is stored or served; malformed output is rejected and retried.

### Target Users

| Persona                                            | Need                                                            | Win with MockForge                                                            |
| -------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Frontend developer** ("Blocked Builder")         | A realistic endpoint to build a UI before the backend exists    | Describe the response, get a URL, start building in seconds                   |
| **Backend developer** ("Contract Publisher")       | Publish a stable contract while the real service is in progress | Generate REST/GraphQL contracts fast and share one live URL                   |
| **QA / integration engineer** ("Edge-Case Hunter") | Test how a client handles latency, errors, and odd payloads     | Toggle error rates, latency, rate limits, and conditional responses — no code |

---

## Key Features

### Current scope (built)

**Mock creation (AI-assisted)**

- **Describe in plain English** — natural-language description → schema + sample data, for REST, GraphQL, or WebSocket.
- **Paste an example response** — infer a schema from a pasted JSON body (with optional free-text context).
- **From a database schema** — point MockForge at a live PostgreSQL connection string; it introspects the schema (tables, columns, keys, enums — never the row data) and generates a REST or GraphQL mock from it.
- **Request/response pair** — infer a mock from a single request→response example. _(Available in the API/provider layer; not currently surfaced in the UI — see [Known Limitations](#known-limitations).)_
- Generated output is always schema-validated before it can be saved.

**REST engine**

- Serves `GET / POST / PUT / PATCH / DELETE` on a live URL.
- **Stateful CRUD** — writes persist for the mock's lifetime (state in Redis).
- Pagination (`limit` / `offset`), `sort`, and exact-match query filtering.
- **Conditional responses** — rules match on method / path / headers / query / body subset and return a canned response verbatim.
- Per-endpoint latency, error-injection rate, and rate limiting.

**GraphQL engine**

- Generates an SDL schema and resolvers returning realistic data.
- Live endpoint with an embedded **GraphiQL** explorer.
- Queries with arguments and nested selections; stateful mutations.

**WebSocket engine**

- Live WebSocket endpoint that streams periodic, schema-shaped messages at a configurable interval.

**Dynamic behaviour controls**

- Latency (fixed or a min–max range), error rate (0–100%), rate limiting (N requests / window → `429` + `Retry-After`), and enable/disable toggle.

**Sharing & access**

- Every mock has a stable, shareable public URL keyed by an **unguessable public ID**.
- Email/password accounts (JWT); a user can only see and manage their own mocks.

### Future scope

Team workspaces & projects · role-based access · version history & restore · request logs and per-endpoint analytics · additional protocols (gRPC, SOAP, SSE) · GraphQL subscriptions over WS · billing/plans · CI/CD integration & OpenAPI import/export · AI-assisted contract-drift testing · a browser extension to capture real traffic. See [PRD §11](docs/PRD.md#11-future-scope).

---

## Technology Stack

One language end to end (TypeScript, strict) to keep a solo build coherent.

| Layer             | Choice                                                             |
| ----------------- | ------------------------------------------------------------------ |
| Language          | TypeScript (strict)                                                |
| Monorepo          | pnpm workspaces                                                    |
| Backend / runtime | Node.js + **Fastify**                                              |
| GraphQL           | **graphql-js** + **GraphQL Yoga** (dynamic schemas, subscriptions) |
| WebSocket         | **@fastify/websocket** (`ws`)                                      |
| Database          | **PostgreSQL** + **Prisma** (control-plane data)                   |
| DB introspection  | **pg** (reads a _user's_ database at creation time)                |
| State / cache     | **Redis** + **ioredis** (per-mock CRUD state, rate limits)         |
| Validation        | **Zod** (LLM output, env, DTOs)                                    |
| Auth              | **@fastify/jwt** + **argon2** password hashing                     |
| Frontend          | **React 19** + TypeScript + **Vite**                               |
| Server state      | **TanStack Query**                                                 |
| Forms             | **react-hook-form** + Zod                                          |
| Styling           | **Tailwind CSS v4**                                                |
| GraphQL explorer  | **GraphiQL** (embedded)                                            |
| Logging           | **pino** (structured)                                              |
| Testing           | **Vitest** + Fastify `app.inject()`                                |
| Lint / format     | ESLint + Prettier                                                  |
| Git hooks         | Husky + lint-staged                                                |

The architecture and the reasoning behind each choice are detailed in [`docs/HLD.md`](docs/HLD.md).

---

## AI Models & AI Features

**Where AI is used:** only at _creation / refinement_ time — to turn a description, an example, a request/response pair, or a database schema into a validated mock configuration (a schema plus a small sample of records). The AI is **never** on the request-serving path.

**Provider abstraction.** The app depends only on a single `LlmProvider` interface ([`packages/llm`](packages/llm)). Vendor SDKs / base URLs appear _only_ inside a concrete provider, so the model is swappable via config and fully mockable in tests.

| Provider (`LLM_PROVIDER`) | Model                                          | Status         | Notes                                                                                                 |
| ------------------------- | ---------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| `fake`                    | —                                              | ✅ Default     | Deterministic canned output. Used in tests and for running the whole app offline with **no API key**. |
| `gemini`                  | `gemini-2.5-flash` (override with `LLM_MODEL`) | ✅ Implemented | Google Gemini via the Generative Language REST API.                                                   |
| `groq`                    | —                                              | ⛔ Stubbed     | Selectable in config but not implemented yet; throws on use.                                          |

**Safety guarantees baked into the provider layer:**

- Every provider validates its output against the shared `generatedMockSchema` (Zod) before returning; invalid output throws a typed `GenerationValidationError`.
- Hard request timeout (25s) and low temperature (0.4) for structural consistency.
- To stay fast and within free-tier token limits, the model returns the schema plus ~5–10 sample records; the requested record count is expanded **locally in code** from the inferred field types.

---

## External Libraries, APIs & Resources

**Licensing legend:** 🟢 Open Source · 🆓 Free tier (paid tiers exist) · 💰 Paid

### External APIs & services

| Resource                                                    | Tier           | Purpose                                                                                                  |
| ----------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------- |
| **Google Gemini API** (`generativelanguage.googleapis.com`) | 🆓 Free tier   | Natural-language → mock schema + sample data. A free API key is sufficient for development and the demo. |
| **PostgreSQL** (control-plane DB)                           | 🟢 Open Source | Stores users and mock configurations.                                                                    |
| **Redis**                                                   | 🟢 Open Source | Per-mock CRUD state, rate-limit counters.                                                                |

### Key libraries (all 🟢 Open Source)

Fastify · @fastify/cors · @fastify/jwt · @fastify/websocket · graphql-js · graphql-yoga · GraphiQL · ioredis · Prisma · @prisma/adapter-pg · pg · argon2 · nanoid · pino · Zod · React · React DOM · react-router · @tanstack/react-query · react-hook-form · @hookform/resolvers · Tailwind CSS · Vite · Vitest · ESLint · Prettier · Husky · lint-staged · TypeScript · tsx.

No paid or proprietary dependency is required to run MockForge. The only external network call is to the (free-tier) Gemini API, and even that is optional — the default `fake` provider runs the entire app with no key.

---

## Prerequisites

- **Node.js ≥ 22** (an `.nvmrc` pins `22` — run `nvm use`).
- **pnpm** (this repo uses `pnpm@11.10.0`; enable via `corepack enable`).
- **Docker + Docker Compose** — the easiest way to get PostgreSQL and Redis locally.
- _(Optional)_ a **Google Gemini API key** for real AI generation. Without one, use the default `fake` provider.

---

## Installation & Setup

```bash
# 1. Clone and enter the repo
git clone <your-repo-url> mockforge
cd mockforge

# 2. Use the pinned Node version and package manager
nvm use            # picks up .nvmrc (Node 22)
corepack enable    # makes the pinned pnpm available

# 3. Install all workspace dependencies
pnpm install

# 4. Start PostgreSQL + Redis (and the demo DB for the "from database" mode)
docker compose up -d

# 5. Configure the server's environment
cp apps/server/.env.example apps/server/.env
#   -> edit apps/server/.env: set a real JWT_SECRET (openssl rand -hex 32).
#      Leave LLM_PROVIDER=fake to run without an API key, or set it to
#      `gemini` and add LLM_API_KEY for real generation.

# 6. Apply database migrations (creates the User + Mock tables)
pnpm db:migrate

# 7. Run everything (server on :3001, web on :5173)
pnpm dev
```

Then open **http://localhost:5173**, register an account, and create your first mock.

**Verify the backend independently:**

```bash
curl http://localhost:3001/health      # -> {"status":"ok"}
```

**Useful scripts** (run from the repo root):

| Script            | What it does                              |
| ----------------- | ----------------------------------------- |
| `pnpm dev`        | Run server + web in parallel (watch mode) |
| `pnpm build`      | Build all packages and apps               |
| `pnpm typecheck`  | Type-check every workspace                |
| `pnpm lint`       | ESLint across the repo                    |
| `pnpm format`     | Prettier write                            |
| `pnpm test`       | Run all Vitest suites                     |
| `pnpm db:migrate` | Apply Prisma migrations (server)          |

---

## Environment Variables

Secrets are **never** committed — `.env` is git-ignored. The server ships an `.env.example` you can copy. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for production values.

**`apps/server/.env`** (copy from [`apps/server/.env.example`](apps/server/.env.example)):

```bash
# Runtime
NODE_ENV=development
PORT=3001

# Control-plane datastores (defaults match docker-compose.yml)
DATABASE_URL=postgresql://mockforge:mockforge@localhost:5432/mockforge
REDIS_URL=redis://localhost:6379

# Auth — signing key for JWTs, at least 32 chars.
# Generate one with: openssl rand -hex 32
JWT_SECRET=replace-me-with-a-random-64-char-hex-string

# LLM provider selection: fake | gemini | groq
LLM_PROVIDER=fake
# LLM_API_KEY=            # required when LLM_PROVIDER=gemini
# LLM_MODEL=              # optional model override (default: gemini-2.5-flash)
```

**`apps/web`** — no `.env` is required for local dev (the Vite dev server proxies `/api` and `/health` to `http://localhost:3001`). For a production build where the API lives on a different origin, set:

```bash
VITE_SERVER_ORIGIN=https://api.your-domain.example   # baked in at build time
```

Env is validated with Zod at server startup — the app refuses to boot on missing/invalid config rather than failing later.

---

## Project Folder Structure

```
mockforge/
├─ CLAUDE.md                    # engineering conventions (the standing contract)
├─ docker-compose.yml           # Postgres, Redis, and a demo domain DB
├─ pnpm-workspace.yaml
├─ demo/
│  └─ project-management.sql     # seed schema for the "from database" demo
├─ docs/                         # all project documentation (see below)
├─ packages/
│  ├─ shared/                    # shared types + Zod schemas (the mock/config model)
│  │  └─ src/
│  │     ├─ mock-config.ts        # MockConfig discriminated union + behaviour
│  │     ├─ mocks.ts              # MockSummary / MockDetail / create+update DTOs
│  │     ├─ generation.ts         # generation input DTOs + GeneratedMock
│  │     ├─ database-schema.ts    # DB introspection types
│  │     └─ auth.ts               # auth DTOs
│  └─ llm/                        # LLM provider abstraction (Fake, Gemini, factory)
│     └─ src/
│        ├─ provider.ts           # the LlmProvider interface
│        ├─ fake-provider.ts      # deterministic provider for tests/offline
│        ├─ gemini-provider.ts    # Google Gemini implementation
│        ├─ prompts.ts            # prompt builders
│        └─ factory.ts            # provider selection from config
└─ apps/
   ├─ server/                     # Fastify: control plane + mock runtime
   │  ├─ prisma/schema.prisma      # User + Mock models
   │  └─ src/
   │     ├─ app.ts                 # app assembly, route registration, error handler
   │     ├─ server.ts              # composition root (wires deps) + boot
   │     ├─ modules/               # feature-first: auth/, mocks/, generation/
   │     ├─ runtime/               # rest/, graphql/, websocket/ engines + data generator
   │     └─ infra/                 # db (prisma), redis, config/env, logger
   └─ web/                         # React dashboard
      └─ src/
         ├─ pages/                 # AuthPage, MocksListPage, NewMockPage, MockDetailPage
         ├─ components/            # Layout, ConfigPreview, BehaviorFields, ui, icons, …
         ├─ hooks/                 # useMocks, useGeneration (TanStack Query)
         ├─ lib/                   # api client, auth context, theme
         ├─ App.tsx                # routes + ProtectedRoute
         └─ main.tsx               # provider stack + entry
```

Feature modules own their routes, service, repository, and types together (organised by feature, not by technical layer).

---

## Screenshots / Demo

Screenshots live in [`docs/screenshots/`](docs/screenshots/). See that folder's [README](docs/screenshots/README.md) for how to (re)capture them.

| Screen                                          | Preview                                             |
| ----------------------------------------------- | --------------------------------------------------- |
| **Auth** — sign in / register                   | ![Auth screen](docs/screenshots/01-auth.png)        |
| **Your mocks** — dashboard (list / grid)        | ![Mocks list](docs/screenshots/02-mocks-list.png)   |
| **New mock** — describe / paste / from database | ![New mock](docs/screenshots/03-new-mock.png)       |
| **Mock detail** — live URL, behaviour, config   | ![Mock detail](docs/screenshots/04-mock-detail.png) |

The dashboard is dark-first with a persisted light/dark toggle. A guided walkthrough of each screen is in [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md).

---

## Troubleshooting

A few common issues; the full guide is in [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md).

| Symptom                                         | Likely cause & fix                                                                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server won't boot, complains about env          | A required var is missing/invalid. Check `apps/server/.env` against `.env.example`; `JWT_SECRET` must be ≥ 32 chars.                               |
| `db:migrate` / server can't reach the DB        | Postgres isn't up. Run `docker compose up -d` and confirm `DATABASE_URL` matches the compose credentials.                                          |
| CRUD state resets or 500s on the runtime        | Redis isn't reachable. Confirm the `redis` container is running and `REDIS_URL` is correct.                                                        |
| Generation returns `502 GenerationFailed`       | The LLM call failed or returned invalid output. With `LLM_PROVIDER=gemini`, check `LLM_API_KEY`; or switch to `LLM_PROVIDER=fake` to work offline. |
| Web loads but every API call fails              | The server isn't running on `:3001`, or the Vite proxy target is wrong. Start the server and reload.                                               |
| Port already in use (3001 / 5173 / 5432 / 6379) | Another process holds the port. Stop it, or change `PORT` / compose port mappings.                                                                 |

---

## Known Limitations

- **Request/response pair mode is not exposed in the UI.** The provider, the `POST /api/generation/from-pair` endpoint, and its tests all exist, but the dashboard tab was removed for now to keep the creation flow focused. Re-adding it is UI-only wiring.
- **WebSocket generation from a database schema is not supported.** The "from database" flow offers **REST and GraphQL only**; the schema-prompt collapses `websocket` to `rest` today.
- **Only PostgreSQL** is supported for the "from database" introspection mode.
- **The `groq` provider is stubbed** — selectable but not implemented.
- **Single-node runtime.** State is in Redis (so serving is horizontally scalable in principle), but WebSocket streaming timers run in-process; multi-node WS fan-out isn't implemented.
- **No production hardening beyond the essentials** — see the PRD non-goals; this is a three-week build, not a production API gateway.

---

## Future Enhancements

See [PRD §11](docs/PRD.md#11-future-scope). Highlights for a Phase 2:

1. **Collaboration** — team workspaces, role-based access (owner/editor/viewer), and version history with restore.
2. **Observability** — request logs and per-endpoint analytics (volume, status mix, latency).
3. **Protocols** — GraphQL subscriptions over WebSocket, plus gRPC / SOAP / SSE.
4. **Interop** — OpenAPI import/export, CI/CD integration, and a browser extension that turns captured real traffic into mocks.
5. **AI contract testing** — diff a live mock against a real backend to detect drift.

---

## Documentation

All project documentation lives in [`docs/`](docs/):

| Document                                      | Contents                                      |
| --------------------------------------------- | --------------------------------------------- |
| [PRD.md](docs/PRD.md)                         | Product Requirements Document                 |
| [HLD.md](docs/HLD.md)                         | High-Level Design & architecture              |
| [DATABASE.md](docs/DATABASE.md)               | Database design, ER diagram, and state model  |
| [API.md](docs/API.md)                         | Full REST / GraphQL / WebSocket API reference |
| [TEST_PLAN.md](docs/TEST_PLAN.md)             | Test strategy and coverage map                |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md)           | Deployment guide (self-host & cloud)          |
| [USER_GUIDE.md](docs/USER_GUIDE.md)           | End-user walkthrough of the dashboard         |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common problems and fixes                     |
