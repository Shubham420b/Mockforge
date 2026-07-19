# MockForge — High-Level Design (HLD)

> Companion to the [PRD](PRD.md). This document describes the system architecture,
> the core data model, request flows, and the key design decisions. Endpoint-level
> detail is in [API.md](API.md); the persistence model is in [DATABASE.md](DATABASE.md).

---

## 1. Architectural overview

MockForge separates three concerns, kept deliberately distinct:

1. **Dashboard (web client)** — where users create, configure, and observe mocks.
2. **API / control plane** — auth, persistence, and orchestration of AI generation and CRUD over *mock definitions*.
3. **Mock runtime (data plane)** — serves live traffic for each mock (REST route, GraphQL endpoint, or WebSocket) by *interpreting* stored configuration.

The control plane and the runtime are both Fastify routes in the **same** `apps/server` process, but they are cleanly layered: control-plane routes live under `/api` (authenticated), runtime routes under `/mock` (public, keyed by an unguessable public ID).

```mermaid
graph TD
  subgraph Client
    W[React dashboard<br/>apps/web]
  end

  subgraph Server["apps/server (Fastify)"]
    subgraph CP["Control plane  /api  (auth required)"]
      A[auth]
      M[mocks CRUD]
      G[generation]
    end
    subgraph DP["Data plane  /mock  (public, publicId)"]
      RE[REST engine]
      GE[GraphQL engine + GraphiQL]
      WE[WebSocket engine]
    end
  end

  subgraph Packages
    SH[["@mockforge/shared<br/>config model + Zod"]]
    LLM[["@mockforge/llm<br/>provider abstraction"]]
  end

  subgraph Infra
    PG[(PostgreSQL<br/>users + mock configs)]
    RD[(Redis<br/>per-mock state,<br/>rate limits)]
    GEM{{Gemini API<br/>free tier}}
    UDB[(User's database<br/>introspected once)]
  end

  W -->|JSON over HTTP| CP
  W -.->|calls live URLs| DP
  G --> LLM --> GEM
  G -->|introspect schema| UDB
  M --> PG
  RE --> PG & RD
  GE --> PG & RD
  WE --> PG & RD
  CP & DP -. import types .-> SH
  G -. depends on .-> LLM
```

---

## 2. Components

### 2.1 Web dashboard (`apps/web`)
React 19 + Vite + Tailwind v4. TanStack Query manages all server state; the four screens (Auth, Mocks list, New mock, Mock detail) are described in the [User Guide](USER_GUIDE.md). The client talks only to the `/api` control plane and *renders* live `/mock` URLs for the user to copy.

### 2.2 Control plane (`apps/server/src/modules`)
Feature-first modules, each owning its routes + service + repository:
- **auth** — register / login (argon2 password hashing, JWT issue), `GET /api/me`.
- **mocks** — CRUD over mock definitions; ownership enforced (a user sees only their own mocks); `reset-state`.
- **generation** — orchestrates the LLM provider and (for the DB mode) the schema introspector, returning a validated `GeneratedMock`.

### 2.3 Data plane / runtime (`apps/server/src/runtime`)
Three protocol engines that interpret a `MockConfig`:
- **rest** — CRUD + conditional rules + pagination/filter/sort.
- **graphql** — builds an SDL + resolvers at load time (GraphQL Yoga), serves queries/mutations, embeds GraphiQL.
- **websocket** — streams schema-shaped messages on an interval.

A shared **mock gate** applies cross-cutting behaviour (enabled check, latency, error injection, rate limiting) before any engine-specific logic. A shared **data generator** expands the inferred schema into N realistic records.

