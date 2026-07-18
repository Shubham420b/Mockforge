# Handoff: MockForge — AI mock-API dashboard (violet theme)

## Overview
MockForge is an AI-powered, no-code tool for creating dynamic mock APIs (REST, GraphQL,
WebSocket) from plain-English descriptions, pasted example responses, request/response pairs,
or an introspected database schema. A developer describes what they need and gets a live,
shareable URL returning realistic, structurally consistent data, with configurable latency,
error injection, rate limiting, and stateful CRUD.

This bundle is the **hi-fi design** for the authenticated app + auth screens.

## About the design file
`MockForge.dc.html` is a **design reference authored in HTML** (a single prototype), not
production code to paste in. Recreate these screens in the target stack — **React 19 +
TypeScript + Tailwind CSS v4** — using its established patterns, then wire real data/behavior.
The file renders via a small runtime; you don't port the runtime, you read the markup/logic and
reimplement in React.

## Fidelity
**High-fidelity.** Final colors, type, spacing, radii, and interactions. Recreate pixel-close.
Surface the tokens below as CSS variables that swap by theme (Tailwind v4 `@theme inline`
utilities: `bg-surface`, `text-muted`, `border-border`, …), and read them via those utilities
rather than hardcoding hexes.

## Visual direction
Refined, minimal developer dashboard. Single violet accent, dark-first with a working light
theme. Filled primary buttons, soft rounded cards (16px), soft ambient shadows, subtle violet
radial glow at the top of the page in dark mode. Semantic success/danger colors are used
(enabled = green, destructive = red). Inter, then system sans.

## Design tokens (per theme)

| Token | Role | Light | Dark |
|---|---|---|---|
| `background` | page bg | `#f7f7f8` | `#09090b` |
| `surface` | card / panel | `#ffffff` | `#131317` |
| `surface-2` | inset (inputs, code) | `#f4f4f5` | `#1c1c22` |
| `border` | hairline | `#e4e4e7` | `#27272d` |
| `border-strong` | hover border | `#d4d4d8` | `#35353c` |
| `foreground` | primary text | `#18181b` | `#fafafa` |
| `muted` | secondary text | `#52525b` | `#a1a1aa` |
| `faint` | tertiary/meta | `#8a8a93` | `#71717a` |
| `primary` | accent | `#7c3aed` | `#8b5cf6` |
| `primary-hover` | accent hover | `#6d28d9` | `#7c3aed` |
| `primary-foreground` | text on accent | `#ffffff` | `#ffffff` |
| `primary-subtle` | accent tint (badges, active tab) | `#f2ecff` | `#211b34` |
| `primary-strong` | accent text on subtle | `#6d28d9` | `#c4b5fd` |
| `success` | enabled text + dot | `#15803d` | `#4ade80` |
| `success-subtle` | success fill | `#dcfce7` | `#0f2a1a` |
| `danger` | destructive text | `#dc2626` | `#f87171` |
| `danger-subtle` | destructive fill | `#fee2e2` | `#2b1618` |
| `ring` (focus) | violet @ low opacity | `rgba(124,58,237,.35)` | `rgba(139,92,246,.5)` |

- **Radii:** controls 8px (`rounded-lg`), cards 16px (`rounded-2xl`), badges 6px, pills/dots full.
- **Shadows:** soft ambient — 1–3px on cards (light), deeper in dark.
- **Dark glow:** radial `rgba(139,92,246,0.11)` fading to transparent, top-center. None in light.
- **Type:** page title 24px/700; card section title 12px/600 uppercase wide-tracked in `faint`;
  body 14px; meta 12–13px. Monospace for URLs/JSON; live URLs render in `primary-strong`.

## Screens

### 1. Auth (login / register)
Centered, no header. Violet shield logo tile (48px, radius 12px, accent fill), "MockForge"
title (22px/700) + sub-label, then a `surface` card (max-width 380px, radius 16px). Email +
Password inputs (`surface-2` fill, focus → accent border + ring); full-width **filled** primary
submit. Footer link toggles login ⇄ register. Card title switches "Welcome back" /
"Create your account".

### 2. Mocks list (home)
Sticky header + centered `max-width 1024px` main. Title "Your mocks" (24px/700) + subtitle left;
right side has a **rows/grid layout toggle** (segmented) and a filled **"New mock"** button (+ icon).
- **Rows:** vertical list; each row a `surface` card — name (15px/500) · protocol tag · enabled/
  disabled pill · spacer · "Updated {when}" (faint) · chevron. Hover lifts border + shadow.
