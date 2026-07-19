# MockForge — User Guide

A walkthrough of the dashboard for the person *using* MockForge to create mocks. No code required.

The dashboard is a responsive web app, **dark-first** with a light/dark toggle in the header (your choice is remembered). Local dev runs it at **http://localhost:5173**.

---

## 1. Sign in

- **Register** with an email and a password (8–128 characters), or **sign in** if you already have an account.
- You stay signed in across reloads; **Log out** is in the header.
- Every mock you create is private to your account.

---

## 2. Your mocks (dashboard)

The landing screen lists your mocks. Each shows its **name**, a **protocol badge** (REST / GraphQL / WebSocket), an **enabled/disabled** status, and when it was last updated.

- Toggle between **list** and **grid** layouts (top-right).
- Click any mock to open its detail page.
- **New mock** (top-right) starts creation.
- First time here? You'll see an empty state with a button to create your first mock.

---

## 3. Create a new mock

Click **New mock**. Pick a creation method (tab), optionally choose a **protocol**, provide input, then **Generate with AI**.

### Method 1 — Describe in English
Type what you want in plain language and choose a protocol (REST, GraphQL, or WebSocket).

> *"A REST API for a team task manager. Each task has a title, status (todo, doing, done), a due date, and an assignee with a name and email."*

### Method 2 — Paste example response
Paste an example JSON body; MockForge infers the schema so it can expand data and enable CRUD. You can add optional **context** (a sentence about what the data is) to improve results.

```json
[{ "id": 1, "name": "Ada Lovelace", "role": "admin", "active": true }]
```

### Method 3 — From database schema
Point MockForge at a live **PostgreSQL** connection string and describe what you want. It reads only your **schema** (tables, columns, keys, enums) — never your rows — and never stores the connection string. Available for **REST and GraphQL**.

- **Connection string:** `postgres://user:pass@host:5432/dbname`
- **Requirement:** *"A paginated list of orders joined to their customer, most recent first."*

> **Tip (privacy):** use a read-only database user, and prefer a dev/staging database. Only your schema shape is sent for generation. The server must be able to *reach* the database over the network (e.g. localhost, VPN, or an SSH tunnel).

### Review and save
After generating, you'll see a **preview** of the schema and sample data. If it's not right, tweak your input and **Regenerate**. When you're happy, give the mock a **name** and click **Save & get live URL** — you'll land on its detail page.

---

## 4. Mock detail — configure & share

### Live URL
The top card shows your mock's **shareable live URL**, with a one-click **Copy** button and a protocol-specific hint:
- **REST** — supports GET/POST/PUT/PATCH/DELETE; append `/:id` for a single record.
- **GraphQL** — a link to the built-in **GraphiQL** explorer to run queries interactively.
- **WebSocket** — a ready-to-paste `wscat` command.

### Behaviour
Tune how the mock behaves, then **Save behaviour**:
- **Latency** — add artificial delay (ms).
- **Error rate** — a percentage of requests that fail with a 500 (great for QA).
- **Record count** — how many records to seed (REST/GraphQL).
- **Rate limit** — N requests per window; extra requests get `429` with a `Retry-After`.

### Enable / Disable
Toggle a mock off without deleting it — a disabled mock's live URL returns 404 until re-enabled.

### Config preview & Advanced
See the full schema and sample data. Under **Advanced**, you can edit the raw config JSON directly; it's validated before saving, and saving re-seeds the runtime data.

### Danger zone
- **Reset state** — clears the mock's stored data so the next request re-seeds fresh records.
- **Delete mock** — permanently removes the mock and its live URL (with a confirmation).

---

## 5. Using your mock

Once saved and enabled, call the live URL from anything — your app, `curl`, Postman, a browser:

```bash
# REST — list, then create
curl "http://localhost:3001/mock/<publicId>/posts?limit=5"
curl -X POST "http://localhost:3001/mock/<publicId>/posts" \
  -H 'content-type: application/json' -d '{"title":"Hello"}'

# GraphQL — open the explorer in a browser
open "http://localhost:3001/mock/<publicId>/graphql"

# WebSocket — stream messages
wscat -c "ws://localhost:3001/mock/<publicId>/ws"
```

Writes persist for the mock's lifetime (until you Reset state or change the config), so a full create-read-update-delete flow works end to end.

---

## 6. Tips

- **Stuck generating?** Regenerate with a more specific description, or paste a representative example.
- **Simulating failures for QA?** Set an error rate (e.g. 25%) and latency (e.g. 800 ms) in Behaviour.
- **Sharing a contract?** Send a teammate the live URL; GraphQL consumers can explore it via GraphiQL.
- **Something not working?** See [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
