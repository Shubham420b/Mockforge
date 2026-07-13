# CLAUDE.md — MockForge Engineering Guide

> This file is the standing contract for how code is written in this repository.
> Claude Code reads it on every session. Treat every rule here as a default that
> applies unless I explicitly override it in a specific instruction.
> Keep this file up to date: when we make a lasting architectural or convention
> decision, propose an edit to this file as part of the same change.

---

## 1. Project Overview

MockForge is an AI-powered, no-code platform for creating dynamic mock APIs —
REST, GraphQL, and WebSocket — from plain-English descriptions, pasted example
responses, or request/response pairs. A developer describes what they need and
gets a live, shareable URL returning realistic, structurally consistent data,
with configurable latency, error injection, and stateful CRUD.

The authoritative product spec lives in `/docs/PRD.md`. When a requirement is
referenced by ID (e.g. FR-2.3), it comes from there. If code and PRD disagree,
stop and flag it — do not silently diverge.

**This is a solo, three-week, high-bar build.** The target quality is code that
reads as if written by an engineer with 10+ years of experience: clear,
consistent, well-factored, tested where it matters, and free of gratuitous
cleverness. Equally important: it must actually ship in three weeks, so favour
pragmatism over gold-plating (see §8 YAGNI).

---

## 2. Architecture

Three concerns, kept clearly separated:

1. **Dashboard (web client)** — where users create, configure, and observe mocks.
2. **API / control plane** — auth, persistence, orchestrates AI generation, CRUD
   over mock definitions.
3. **Mock runtime (data plane)** — serves live traffic for each mock (REST route,
   GraphQL endpoint, or WebSocket) from stored configuration.

**Data flow for creation:** user input (text | example | request/response) →
generation service → validated config object → persisted in Postgres → runtime
loads config → live URL served. Per-mock stateful data lives in Redis.

**Non-negotiable architectural rules:**

- **Config-driven runtime.** A mock is _data_ (a validated configuration object),
  never generated/executed code. The runtime interprets config; it does not
  `eval` anything. This is what makes mocks safe, versionable, and editable.
- **The LLM is called only at creation/refinement time, never on the request
  path.** Serving a mock must not depend on an LLM call. Large datasets are
  generated locally in code from the inferred schema, not by asking the LLM for N
  records (see FR-1.6 and the 30-second target).
- **Validate before you trust.** Any output from the LLM is untrusted input.
  Parse and validate it against a strict schema before it is stored or used.
  Reject/retry on invalid output — malformed AI responses must never reach the
  runtime or the database.
- **One shared config model across all three protocols.** REST, GraphQL, and
  WebSocket engines consume the same core mock/config types. Shared types live in
  a shared package, imported by both client and server — never duplicated.
- **Serving layer is stateless where possible.** All per-mock mutable state lives
  in Redis keyed by mock id, not in process memory, so the runtime can scale and
  restart cleanly.

---

## 3. Tech Stack

One language end to end (TypeScript) to keep a solo build coherent.

