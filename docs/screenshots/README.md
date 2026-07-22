# Screenshots

The README references four screenshots from this folder. Add PNGs with these exact names so the links resolve:

| File | Screen | How to get there |
|---|---|---|
| `01-auth.png` | Auth (sign in / register) | Open `http://localhost:5173/login` while logged out |
| `02-mocks-list.png` | Your mocks (dashboard) | The landing screen after signing in — ideally with a few mocks so both the list and a protocol badge are visible |
| `03-new-mock.png` | New mock | Click **New mock**; capture the default "From database schema" tab with the protocol selector |
| `04-mock-detail.png` | Mock detail | Open any saved mock; capture the live URL + behaviour cards |

## How to capture

1. Run the app: `pnpm dev` (server on `:3001`, web on `:5173`).
2. Sign in and navigate to each screen above.
3. Take a screenshot (full window or the main content area):
   - **Linux:** GNOME Screenshot / Flameshot / `PrtSc`.
   - **macOS:** `Cmd+Shift+4` then space to grab the window.
4. Save each into this folder with the filename from the table.

Tips for good docs screenshots:
- Use the **dark theme** (the default) for the hero shots; optionally add a light-mode variant.
- Seed a couple of realistic mocks first (e.g. a REST "Blog Posts API" and a GraphQL mock) so the dashboard looks alive.
- Keep the browser at a normal desktop width (~1280px) so layout matches the described design.