### 2.4 Shared package (`packages/shared`)
The single source of truth for the mock/config model and all DTOs, as Zod schemas with types derived via `z.infer`. Imported by both client and server so the contract can never drift. See [DATABASE.md §3](DATABASE.md#3-the-mockconfig-model) for the full model.

### 2.5 LLM package (`packages/llm`)
The `LlmProvider` interface and its implementations (`FakeProvider`, `GeminiProvider`, factory). This is the *only* place a vendor SDK/base-URL appears. See [§5](#5-ai-generation-subsystem).

---

## 3. Config-driven runtime (the central idea)

A mock is **data**, not code. Creating a mock produces a validated `MockConfig` object that is persisted as JSON; the runtime *interprets* it per request. Nothing is `eval`'d.

Consequences:
- **Safe** — no arbitrary code execution from AI output or user input.
- **Editable** — a mock can be tweaked live (behaviour, config JSON) without regeneration.
- **Protocol-agnostic** — REST/GraphQL/WS engines are interpreters of one shared model; adding behaviour means extending the config + interpreter, not special-casing call sites.

```mermaid
graph LR
  IN["User input<br/>(text | example | pair | DB schema)"] --> GEN[Generation service]
  GEN --> V{Zod<br/>validation}
  V -- invalid --> RETRY[bounded retry / typed error]
  V -- valid --> CFG[MockConfig object]
  CFG --> DBP[(Postgres)]
  DBP --> RT[Runtime loads config]
  RT --> URL[Live URL served]
```

---

## 4. Request flows

### 4.1 Creation (control plane)

```mermaid
sequenceDiagram
  participant U as User (dashboard)
  participant API as /api/generation
  participant LLM as LlmProvider
  participant Z as Zod (generatedMockSchema)
  participant DB as Postgres

  U->>API: POST describe/infer/from-pair/from-database
  API->>LLM: generate(input)
  LLM->>Z: validate model output
  Z-->>LLM: ok / throw + retry
  LLM-->>API: GeneratedMock
  API-->>U: GeneratedMock (preview)
  U->>API: POST /api/mocks { name, config }
  API->>DB: persist (publicId = nanoid)
  API-->>U: MockDetail (with live URL)
```

For the **from-database** mode, the generation service first calls the **schema introspector** (`pg`): it opens a single read-only connection, runs fixed catalog queries against `information_schema`/`pg_catalog` (tables, columns, primary/foreign keys, enums), closes the connection, and never persists the connection string. Only the schema *shape* — never row data — is sent to the LLM.

### 4.2 Serving (data plane, REST example)

```mermaid
sequenceDiagram
  participant C as Client
  participant GATE as Mock gate
  participant ST as Redis state
  participant DB as Postgres

  C->>GATE: GET /mock/:publicId/:resource
  GATE->>DB: load config by publicId
  GATE->>GATE: enabled? → latency → error-injection → rate-limit
  alt a conditional rule matches
    GATE-->>C: rule response (verbatim)
  else fall through to CRUD
    GATE->>ST: read/seed records for this mock
    ST-->>C: paginated / filtered / sorted data
  end
```

Latency/error/rate-limit are applied **before** engine logic, so degraded-behaviour simulation is uniform across protocols. The LLM is never involved here — data is served from config + Redis.

---

## 5. AI generation subsystem

The app depends only on the `LlmProvider` interface:

```ts
interface LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock>;
  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock>;
  inferFromRequestResponse(input: RequestResponsePairInput): Promise<GeneratedMock>;
  inferFromSchema(input: SchemaGenerationInput): Promise<GeneratedMock>;
}
```

- **Strategy pattern.** The concrete provider is selected from config (`LLM_PROVIDER`); the rest of the app never knows which model runs. `FakeProvider` returns deterministic output for tests and offline dev.
- **Validate before trust.** Providers validate output against `generatedMockSchema` before returning; invalid output → `GenerationValidationError` → bounded retry, then a clean `502` to the client.
- **Cost & latency discipline.** The model returns a schema + a small sample (~5–10 records). Large datasets are expanded **locally** by the data generator from field types, so serving never scales with LLM output size and the free tier is enough.

---

## 6. Cross-cutting concerns

| Concern | Approach |
|---|---|
| **Validation** | Zod at every boundary: HTTP bodies, env at startup, and especially LLM output. |
| **Error handling** | Typed domain errors mapped to HTTP status in one place ([`app.ts` error handler](../apps/server/src/app.ts)); internal detail logged (pino), never leaked to responses. |
| **AuthN/Z** | JWT bearer tokens; `/api/mocks` and `/api/generation` require auth; ownership checked per mock. |
| **Security** | Unguessable `publicId` (nanoid) in live URLs; parameterised queries (Prisma) + fixed catalog queries (introspection); no `eval`; bounded payloads/record counts; rate limiting on runtime. |
| **State** | Per-mock mutable state in Redis keyed by mock id — not in process memory — so serving is stateless where possible. |
| **Observability** | Structured pino logs for served requests and generation calls; `GET /health`. |
| **Dependency injection** | `buildApp({ deps })` receives services/engines; `server.ts` is the composition root. Enables testing with a `FakeProvider` and a test DB via `app.inject()`. |

---

## 7. Technology choices (rationale)

See the table in the [README](../README.md#technology-stack). The guiding principle: **one language end to end (TypeScript, strict)** to keep a solo build coherent, with a shared package so the client and both server planes consume identical types. Fastify was chosen for first-class TS + schema validation; GraphQL Yoga for building schemas dynamically at runtime; Redis for fast per-mock state independent of the primary DB; Prisma for type-safe control-plane persistence.

---

## 8. Scalability & non-functional posture

- **Served latency** target < 200 ms p95 (excluding intentional latency) — achievable because serving is config + Redis, no AI on the path.
- **Horizontal scale** — control plane and REST/GraphQL serving are stateless (state in Redis), so instances can scale out. WebSocket streaming timers are in-process (single-node), a known limitation.
- **Generation** target < 30 s end-to-end for a standard endpoint; enforced by the 25 s provider timeout plus local data expansion.