| Layer             | Choice                          | Why                                                                     |
| ----------------- | ------------------------------- | ----------------------------------------------------------------------- |
| Language          | TypeScript (strict)             | Type safety across the whole stack                                      |
| Monorepo          | pnpm workspaces                 | Share types + provider layer between apps                               |
| Backend / runtime | Node.js + **Fastify**           | Fast, first-class TS, built-in schema validation, plugins               |
| GraphQL           | **graphql-js + GraphQL Yoga**   | Build schemas dynamically at runtime; supports subscriptions/WS         |
| WebSocket         | **ws** (+ Yoga for GQL subs)    | Simple, battle-tested                                                   |
| Database          | PostgreSQL + **Prisma**         | Type-safe queries, migrations, great DX                                 |
| DB introspection  | **pg**                          | Read a user's DB schema at creation time (FR-1.8); not for our own data |
| State / cache     | Redis + **ioredis**             | Per-mock CRUD state, rate limits, response cache                        |
| Validation        | **Zod**                         | TS-first runtime validation; used for LLM output + env + DTOs           |
| Frontend          | React + TS + **Vite**           | Fast dev, modern tooling                                                |
| Server state      | **TanStack Query**              | Caching, fetching, mutations without hand-rolled state                  |
| Forms             | react-hook-form + Zod           | Validated forms with minimal boilerplate                                |
| Styling           | Tailwind CSS                    | Consistent, fast UI; see frontend design notes                          |
| GraphQL explorer  | **GraphiQL** (embedded)         | Satisfies FR-3.2 without building an explorer                           |
| Logging           | **pino**                        | Structured logs, integrates with Fastify                                |
| Testing           | **Vitest** + `fastify.inject()` | Fast unit/integration without port binding; Playwright optional for e2e |
| Lint / format     | ESLint + Prettier               | Enforced, not optional                                                  |
| Git hooks         | Husky + lint-staged             | Quality gates before every commit                                       |

**LLM access:** via a provider abstraction only (see §5). Default provider is a
free-tier model (Gemini Flash or Groq). No provider SDK is imported anywhere
except inside the provider implementation.

Do not add a dependency that is not in this list without proposing it first, with
a one-line justification and a note on bundle/maintenance cost.

---

## 4. Repository Structure

Target layout (confirm exact names in the scaffold plan):

```
mockforge/
├─ CLAUDE.md
├─ docs/
│  └─ PRD.md
├─ packages/
│  ├─ shared/            # shared types, the mock/config model, zod schemas
│  └─ llm/               # LLM provider abstraction (see §5)
├─ apps/
│  ├─ web/               # React dashboard
│  └─ server/            # Fastify: control plane + mock runtime
│     ├─ src/
│     │  ├─ modules/     # feature-first: auth/, mocks/, generation/, runtime/, analytics/
│     │  ├─ runtime/     # rest/, graphql/, websocket/ engines
│     │  ├─ infra/       # db (prisma), redis, config/env, logger
│     │  └─ app.ts
└─ ...
```

**Organise by feature, not by technical layer.** A feature module owns its
routes, service, repository, and types together (`modules/mocks/…`), rather than
scattering them across global `controllers/`, `services/`, `models/` folders.

---

## 5. Core Design Principles

### The LLM provider abstraction (build this early)

Define one interface and depend only on it:

```ts
export interface LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock>;
  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock>;
}
```

- Concrete providers (`GeminiProvider`, `GroqProvider`, `OllamaProvider`) live in
  `packages/llm` and are the _only_ place a vendor SDK/base-URL appears.
- Select the provider via env/config; the rest of the app never knows which model
  is in use. This keeps us on a free tier, swappable, and testable (a
  `FakeProvider` returns canned output in tests).
- Every provider returns data validated against the shared `GeneratedMock` Zod
  schema before returning — invalid output throws a typed error and triggers a
  bounded retry.

### Config-driven, protocol-agnostic core

The mock configuration object is the heart of the system. REST/GraphQL/WS engines
are interpreters of that config. Adding behaviour (latency, errors) means
extending the config + the interpreter, not special-casing call sites.

### Realistic data generation is deterministic code, not the LLM

The LLM produces the _schema_ + a small sample. A local generator (faker-style)
expands to the requested count from the schema. Keep this generator pure and
unit-tested.

---

## 6. Coding Standards

**TypeScript**

- `strict: true`. No implicit `any`. Do not use `any` to silence the compiler —
  model the type correctly or use `unknown` + narrowing.
- Prefer `type`/`interface` for all boundaries (function I/O, API DTOs, config).
- No non-null assertions (`!`) to bypass checks; handle the absent case.
- Derive types from a single source of truth (e.g. `z.infer<typeof schema>`)
  rather than declaring a type and a schema separately.

