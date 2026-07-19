# MockForge — API Reference

Two surfaces, two prefixes:

- **Control plane** — `/api/*` — authenticated JSON API used by the dashboard (auth, mocks CRUD, AI generation).
- **Data plane (runtime)** — `/mock/*` — the *public* live endpoints each mock serves, keyed by an unguessable `publicId`.
- Plus a top-level health check: `GET /health` → `{ "status": "ok" }`.

**Base URL (local dev):** `http://localhost:3001`
**Auth:** control-plane endpoints (except register/login) require `Authorization: Bearer <JWT>`. Runtime endpoints are public — the unguessable `publicId` is the access key.

Types referenced below (`MockConfig`, `MockField`, `GeneratedMock`, …) are defined in [DATABASE.md §3](DATABASE.md#3-the-mockconfig-model).

---

## 1. Auth — `/api`

### `POST /api/auth/register` · public
Register and receive a token.
- **Body:** `{ email: string (valid email), password: string (8–128) }`
- **201:** `{ token: string, user: { id, email } }`
- **409** `EmailAlreadyRegistered` if the email is taken.

### `POST /api/auth/login` · public
- **Body:** `{ email: string, password: string }`
- **200:** `{ token, user: { id, email } }`
- **401** `InvalidCredentials` on bad email/password.

### `GET /api/me` · auth required
- **200:** `{ user: { id, email } }`
- **401** if the token is invalid or the account no longer exists.

---

## 2. Mocks — `/api` · auth required (all)

Every route enforces ownership: a user can only touch their own mocks.

### `GET /api/mocks`
List the caller's mocks (summaries — no `config`).
- **200:** `{ mocks: MockSummary[] }`
  where `MockSummary = { id, publicId, name, protocol, isEnabled, createdAt, updatedAt }`.

### `POST /api/mocks`
Create a mock from a validated config.
- **Body:** `{ name: string (1–100), config: MockConfig }`
- **201:** `MockDetail` = `MockSummary & { config: MockConfig }`.

### `GET /api/mocks/:id`
- **200:** `MockDetail`
- **404** `MockNotFound` if missing or not owned.

### `PUT /api/mocks/:id`
Update name, config, and/or enabled flag. At least one field required.
- **Body:** `{ name?: string, config?: MockConfig, isEnabled?: boolean }`
- **200:** updated `MockDetail`
- **400** if the body is empty; **404** if not found. Saving a new `config` re-seeds runtime state.

### `DELETE /api/mocks/:id`
- **204** No Content; **404** if not found.

### `POST /api/mocks/:id/reset-state`
Clear the mock's Redis runtime state; the next request re-seeds fresh data.
- **204** No Content.

---

## 3. Generation (AI) — `/api/generation` · auth required (all)

All four return a **`GeneratedMock`** = `{ name: string, description?: string, config: MockConfig }`, always Zod-validated before it's returned. On LLM failure or invalid output → **502** `GenerationFailed` (after bounded retry).

### `POST /api/generation/describe`
Natural-language → mock.
- **Body:** `{ protocol: 'rest'|'graphql'|'websocket', description: string }`

### `POST /api/generation/infer`
Infer a schema from a pasted example response.
- **Body:** `{ exampleJson: string (valid JSON), description?: string }`

### `POST /api/generation/from-pair`
Infer from one request→response pair. *(Exposed in the API; not currently wired into the dashboard UI.)*
- **Body:** `{ method: HttpMethod, path: string (1–256), requestJson?: string, responseStatus: number (100–599, default 200), responseJson: string, description?: string }`

### `POST /api/generation/from-database`
Introspect a live Postgres schema and generate from it.
- **Body:** `{ connectionString: string (postgres:// | postgresql://), requirement: string, protocol: 'rest'|'graphql'|'websocket', schemaName?: string (default "public") }`
- **400** `DatabaseIntrospectionFailed` if the DB can't be reached/read. The connection string is used once and never stored. *(WebSocket is not supported for this mode — see [Known Limitations](../README.md#known-limitations).)*

---

## 4. REST runtime — `/mock/:publicId/:resource` · public

Serves a mock's REST engine. **Order of processing:** enabled check → latency → error injection → rate limit → conditional rules → CRUD. Disabled/unknown mock or unknown resource → **404**; rate limited → **429** with a `Retry-After` header; injected fault → **500**.

**Collection** — `/mock/:publicId/:resource`

| Method | Behaviour | Success |
|---|---|---|
| `GET` | List records. Query: `limit` (1–200, default 50), `offset` (≥0, default 0), `sort`, and any other query key = exact-match filter. | **200** `Record[]` |
| `POST` | Create a record (auto-assigned `id`); stateful. Body: any JSON object. | **201** the created record |

**Single record** — `/mock/:publicId/:resource/:recordId`

| Method | Behaviour | Success |
|---|---|---|
| `GET` | Fetch one record. | **200** record / **404** |
| `PUT` | Full replacement. | **200** record / **404** / **409** |
| `PATCH` | Shallow merge. | **200** record / **404** |
| `DELETE` | Remove. | **204** / **404** |

**Custom paths** — `ANY /mock/:publicId/*` : matched only against the mock's conditional **rules**; if a rule matches, its response is returned verbatim, otherwise **404**.

---

## 5. GraphQL runtime — `/mock/:publicId/graphql` · public

Powered by GraphQL Yoga over an SDL + resolvers built from the config at load time. (The static `graphql` segment is registered before the generic REST routes, reserving it.)

- **`GET`** → the interactive **GraphiQL** explorer (HTML).
- **`POST`** → execute an operation. Body: `{ query: string, variables?: object, operationName?: string }`. Response: `{ data?, errors? }`. Supports queries with arguments, nested selections, and **stateful mutations**. Latency/error injection from the mock's `behavior` apply.
- **`OPTIONS`** → CORS preflight.

---

## 6. WebSocket runtime — `/mock/:publicId/ws` · public

- **`GET`** (WebSocket upgrade). Validation runs *before* the upgrade — an unknown or disabled mock is rejected with **404** rather than an accepted socket; a gating failure closes with code **1011**.
- On connection, the server **streams** schema-shaped JSON records to the client every `stream.intervalMs` (100–60000 ms, default 1000). Streaming is server→client; inbound messages are ignored.
- Connect from the CLI: `wscat -c ws://localhost:3001/mock/<publicId>/ws`.

---

## 7. Error responses

Domain errors are mapped to HTTP status in one place ([`app.ts`](../apps/server/src/app.ts)); internal detail is logged, never returned. Shape: `{ error: string, message: string }` (validation errors add `issues`).

| Status | `error` | When |
|---|---|---|
| 400 | `ValidationError` | Zod rejected the request body (includes `issues: [{ path, message }]`). |
| 400 | `DatabaseIntrospectionFailed` | The "from database" connection/read failed (message is credential-safe). |
| 401 | `InvalidCredentials` / `Unauthorized` | Bad login, or missing/invalid token. |
| 404 | `MockNotFound` / `RecordNotFound` | Unknown mock/endpoint or record. |
| 409 | `EmailAlreadyRegistered` / `RecordConflict` | Duplicate email, or a conflicting write. |
| 429 | `RateLimitExceeded` | Runtime rate limit hit (includes `Retry-After` header). |
| 500 | `InjectedError` | Deliberate error injection from the mock's `behavior`. |
| 500 | `InternalServerError` | Unexpected — detail is logged only. |
| 502 | `GenerationFailed` | LLM call failed or produced invalid output after retries. |

---

## 8. Quick examples

```bash
# Register (save the token)
TOKEN=$(curl -s localhost:3001/api/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"me@example.com","password":"password123"}' | jq -r .token)

# Generate a REST mock from a description
curl -s localhost:3001/api/generation/describe \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"protocol":"rest","description":"A list of blog posts with title, author, and body"}'

# ...then POST the returned config to /api/mocks to save it and get a publicId,
# and call the live URL:
curl "localhost:3001/mock/<publicId>/posts?limit=5"
```
