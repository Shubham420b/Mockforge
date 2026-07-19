# MockForge — Database Design & Data Model

MockForge has **two** distinct data stores plus one *external, read-only* store it introspects:

1. **PostgreSQL (control plane)** — the durable source of truth for **users** and **mock definitions**. Managed with Prisma.
2. **Redis (data plane)** — ephemeral, per-mock **runtime state**: CRUD records, rate-limit counters. Keyed by mock id.
3. **A user's own database** — introspected *once* at creation time for the "from database schema" mode. MockForge only ever **reads** it; it stores no rows and never retains the connection string. (Types in [§5](#5-database-introspection-model).)

---

## 1. ER diagram (control plane)

The control-plane schema is intentionally small: a mock is *data*, so almost all of its richness lives inside the `config` JSON column rather than in relational tables (see [§3](#3-the-mockconfig-model)).

```mermaid
erDiagram
  USER ||--o{ MOCK : owns

  USER {
    string   id PK "uuid"
    string   email UK
    string   passwordHash
    datetime createdAt
    datetime updatedAt
  }

  MOCK {
    string   id PK "uuid"
    string   publicId UK "nanoid, used in live URLs"
    string   name
    enum     protocol "rest | graphql | websocket"
    json     config "full validated MockConfig"
    boolean  isEnabled "default true"
    string   ownerId FK "-> USER.id (cascade delete)"
    datetime createdAt
    datetime updatedAt
  }
```

---

## 2. Prisma schema

Source: [`apps/server/prisma/schema.prisma`](../apps/server/prisma/schema.prisma).

```prisma
model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  mocks        Mock[]
}

model Mock {
  id        String       @id @default(uuid())
  publicId  String       @unique   // unguessable id used in live URLs (FR-6.1)
  name      String
  protocol  MockProtocol
  config    Json                    // the full validated MockConfig
  isEnabled Boolean      @default(true)
  ownerId   String
  owner     User         @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  createdAt DateTime     @default(now())
  updatedAt DateTime     @updatedAt

  @@index([ownerId])
}

enum MockProtocol { rest  graphql  websocket }
```

**Design notes**
- **`config` is a JSON column, not normalised tables.** The mock configuration is a discriminated union validated by Zod *before* it is written; storing it as JSON keeps the runtime a pure interpreter and lets the model evolve without a migration per field. Integrity is enforced at the application boundary, not by the relational schema.
- **`publicId` vs `id`.** `id` is the internal UUID used by the authenticated dashboard; `publicId` is a separate unguessable **nanoid** exposed in live URLs so mocks can't be enumerated (§10 security).
- **`onDelete: Cascade`** — deleting a user removes their mocks.
- **`@@index([ownerId])`** — the list view filters by owner.
- **Password storage** — `passwordHash` only; hashing is argon2 (never plaintext).

---

## 3. The MockConfig model

The heart of the system, defined in [`packages/shared/src/mock-config.ts`](../packages/shared/src/mock-config.ts). It's a **discriminated union on `protocol`**; all three variants share a common core.

### 3.1 Common core (all protocols)

| Field | Type | Notes |
|---|---|---|
| `resource` | `string` | kebab-case id, `^[a-z][a-z0-9-]*$`, 1–64 chars |
| `fields` | `MockField[]` | the data schema, 1–50 fields |
| `sampleRecords` | `object[]` | optional sample data, ≤ 20, default `[]` |
| `recordCount` | `number?` | seed size for the served dataset, 1–1000; defaults to sample count |
| `behavior` | `MockBehavior` | latency / errors / rate limit (default `{ latencyMs: 0, errorRate: 0 }`) |

### 3.2 Per-protocol fields

| Variant | Extra fields |
|---|---|
| `protocol: 'rest'` | `rules: ResponseRule[]` (optional, ≤ 20) — conditional responses |
| `protocol: 'graphql'` | `typeName: string` — PascalCase, `^[A-Z][A-Za-z0-9]*$` |
| `protocol: 'websocket'` | `stream: { intervalMs: number }` — 100–60000 ms, default 1000 |

### 3.3 `MockField`

```
name       string   // ^[A-Za-z][A-Za-z0-9_]*$, 1–64
type       'string'|'number'|'boolean'|'date'|'uuid'|'email'|'url'|'enum'|'object'|'array'
semantic?  string   // hint for realistic data, e.g. "personName", "price"
enumValues? string[] // for type 'enum'
min?/max?  number   // for numeric fields
fields?    MockField[] // for 'object' (nested)
item?      MockField   // for 'array' (element shape)
```

### 3.4 `MockBehavior`

```
latencyMs   number | { minMs, maxMs }   // 0–60000; range picks uniformly
errorRate   number                      // 0–1, proportion of requests that fail
rateLimit?  { maxRequests: 1–10000, windowSeconds: 1–3600 }  // omitted = unlimited
```

### 3.5 `ResponseRule` (REST conditional responses)

```
match:    { method?, path?, headers?, query?, bodyContains? }   // all specified conditions AND together
response: { status: 100–599 (default 200), headers?, body? }
```
First matching rule wins and is returned verbatim; no match falls through to stateful CRUD.

---

## 4. Redis state model (data plane)

Per-mock mutable state lives in Redis, keyed by mock id — **never** in process memory — so the serving layer can restart/scale cleanly.

| State | Purpose | Lifecycle |
|---|---|---|
| CRUD record store | Holds the seeded dataset + any writes (POST/PUT/PATCH/DELETE) for a REST or GraphQL mock | Seeded lazily on first request from `config` (`recordCount` records generated from `fields`); cleared by **Reset state** or config change |
| Rate-limit counters | Requests-per-window per mock, backing the `429` simulation | Expire with the window |

The **Reset state** action (`POST /api/mocks/:id/reset-state`) clears a mock's runtime state so the next request re-seeds fresh data. Saving a new config also re-seeds.

---

## 5. Database introspection model

For the "from database schema" mode, the introspector ([`schema-introspector.ts`](../apps/server/src/modules/generation/schema-introspector.ts)) reduces a live Postgres schema to a minimal, credential-free shape ([`packages/shared/src/database-schema.ts`](../packages/shared/src/database-schema.ts)):

```
DatabaseSchema { tables: DatabaseTable[] }
DatabaseTable  { name, columns: DatabaseColumn[], foreignKeys: ForeignKey[] }
DatabaseColumn { name, dataType, nullable, isPrimaryKey, enumValues? }
ForeignKey     { column, referencesTable, referencesColumn }
```

This is *only* what's needed to map columns → mock fields and foreign keys → relationships. It carries **no credentials, no connection details, and no row data**. The connection is read-only, with 5 s connect and statement timeouts, and is closed immediately after introspection (bounded to 40 tables × 60 columns).

A ready-made demo schema for this mode (a project-management SaaS domain — users, projects, tasks, comments, labels, with enums, a nullable FK, and a many-to-many join) ships in [`demo/project-management.sql`](../demo/project-management.sql) and is served by the `demo-db` container in `docker-compose.yml` on port **5433**:

```
postgresql://demo:demo@localhost:5433/projectmgmt
```
