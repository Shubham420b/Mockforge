# MockForge — Design Context for Claude Design

> **How to use this:** paste this whole document into Claude Design as context/background,
> then prompt it for specific screens (see "Prompts to try" at the end). It captures the
> product, the exact design tokens, the component vocabulary, and the tech constraints so
> generated designs are on-brand and map cleanly back to the real React + Tailwind v4 code.

---

## 1. Product

**MockForge** is an AI-powered, no-code platform for creating dynamic **mock APIs** — REST,
GraphQL, and WebSocket — from plain-English descriptions, pasted example responses,
request/response pairs, or an introspected database schema. A developer describes what they
need and gets a **live, shareable URL** returning realistic, structurally consistent data,
with configurable latency, error injection, rate limiting, and stateful CRUD.

**Audience:** software developers (frontend/backend), so the tone is precise, technical, and
calm — a professional developer tool, not a consumer app. Think Linear / Vercel / Stripe
dashboard, not a marketing site.

**Core objects:** a *mock* has a name, a protocol (REST/GraphQL/WebSocket), an enabled/disabled
state, a live URL, a schema (fields + types), sample data, and behaviour settings.

---

## 2. Aesthetic direction

- **Refined minimal.** Generous whitespace, subtle borders, soft shadows, crisp type.
- **Confident single accent:** violet. Used for primary actions, active states, links, focus.
- **Dark is the default**, with a light theme available via a header toggle. Both must be
  fully designed — never assume light-only.
- **Depth is subtle:** rounded cards (`1rem`), soft shadows, and in dark mode a faint violet
  radial glow at the top of the page. No heavy gradients, no glassmorphism.
- **Readability is a hard rule:** every text color must be AA-contrast against its surface in
  both themes. Never place muted text on a saturated fill.

---

## 3. Design tokens (the palette — use these exact values)

Colors are semantic tokens that swap between themes. **Design with the token names**, and use
these hex values. (In code they are CSS variables consumed via Tailwind utilities like
`bg-surface`, `text-muted`, `border-border`.)

| Token | Role | Light | Dark |
|---|---|---|---|
| `background` | page background | `#f7f7f8` | `#09090b` |
| `surface` | card / panel background | `#ffffff` | `#131317` |
| `surface-2` | inset (inputs, code blocks, nested) | `#f4f4f5` | `#1c1c22` |
| `border` | default hairline border | `#e4e4e7` | `#27272d` |
| `border-strong` | hover / emphasized border | `#d4d4d8` | `#35353c` |
| `foreground` | primary text | `#18181b` | `#fafafa` |
| `muted` | secondary text, labels | `#52525b` | `#a1a1aa` |
| `faint` | tertiary text, placeholders, meta | `#8a8a93` | `#71717a` |
| `primary` | accent (buttons, active) | `#7c3aed` | `#8b5cf6` |
| `primary-hover` | accent hover | `#6d28d9` | `#7c3aed` |
| `primary-foreground` | text on accent | `#ffffff` | `#ffffff` |
| `primary-subtle` | accent-tinted fill (badges, active tab) | `#f2ecff` | `#211b34` |
| `primary-strong` | accent text on subtle/neutral | `#6d28d9` | `#c4b5fd` |
| `success` | enabled / success text + dot | `#15803d` | `#4ade80` |
| `success-subtle` | success fill | `#dcfce7` | `#0f2a1a` |
| `danger` | destructive / error text | `#dc2626` | `#f87171` |
| `danger-subtle` | destructive fill / border tint | `#fee2e2` | `#2b1618` |

- **Focus ring:** violet at low opacity (`rgba(124,58,237,.35)` light / `rgba(139,92,246,.5)` dark), 2px.
- **Dark-mode page glow:** radial `rgba(139,92,246,0.10)` fading to transparent, anchored top-center. None in light.

---

## 4. Foundations

