# MockForge — Test Plan

## 1. Objectives

Test the core logic that would be **embarrassing to get wrong** — the parts where a bug ships bad data or a broken mock to a user: LLM-output validation, the schema→N-records generator, config interpretation, stateful CRUD, and the latency/error/rate-limit behaviour. These are largely pure and cheap to test, so they are covered directly.

## 2. Principles

- **No real network, no real LLM.** Tests use the `FakeProvider` (deterministic output) and injected fakes; the Gemini provider is tested against a stubbed `fetch`. This keeps the suite fast, offline, and free.
- **API/integration tests via `fastify.inject()`** — the Fastify app is exercised in-process with no port binding or HTTP client, against a `FakeProvider` and a test database.
- **Dependency injection makes this possible** — `buildApp({ deps })` and injectable clients (e.g. the introspector's `createClient`) let tests substitute fakes for the DB, Redis, and the LLM.
- **Write the test with the code, not "later."** A feature isn't done until its core paths are covered and green (see [CLAUDE.md §11](../CLAUDE.md) and the Definition of Done).

## 3. Tooling

| Concern | Tool |
|---|---|
| Test runner | **Vitest** (`vitest run`) |
| API/integration | Fastify **`app.inject()`** |
| Fakes | `FakeProvider`, injectable DB/Redis/`fetch` |
| Gate (pre-commit) | Husky + lint-staged run typecheck + lint + format + affected tests |

**Run:** `pnpm test` (all workspaces) · `pnpm --filter @mockforge/server test` · `pnpm --filter @mockforge/shared test` · `pnpm --filter @mockforge/llm test`.

## 4. Coverage map

The suite currently comprises **20 test files / 127 tests** across the three testable packages — all passing (17 in `shared`, 8 in `llm`, 102 in `server`). The server suite runs against an auto-migrated `mockforge_test` PostgreSQL database via `app.inject()`. Each file maps to a specific risk area:

### `packages/shared` — the contract
| Suite | Covers |
|---|---|
| `mock-config.test.ts` | The `MockConfig` discriminated union and behaviour schema: valid variants accepted, invalid shapes rejected (bad resource names, out-of-range latency/errorRate/rateLimit, malformed fields/rules). This is the boundary that guards the whole runtime. |

### `packages/llm` — AI output is untrusted
| Suite | Covers |
|---|---|
| `fake-provider.test.ts` | The deterministic provider used everywhere else in tests returns valid `GeneratedMock`s for each generation mode. |
| `gemini-provider.test.ts` | The real provider against a **stubbed `fetch`**: happy path parses the Gemini envelope; malformed/invalid model output throws `GenerationValidationError`; request errors throw `LlmRequestError`. No network is touched. |

### `apps/server` — control plane
| Suite | Covers |
|---|---|
| `app.test.ts` | App assembly, the central error handler (domain error → status mapping), and `GET /health`. |
| `infra/config/env.test.ts` | Zod env validation — the app refuses to boot on missing/invalid config. |
| `auth.service.test.ts` | argon2 hashing, verification, JWT issuance. |
| `auth.routes.test.ts` | Register/login/`me` endpoints, duplicate-email `409`, bad-credential `401`. |
| `mocks.routes.test.ts` | CRUD endpoints, ownership enforcement, validation, `reset-state`. |
| `generation.routes.test.ts` | The four generation endpoints wired to a `FakeProvider`; auth required; error mapping. |
| `generation.service.test.ts` | Orchestration: provider invocation, validation/retry, and (for DB mode) introspection wiring. |
| `schema-introspector.test.ts` | Catalog-row → `DatabaseSchema` assembly with a **fake pg client**: primary/foreign keys, enums, nullable columns, table/column caps, empty-schema error. |
| `pair-rule.test.ts` | Turning a request/response pair into a conditional response rule. |

### `apps/server` — data plane (runtime)
| Suite | Covers |
|---|---|
| `runtime/data/generator.test.ts` | The pure schema→N-records generator: type-correct, semantically realistic values, honouring `recordCount`, enums, nested objects/arrays. |
| `runtime/mock-gate.test.ts` | Cross-cutting gate: enabled check, latency application, error-injection probability, rate-limit `429` + `Retry-After`. |
| `rest/rest.routes.test.ts` | Full REST CRUD lifecycle, pagination/filter/sort, stateful persistence, not-found/conflict paths. |
| `rest/rule-matcher.test.ts` | Conditional-rule matching on method/path/headers/query/body subset; first-match-wins. |
| `graphql/sdl-builder.test.ts` | Building a valid SDL schema from `fields` + `typeName`. |
| `graphql/graphql.routes.test.ts` | Query execution with args/nested selections, stateful mutations, GraphiQL served on GET. |
| `websocket/websocket-runtime.test.ts` | Stream scheduling, payload shape, interval handling. |
| `websocket/websocket.routes.test.ts` | Upgrade gating (unknown/disabled → 404), connection lifecycle. |

## 5. What is intentionally *not* unit-tested

- **The React dashboard** — verified manually against the running app (and via the preview tooling during development). No component test harness in this three-week scope.
- **Live third-party calls** (real Gemini, a real user DB) — excluded by principle; covered by fakes/stubs.
- **Load/performance** — the < 200 ms p95 and < 30 s generation targets are validated by manual/demo observation, not an automated perf suite.

## 6. Definition of Done (testing slice)

A feature is complete only when its core paths have passing tests, no test touches the network or a real LLM, and the pre-commit gate (typecheck + lint + format + affected tests) is green.