**Functions & modules**

- Small and single-purpose. If a function needs a paragraph to explain, split it.
- Pure where possible; isolate side effects (I/O, DB, network) at the edges.
- No side effects in module top-level scope.
- Prefer composition over inheritance.

**Naming**

- Intention-revealing names. No abbreviations that aren't universal.
- Booleans read as predicates (`isEnabled`, `hasState`). Functions are verbs.
- File names match their primary export.

**Values & data**

- No magic numbers or strings. Name constants; group protocol/status/limits in
  well-named constant modules or enums.
- Treat data as immutable; avoid mutating parameters. Use readonly where it helps.

**Async**

- `async/await` only; no floating promises (lint enforces this). Always handle
  rejections. Never swallow errors silently.

**Comments**

- Comment the _why_, not the _what_. Delete dead/commented-out code — git is the
  history.

---

## 7. SOLID (applied to MockForge)

- **S — Single Responsibility.** A generation service generates; a repository
  persists; a runtime engine serves. No class/module does two of these.
- **O — Open/Closed.** Adding a new protocol engine or LLM provider means adding a
  new implementation of an existing interface, not editing a switch in ten files.
- **L — Liskov.** Every `LlmProvider` / protocol engine is fully substitutable;
  no caller inspects the concrete type or special-cases one implementation.
- **I — Interface Segregation.** Keep interfaces focused. The runtime depends on a
  narrow `MockConfigReader`, not on the whole persistence layer.
- **D — Dependency Inversion.** High-level modules depend on abstractions
  (`LlmProvider`, `MockRepository`), and concrete implementations are injected.
  This is what makes the code testable without a real DB or a real LLM.

Dependency injection: pass dependencies in (constructor/params). Do not reach for
singletons or import concrete infra directly into business logic.

---

## 8. Design Patterns & YAGNI