- **Typography:** system UI sans stack (Inter if available, else system-ui). Weights: 400 body,
  500 medium (buttons/labels), 600 semibold (badges/section titles), 700 bold (page titles).
  - Page title: ~24px bold, tight tracking. Section title (card header): ~12px semibold,
    uppercase, wide tracking (`0.08em`), in `faint`. Body: 14px. Meta/labels: 12–13px.
  - Monospace (URLs, code, JSON): system mono stack; live URLs render in `primary-strong`.
- **Radii:** inputs & buttons `0.5rem` (`rounded-lg`); cards `1rem` (`rounded-2xl`);
  badges `0.375rem` (`rounded-md`); pills / dots fully round.
- **Spacing:** 4px base scale. Card padding 20–24px. Field gap ~16px. Page max width **1024px**
  (`max-w-5xl`), centered, with 24px horizontal padding and ~40px top padding.
- **Shadows:** soft and low — a 1–3px ambient shadow on cards in light; slightly deeper in dark.
  Buttons: subtle `sm` shadow. Nothing dramatic.
- **Icons:** thin line icons (1.5–2.2px stroke, rounded caps), ~16px in UI, inline SVG. Logo
  mark is a shield glyph on a violet rounded square.
- **Motion:** 150–200ms color transitions; primary buttons scale to `0.98` on press.

---

## 5. Component vocabulary

Design with these; don't invent parallel components. Each notes anatomy, variants, states.

- **Button — primary:** solid `primary` fill, `primary-foreground` text, `rounded-lg`,
  ~14px medium, `px-4 py-2`, subtle shadow; hover → `primary-hover`; press → scale 0.98;
  disabled → 50% opacity. Optional leading 16px icon.
- **Button — secondary:** `surface` fill, `border` hairline, `foreground` text; hover →
  `surface-2` fill + `border-strong`.
- **Button — danger:** transparent fill, `danger-subtle` border, `danger` text; hover →
  `danger-subtle` fill. Used only in the Danger zone and destructive confirms.
- **Input / textarea / select:** `surface-2` fill, `border`, `rounded-lg`, 14px, `faint`
  placeholder; focus → `primary` border + focus ring. Labels above in `muted`.
- **Card:** `surface` fill, `border`, `rounded-2xl`, soft shadow, 20–24px padding. Optional
  header: small uppercase wide-tracked title in `faint`. This is the primary content container.
- **Protocol badge:** small `rounded-md` chip, `primary-subtle` fill, `primary-strong` text,
  11px semibold uppercase. Values: `REST`, `GRAPHQL`, `WEBSOCKET`.
- **Enabled badge:** pill with a leading status dot. Enabled → `success-subtle` fill,
  `success` text + dot. Disabled → `surface-2` fill, `faint` text + dot.
- **Live URL field:** inset `surface-2` row, `rounded-lg`, monospace URL in `primary-strong`
  (truncating), with a small "Copy" ghost button (copy icon → check + "Copied!" in `success`).
- **Segmented tabs (creation modes):** row of pill buttons; active → `primary` fill +
  `primary-foreground`; inactive → `muted` text, hover `surface-2`.
- **Protocol toggle:** row of bordered pill buttons; active → `primary` border +
  `primary-subtle` fill + `primary-strong` text; inactive → `border` + `muted`.
- **Schema preview table:** 3 columns — Field (mono, `foreground`), Type (`primary-strong`),
  Details (`muted`, e.g. enum values or a semantic hint). Header row in `faint` uppercase.
  Nested fields indent; row separators are `border` hairlines.
- **Sample-data / JSON block:** `surface-2`, `border`, `rounded-lg`, monospace, `muted`,
  scrollable with a subtle themed scrollbar.
- **Theme toggle:** 36px square, `border`, `rounded-lg`, `muted` sun/moon icon; hover →
  `surface-2` + `foreground`.
- **Header (app chrome):** sticky, `background` at 80% opacity with backdrop blur, bottom
  `border`. Left: violet shield logo mark + "MockForge". Right: theme toggle, user email
  (`muted`, hidden on mobile), "Log out" ghost button. Content is `max-w-5xl` centered.

---

## 6. Screens & information architecture

Redesign or extend these; keep the IA. All authenticated screens sit inside the sticky header
+ centered `max-w-5xl` main.

