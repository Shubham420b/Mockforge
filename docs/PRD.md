# MockForge

**AI-Powered No-Code Mock API Platform**
*Product Requirements Document*

REST • GraphQL • WebSocket

| | |
|---|---|
| **Author** | Shubham Bansal |
| **Reviewer** | Puneet Singh Nanda |
| **Program** | Vibe Coding Initiative |
| **Document Version** | 1.1 |
| **Date** | July 2, 2026 |
| **Status** | For Review |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement](#2-problem-statement)
3. [Goals & Non-Goals](#3-goals--non-goals)
4. [Target Users & Personas](#4-target-users--personas)
5. [Features & Functional Requirements](#5-features--functional-requirements)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Technical Architecture](#7-technical-architecture)
8. [Primary User Flows](#8-primary-user-flows)
9. [Success Metrics](#9-success-metrics)
10. [Delivery Plan — 3-Week Timeline](#10-delivery-plan--3-week-timeline)
11. [Future Scope](#11-future-scope)

---

## 1. Executive Summary

Frontend and backend teams constantly block each other. The frontend is ready to build a screen, but the backend endpoint it depends on does not exist yet. Today, developers work around this with brittle hand-written stubs, static JSON files, or heavyweight tools that demand accounts, config files, or Java. Every one of these options costs time and none of them understands what the developer actually wants to mock.

MockForge removes that friction. A developer describes an endpoint in plain English — "a paginated list of 50 e-commerce orders, each with a customer, line items, and a status" — and within seconds gets a live, shareable HTTP URL returning realistic, structurally consistent data. The same natural-language approach generates GraphQL schemas with working resolvers and stateful WebSocket streams. Developers can then toggle latency, inject error rates, and enable full stateful CRUD behaviour without writing a line of code.

---

## 2. Problem Statement

API mocking is a daily need in modern product teams, yet the available tooling forces an unpleasant trade-off between speed, power, and usability.

- **Blocking dependency:** Frontend work stalls whenever it depends on a backend endpoint that is not built, deployed, or stable yet. This is one of the most common sources of lost engineering time in cross-functional teams.
- **Tools are too basic or too heavy:** Lightweight tools return only static JSON and cannot model realistic behaviour. Powerful tools require accounts, collections, config files, or a Java runtime, and take many clicks to produce a single endpoint.
- **No shared intelligence:** No mainstream tool understands intent. Developers must hand-author every field, relationship, and edge case, even though the data they need is highly predictable.
- **Fragmented protocols:** REST, GraphQL, and WebSocket mocking are handled by different tools, so teams juggle several products and mental models to cover one feature.

The result is wasted time, inconsistent test data, and integration bugs discovered late. MockForge targets this gap directly.

---

## 3. Goals & Non-Goals

### 3.1 Product Goals

1. Enable a developer to generate a working mock endpoint from a natural-language description, typically in under 30 seconds for a standard endpoint.
2. Support REST, GraphQL, and WebSocket mocks as first-class citizens through one consistent interface.
3. Produce realistic, structurally consistent, relationship-aware data rather than random or placeholder values.
4. Let developers configure dynamic behaviour — latency, error rates, conditional responses, and stateful CRUD — with zero code.
5. Make every mock instantly shareable via a live URL.

### 3.2 Non-Goals (Out of Scope for the 3-Week Build)

- Acting as a production API gateway or hosting real production traffic.
- A full billing and subscription system.
- Team collaboration features — shared workspaces, version history, analytics, and role-based access (see Future Scope).
- Native mobile applications; MockForge is delivered as a responsive web dashboard.
- On-premise / self-hosted enterprise deployment packaging.
- Protocols beyond REST, GraphQL, and WebSocket (e.g. gRPC, SOAP) — noted as future scope.

---

## 4. Target Users & Personas

MockForge serves any developer who needs a dependency that does not exist yet. Three primary personas frame the requirements.

### Persona A — Frontend Developer ("Blocked Builder")

- **Needs:** A realistic endpoint to build and demo a UI before the backend is ready.
- **Pain:** Hand-writing stubs, chasing backend for contracts, re-doing work when the real shape differs.
- **Win with MockForge:** Describe the response, get a URL, start building in seconds; swap to the real API later with no rewrite of the UI logic.

### Persona B — Backend Developer ("Contract Publisher")

- **Needs:** To publish a stable contract for consumers while the real service is still in progress.
- **Pain:** Existing tools are slow to configure and hard to keep in sync.
- **Win with MockForge:** Generate REST or GraphQL contracts fast and share a single source of truth via a live URL.

### Persona C — QA / Integration Engineer ("Edge-Case Hunter")

- **Needs:** To test how the client handles latency, errors, and unusual payloads.
- **Pain:** Real backends rarely produce failures on demand.
- **Win with MockForge:** Toggle error rates, inject latency, and script conditional failure responses without touching code.

---

## 5. Features & Functional Requirements

Requirements are grouped by module. Each has a stable ID (FR-x.y) and a priority: **P0** (must-have for the build), **P1** (should-have), **P2** (stretch).

### 5.1 Endpoint Creation

*Endpoints can be created three ways — describe them in plain English, paste an example response, or point at a live database schema. AI enriches any of these by inferring the schema, expanding sample data, or suggesting error cases.*

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | User describes a desired endpoint in plain English and receives a generated schema and sample data. | P0 |
| FR-1.2 | Generation infers field names, types, relationships, and realistic values (names, dates, currencies, IDs). | P0 |
| FR-1.3 | User can refine output conversationally ("add a status field", "make it 100 records"). | P0 |
| FR-1.4 | User can edit any generated field, type, or value manually before saving. | P0 |
| FR-1.5 | Create a mock by pasting an example JSON response; the schema is auto-inferred so data can be expanded and CRUD enabled. | P0 |
| FR-1.6 | System suggests realistic error scenarios (404, 422, 500) for the described resource. | P1 |
| FR-1.8 | Create a mock from a live database schema: introspect a user-supplied PostgreSQL connection (tables, columns, keys, enums — never row data) and generate a REST or GraphQL mock. | P1 |

### 5.2 REST Mocking Engine

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | Serve GET/POST/PUT/PATCH/DELETE on a generated live URL. | P0 |
| FR-2.2 | Support path params, query params, pagination, filtering, and sorting. | P0 |
| FR-2.3 | Stateful CRUD: writes persist for the mock's lifetime so a full create-read-update-delete flow works. | P0 |
| FR-2.4 | Conditional responses based on request (e.g. header/param/body → specific response or status). | P1 |
| FR-2.5 | Configurable response headers and status codes per route. | P1 |

### 5.3 GraphQL Mocking Engine

*GraphQL is a primary, fully supported protocol — held to the same bar as REST.*

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | Generate a GraphQL SDL schema from a natural-language description. | P0 |
| FR-3.2 | Expose a live GraphQL endpoint with a built-in interactive explorer (GraphiQL-style). | P0 |
| FR-3.3 | Auto-generate resolvers returning realistic data honouring the schema's types and relations. | P0 |
| FR-3.4 | Support queries with arguments, nested selections, and pagination patterns. | P0 |
| FR-3.5 | Support mutations that mutate the mock's in-memory state (stateful). | P1 |
| FR-3.6 | Support GraphQL subscriptions over WebSocket for live updates. | P2 |

### 5.4 WebSocket Mocking Engine

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | Provision a live WebSocket endpoint that clients can connect to. | P1 |
| FR-4.2 | Stream scheduled/periodic messages with AI-generated realistic payloads. | P1 |

### 5.5 Dynamic Behaviour Controls

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | Configurable artificial latency (fixed or range) per endpoint. | P0 |
| FR-5.2 | Configurable error injection rate (e.g. 10% of requests return 500). | P0 |
| FR-5.3 | Toggle mock on/off without deleting it. | P1 |
| FR-5.4 | Rate-limit simulation (429 after N requests/window). | P2 |

### 5.6 Sharing & Access

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | Every mock has a stable, shareable public URL. | P0 |
| FR-6.2 | Basic user accounts and authentication to own and manage mocks. | P0 |

---

## 6. Non-Functional Requirements

| Category | Requirement |
|---|---|
| Performance | Served mock responses (excluding intentional latency) return in < 200 ms p95. |
| Generation speed | AI generation of a standard endpoint typically completes in under 30 seconds end-to-end. |
| Scalability | Runtime handles many concurrent mocks; stateless serving layer where possible. |
| Reliability | A live mock URL stays available for the mock's configured lifetime. |
| Security | Authenticated dashboard; mock URLs use unguessable IDs; input validated. |
| Usability | A new user can create their first working mock without documentation. |
| Observability | Structured logs and metrics for served requests and generation calls. |

---

## 7. Technical Architecture

The architecture separates three concerns: the dashboard (create/configure/observe), the generation service (turn language into schemas + data), and the runtime (serve live traffic). This mirrors the author's existing stack — Python, Node.js, PostgreSQL, Redis, React — so it is realistic to deliver in three weeks.

### 7.1 Proposed Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | React + TypeScript | Existing familiarity; rich dashboard UI, GraphQL explorer embed |
| Backend / API | Node.js | Serves the dashboard API and orchestrates generation |
| Generation | LLM API (free tier) | Natural-language → schema, data, resolvers, error scenarios |
| Mock runtime | Node.js service | Serves REST + GraphQL + WebSocket from stored configs |
| Primary DB | PostgreSQL | Mocks, configs, users, request logs |
| State / cache | Redis | Per-mock in-memory CRUD state, rate limits, response cache |

### 7.2 High-Level Flow

1. User describes an endpoint in the dashboard.
2. The generation service sends a structured prompt to the LLM and receives a schema + sample data (validated JSON).
3. The user refines/edits; the finalised config is persisted in PostgreSQL.
4. The runtime loads the config and exposes a live URL (REST route, GraphQL endpoint, or WebSocket).
5. Incoming requests are served from config + Redis state.

### 7.3 Key Design Decisions

- **Config-driven runtime:** mocks are data, not generated code — safer, versionable, and instantly editable.
- **Stateful behaviour lives in Redis** keyed per mock, giving fast CRUD without polluting the primary DB.
- **Generation output is always schema-validated** before it is trusted, so malformed AI responses never reach the runtime.
- **A shared config model** across the three protocols keeps the UI and storage consistent.
- **The LLM is called only at creation/refinement time,** not per request — keeping cost within a free tier and served latency low.
- **To keep generation fast and within free-tier token limits,** the LLM produces the schema plus a small sample (~5–10 records); the requested record count is then expanded locally in code from the inferred field types, so large datasets never depend on LLM output size.

---

## 8. Primary User Flows

### 8.1 Create a REST mock from language

*Sign in → New Mock → choose REST → type description → review generated schema + data → tweak latency/errors → Save → copy live URL → call it.*

### 8.2 Create a GraphQL mock

*New Mock → choose GraphQL → describe the domain → review generated SDL + resolvers → open the built-in explorer → run a query → Save → share endpoint.*

### 8.3 Simulate failure for QA

*Open an existing mock → Behaviour tab → set error rate to 25% and latency to 800 ms → Save → client now sees realistic degraded behaviour.*

---

## 9. Success Metrics

| Metric | Target |
|---|---|
| Time to first working mock | Typically under 30 seconds for a standard endpoint |
| Protocols supported end-to-end | 3 (REST, GraphQL, WebSocket) |
| Generation success rate | AI output passes schema validation ≥ 95% of the time |
| Served response latency (p95) | < 200 ms excluding intentional delay |
| Demo readiness | All P0 features working in a live end-to-end demo |

---

## 10. Delivery Plan — 3-Week Timeline

The build is sequenced so a usable slice exists at the end of every week, with GraphQL landing early enough to be first-class rather than bolted on.

| Week | Focus | Key Deliverables |
|---|---|---|
| Week 1 | Foundation + REST + AI generation | Basic auth, dashboard shell, data model, endpoint creation (text-description and pasted-example modes), LLM generation service, REST runtime with stateful CRUD, latency/error controls, live shareable URL. |
| Week 2 | GraphQL (first-class) | GraphQL schema generation, live endpoint + explorer, resolvers with realistic data, mutations; REST conditional responses and configurable status/headers. |
| Week 3 | WebSocket + polish | WebSocket streaming mocks, rate-limit simulation, UI polish, testing, and end-to-end demo preparation. |

---

## 11. Future Scope

- Team collaboration: shared workspaces/projects grouping related mocks.
- Role-based access within a workspace (owner / editor / viewer).
- Version history with the ability to view and restore previous versions.
- Request logs and per-endpoint analytics (volume, status mix, latency).
- Additional protocols: gRPC, SOAP, Server-Sent Events.
- Team billing, plans, and usage-based limits.
- CI/CD integration and importable mock definitions (OpenAPI in/out).
- AI-assisted contract testing against a real backend for drift detection.
- Chrome extension to capture real traffic and turn it into a mock.

---

*End of Document — MockForge PRD v1.1*