- **Grid:** `auto-fill minmax(300px,1fr)` cards; name + chevron top, tags row, meta.
- **Sample (6 mocks):** User Directory API (REST, enabled, 2h ago); Product Catalog (GraphQL,
  enabled, yesterday); Checkout Events (WebSocket, enabled, 3 days ago); Auth Tokens (REST,
  **disabled**, 1 week ago); Inventory Feed (REST, enabled, 5 days ago); Analytics Stream
  (WebSocket, enabled, 12 days ago).
- **Tags:** protocol = `primary-subtle` fill / `primary-strong` text, 11px/600 uppercase, radius 6px.
  Enabled pill = `success-subtle` fill + `success` dot/text; Disabled = `surface-2` + `faint`.

### 3. New mock
Back link → title + subtitle → `surface` card.
- **Creation-mode tabs:** *Describe in English*, *Paste example response*, *Request/response pair*,
  *From database*. Active = filled accent.
- **Protocol toggle (Describe & From database only):** REST / GRAPHQL / WEBSOCKET pills; active =
  accent border + `primary-subtle` fill + `primary-strong` text.
- **Mode inputs:** Describe → description textarea; Paste → monospace JSON textarea; Pair → method
  select + path + status + request/response body textareas; From database → masked connection-string
  input + "not stored" note + requirement textarea.
- **Generate:** filled "Generate with AI" (sparkle) → loading (spinner + "Generating…") ~1.5s →
  reveals: Schema-preview card (3-col table: Field mono, Type in accent, Details muted) + Sample-
  data JSON card + Save card (name input + filled "Save & get live URL" + ghost "Discard").

### 4. Mock detail
Back link → header: name (24px/700) + protocol tag + enabled/disabled pill + spacer + secondary
Enable/Disable button. Stacked cards:
- **Live URL:** inset `surface-2` row, monospace URL in `primary-strong` (truncating) + ghost Copy
  button (copy icon → check + "Copied!" ~1.6s). Faint protocol hint: REST → CRUD verbs + `/:id`;
  GraphQL → GraphiQL link; WebSocket → `wscat -c`.
- **Behaviour:** responsive grid `auto-fit minmax(150px,1fr)` numeric fields — Latency (ms),
  Error rate (%), Record count (**hidden for WebSocket**), Rate limit (requests), Rate limit window
  (s) — + secondary "Save behaviour" with transient "Saved" (~2.5s).
- **Schema preview** + **Sample data** cards.
- **Advanced — edit config as JSON:** collapsible (rotating chevron) monospace textarea + secondary
  "Validate & save".
- **Danger zone:** card with `danger-subtle` border + `danger` heading. Secondary "Reset state"
  (refresh icon). "Delete mock": transparent fill, `danger-subtle` border, `danger` text; hover →
  `danger-subtle` fill.

### App chrome (header, all authed screens)
Sticky; `background` @80% + backdrop-blur; bottom border. Left: 28px accent shield tile +
"MockForge" (15px/700). Right: 36px theme-toggle (sun/moon, hover → `surface-2`), muted user email
(hidden < 640px), ghost "Log out". Centered `max-width 1024px`.

## Interactions
- **Nav:** logo/back → list; row click → detail; New mock → new; Save/Discard → list; Log out →
  auth; auth submit → list.
- **Theme toggle:** flips `.dark` class on root; persist in localStorage.
- **List layout toggle:** rows ⇄ grid.
- **Tabs / protocol toggle:** switching resets generated results.
- **Generate:** `generating` → ~1500ms → `generated` (replace with real API call).
- **Copy URL / Save behaviour:** transient confirmations (1.6s / 2.5s).
- **Enable/Disable:** toggles detail mock state + pill.
- **Advanced:** collapse/expand with chevron rotation.
- **Every control has a themed hover; focus ring 2px `var(--ring)` offset 2px; primary buttons
  scale 0.98 on press; ~150ms color transitions.**

## State model
- `theme: 'dark' | 'light'`
- `screen: 'auth' | 'list' | 'new' | 'detail'` (replace with router routes)
- `listLayout: 'rows' | 'grid'`
- `authMode: 'login' | 'register'`
- New mock: `tab`, `protocol`, `generating`, `generated`
- Detail: `current`, `detailEnabled`, `copied`, `behaviourSaved`, `advancedOpen`
- **Data:** mocks list + per-mock schema/sample are static fixtures in the prototype
  (`baseMocks()`, `schemaFor(protocol)`); replace with real fetches. AI-generation and behaviour
  saves are stubs to wire to the backend.

## Assets
- **Icons:** inline thin line SVGs (shield, plus, chevrons, sun/moon, copy, check, sparkle, trash,
  refresh, list/grid). Swap for your icon library if you have one.
- **Fonts:** Inter (with system-sans fallback).
- No photographs.

## Files
- `MockForge.dc.html` — full prototype (all screens + logic).