Use these where they earn their place: **Strategy** (LLM providers, protocol
engines), **Repository** (data access behind an interface), **Factory** (build the
right engine from a mock's type), **Adapter** (wrap vendor SDKs).

**But do not over-engineer.** This is a three-week build.

- Apply YAGNI: build for the current requirement, not imagined future ones.
  Do **not** pre-build anything listed under Future Scope in the PRD (workspaces,
  RBAC, version history, analytics dashboards, gRPC, billing).
- No abstraction without at least two real call sites needing it. Prefer the
  simplest thing that is clean and testable.
- If you're adding a layer "for flexibility," stop and justify it against a
  concrete FR first.

Cleanliness and pragmatism are not in tension — a senior engineer ships simple,
well-named, well-tested code, not a framework.

---

## 9. Error Handling & Validation

- **Validate all external input at the boundary**: HTTP requests, env vars, and
  especially LLM output. Use Zod schemas; reject early with clear errors.
- Use typed, domain-specific errors (e.g. `GenerationValidationError`,
  `MockNotFoundError`), mapped to correct HTTP status codes in one place.
- Never leak stack traces or internal detail to API responses. Log the detail
  (pino), return a clean, structured error to the client.
- Fail loud in development, degrade gracefully in production paths.
- LLM calls: bounded retries with backoff on invalid/failed output; a hard
  timeout; a clear user-facing message if generation ultimately fails.

---

## 10. Security

- **Never commit secrets.** All keys/URLs come from env, validated at startup.
  Provide `.env.example`; keep `.env` git-ignored.
- Mock URLs use unguessable IDs (e.g. nanoid/uuid), not sequential integers.
- Validate and sanitise every request the runtime receives; never `eval` config
  or user input; guard against unbounded payloads and record counts.
- Parameterised queries only (Prisma handles this) — no string-built SQL.
- Authenticated dashboard endpoints; a user may only access their own mocks.
- Add basic rate limiting on generation endpoints (protects the free-tier key).
- Keep dependencies current; avoid unmaintained packages.

---

## 11. Testing

- **Test the core logic that would be embarrassing to get wrong:** LLM-output
  validation, the schema→N-records generator, config interpretation, stateful
  CRUD, error/latency behaviour. These are pure and cheap to test — cover them.
- Unit tests with Vitest; API/integration tests via Fastify's built-in
  `app.inject()` (no Supertest, no port binding) against the Fastify app using
  a `FakeProvider` and a test DB.
- Tests must not call a real LLM or hit the network.
- A feature is not done until its core paths have tests and they pass.
- Write the test at the same time as the code, not "later".

---

## 12. Git & Commits

- Small, atomic commits — one logical change each. Commit whenever something works.
- **Conventional Commits**: `feat:`, `fix:`, `refactor:`, `test:`, `chore:`,
  `docs:`. Example: `feat(runtime): apply per-endpoint latency to REST responses`.
- Never commit broken code to the main branch. If mid-refactor, keep it on a
  branch.
- Reference FR IDs in the body where relevant.

---

## 13. Tooling & Quality Gates

- Strict `tsconfig` (strict, noUncheckedIndexedAccess, noImplicitOverride).
- ESLint (typescript-eslint, no-floating-promises, import ordering) + Prettier;
  formatting is automated, never argued about.
- Husky + lint-staged: on pre-commit run typecheck + lint + format on staged
  files, and run affected tests. A commit that fails these does not land.
- Env is validated with Zod at process startup; the app refuses to boot on
  missing/invalid config rather than failing mysteriously later.
- Structured logging via pino; no stray `console.log` in committed code.

---

## 14. Working Agreement with Claude Code

This is how we work together on every task. Follow it unless I say otherwise.

1. **Plan before code.** For anything beyond a trivial edit, first propose: the
   approach, the files you'll create/change, and any new dependency — then wait
   for my go-ahead. Do not write the full feature before I've seen the plan.
2. **One vertical slice at a time.** Implement the smallest complete, runnable
   increment. Don't scaffold ten half-features at once.
3. **After each change, tell me how to verify it** (exact command / URL / request
   to run) and what the expected result is. I will actually test it.
4. **Then tell me the commit message** for the working increment.
5. **Explain non-obvious decisions** briefly as you go. I want to understand the
   code I'm shipping, not just receive it.
6. **Ask, don't assume**, when a requirement is ambiguous or the PRD is silent.
7. **Never install a dependency or introduce a new pattern silently.** Justify it.
8. **If a fix fails twice, stop.** Don't pile fixes onto a broken state — propose
   reverting to the last good commit and re-approaching with more context.
9. Keep changes scoped to what I asked. Don't opportunistically refactor
   unrelated code in the same change; suggest it separately.

---

## 15. Definition of Done (per feature)

A feature is complete only when all of these are true:

- Meets the referenced FR(s); behaviour verified manually by me.
- Types are sound; no `any`, no suppressed errors.
- Input validated at the boundary; errors handled and mapped correctly.
- Core logic has passing tests; no real network/LLM in tests.
- Lint, format, typecheck, and tests all pass (pre-commit gate green).
- No secrets, no dead code, no stray logs.
- Committed with a conventional-commit message; CLAUDE.md/PRD updated if a
  decision changed.

---

## 16. Out of Scope (do not build yet)

Per the PRD Future Scope: team workspaces, role-based access, version history,
analytics dashboards, additional protocols (gRPC/SOAP/SSE), billing/plans,
CI/CD integrations, contract-drift testing, browser extension. Do not add code,
schema, or abstractions in anticipation of these.

---

## 17. Commands

<!-- Fill this in immediately after scaffolding so every session has it. -->

- Install: `pnpm install`
- Dev (all): `pnpm dev`
- Typecheck: `pnpm typecheck`
- Lint: `pnpm lint`
- Test: `pnpm test`
- DB migrate: `pnpm db:migrate`
- Build: `pnpm build`