1. **Auth (login / register)** — centered, no header. Violet shield logo mark, "MockForge"
   title, sub-label, then a `surface` card with Email + Password inputs and a full-width
   primary submit. Footer link toggles login ↔ register (violet link). Errors in `danger`.

2. **Mocks list (home)** — page title "Your mocks" + a one-line `muted` subtitle, and a
   primary "New mock" button (with + icon) on the right. Below: a vertical list of mock cards,
   each a single row: name (`foreground` medium) · protocol badge · enabled badge · pushed to
   the right, an updated-date in `faint` and a chevron; hover lifts the border + shadow.
   Empty state: a centered card with a violet-subtle icon tile, an explainer line, and a
   "Create your first mock" button.

3. **New mock** — page title + subtitle. A `surface` card containing:
   - Four **creation-mode tabs**: *Describe in English*, *Paste example response*,
     *Request/response pair*, *From database*.
   - For *Describe* and *From database*: a **protocol toggle** (REST / GRAPHQL / WEBSOCKET).
   - Mode-specific inputs (a description textarea; or an example-JSON textarea; or
     method+path+status+request/response bodies; or a masked DB connection string + a
     requirement textarea with a "not stored" note).
   - A primary "Generate with AI" button (shows a loading state).
   - After generation: a **schema preview** (the table) + a **sample-data JSON** card, a
     **Behaviour** card (see below), and a **Save** card (name input + "Save & get live URL"
     + Discard).

4. **Mock detail** — title + protocol badge + enabled badge, and a right-aligned
   Enable/Disable secondary button. Then cards, top to bottom:
   - **Live URL** — the live-URL field + a `faint` protocol-specific hint (REST: CRUD verbs;
     GraphQL: a GraphiQL link; WebSocket: a `wscat` snippet).
   - **Behaviour** — a responsive grid of numeric fields: Latency (ms), Error rate (%),
     Record count (hidden for WebSocket), Rate limit (requests), Rate limit window (seconds);
     plus a "Save behaviour" button and a `success` confirmation note.
   - **Schema preview** + **Sample data**.
   - **Advanced — edit config as JSON** — a collapsible monospace editor with Validate & save.
   - **Danger zone** — Reset state (secondary) and Delete mock (danger) buttons.

---

## 7. Tech constraints (so generated code maps back)

- **React 19 + TypeScript**, **Tailwind CSS v4**. Tokens are CSS variables surfaced as Tailwind
  utilities via `@theme inline` (e.g. `bg-surface`, `text-muted`, `text-primary-strong`,
  `border-border`). Dark mode is **class-based** (`.dark` on `<html>`), not `prefers-color-scheme`.
- Prefer expressing colors as these **semantic tokens**, not raw hex or Tailwind palette names
  (`slate-*`/`indigo-*`) — that's how the real codebase stays themeable.
- Icons are **inline SVG** (no icon library dependency). Keep to thin line icons.
- No external fonts/CDNs assumed; system font stack.
- Components live in a shared `ui` module (`Card`, `Button` variants via class helpers,
  `ProtocolBadge`, `EnabledBadge`, `FieldLabel`, `LiveUrl`, `CopyButton`, `ThemeToggle`, …).

---

## 8. Prompts to try in Claude Design

Paste this document first, then prompt with things like:

- "Using the MockForge design system above, design the **Mocks list** screen in **dark mode**,
  with 6 mocks of mixed protocols and one disabled. Then show the **light** variant."
- "Redesign the **New mock** screen with the four creation-mode tabs and the 'From database'
  mode selected, showing the connection-string field and requirement textarea."
- "Design the **Mock detail** screen for a GraphQL mock, including the Live URL card with a
  GraphiQL link, the Behaviour grid, and the schema preview table."
- "Propose an improved **empty state** for the Mocks list that still uses the violet accent,
  `surface` card, and the shield motif."
- "Design a **dashboard/analytics** view (new screen) consistent with these tokens and
  components — request counts per mock, recent traffic — dark and light."

Keep every request anchored to the tokens and components above so the output stays on-brand and
translatable to the codebase.
