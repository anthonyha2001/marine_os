# Roadmap: Marine OS, next generation

Work runs **one phase at a time**. Each phase ends with its tests, Playwright screenshots at 1920 / 1440 / 1280 / 1024 / 390 px in light and dark, updated docs, a local commit and a report. The next phase starts only on the owner's command. Nothing is pushed without approval.

| Phase | Name | One-line outcome | Status |
|---|---|---|---|
| 0 | Foundation | The plan: audit, vision, design system, architecture | Done |
| 1 | The desk | Every page of Marine OS opens in a real window on a real desktop | Next |
| 2 | Command engine | One keystroke reaches anything and does anything | Planned |
| 3 | Context | Any record explains itself: what it is, what it's linked to, what happened to it | Planned |
| 4 | Connected work | Work flows from one record to the next without retyping | Planned |
| 5 | Automations | The routine follow-ups happen by themselves, safely | Planned, owner review first |
| 6 | Hardening | Ready to become the default for both companies | Planned |

---

## Phase 0: Foundation (done)

Audit of the repository, product vision and scope, three visual directions and the chosen design system, architecture, decisions, feature inventory, task queue. A local Docker database for development. Commit `52a5c31`.

---

## Phase 1: The desk

**Goal:** open the desk and work in several windows at once, with every existing page available, and find it exactly as you left it.

### Tasks

1. **Framed mode.** An inline script marks pages loaded inside a window (`html[data-framed]`); CSS hides the classic sidebar, top bar and tabs so a page fills its window. The same URL still opens normally in a browser tab.
2. **Frame bridge.** A small client component inside the classic shell reports navigation and title changes, forwards desk shortcuts, opens Shift+clicked links in a new window and brings its window to the front on click. Messages are checked by origin and shape.
3. **Desk route `/desk/[company]`.** Signed-in, company-checked (`requireCompany`); the app list is built on the server from the navigation registry, so it is already limited to what the person may open.
4. **Store.** Windows, workspaces, preferences; saved per person and company; versioned and migrated; a broken save starts fresh instead of breaking the desk.
5. **Windows.**
   - Title bar with app icon, live page title, back/forward, reload, "open in tab", minimise, maximise, close.
   - Drag by the title bar; resize from all 8 edges and corners; minimum size; kept on screen.
   - Snapping: drag to an edge for halves, a corner for quarters, the top for maximise, with an accent-tinted preview. Ctrl+Alt+arrows snap from the keyboard. Double-click the title to maximise or restore.
   - States: loading (thin progress line under the title), page error (message, Reload, Open in tab), signed out (link to login).
   - Focus: the front window has a stronger frame; clicking inside a page focuses its window.
6. **Dock.** Pinned apps, running dots, minimised windows as thumbnails labelled with their title, the launcher button. Right-click: pin/unpin, new window, close all. Magnification is off; a calm 2px lift on hover.
7. **Launcher.** Every app grouped by family (Sales, Customers, Workshop, Till, Buying, Stock, Money, Books, Web, People, System), typed filter, keyboard navigation, Enter opens, Shift+Enter opens beside the current window.
8. **Status bar.** Company mark and switcher (admins), workspace indicator, clock (Beirut time), user menu (classic view, sign out), entry points that later phases fill (search, notifications, control centre).
9. **Workspaces.** Four, named and renamable; Ctrl+Alt+1..4 and the status-bar indicator; windows can be sent to another workspace; inactive workspaces stay alive in the background so unsaved forms survive.
10. **Look.** Chart Room (light) and Night Watch (dark) chrome tokens; the seeded contour wallpaper per company (XM and ER get different seabeds); plain and grid wallpapers; reduced motion respected; motion as specified in DESIGN_SYSTEM.md.
11. **Phone (< 768 px).** No windows. A launcher home: search field, pinned apps, all apps by family, notices. Tapping opens the page full-screen in the classic shell, which is already responsive.
12. **Entry point.** "Open desk" in the classic top bar. The classic view stays the default.
13. **Tests.** Unit tests for store operations, snapping maths, migrations and the registry; Playwright CLI flows (open, drag, snap, minimise, restore, switch workspace, reload and find the layout intact) with screenshots.

**Exit criteria:** every sidebar page opens and works inside a window; the layout survives a reload; no console errors; screenshots reviewed at all five widths in both appearances.

---

## Phase 2: Command engine

**Goal:** Ctrl+K becomes the centre of the system. It finds, opens, creates, calculates and arranges.

### Tasks

1. **Command registry.** `Command = {id, title, group, keywords, icon, shortcut, when(ctx), run(ctx, arg)}`. Sources: apps (open), "+ New" items (create), windows (close, minimise, snap, move to workspace, focus next), workspaces, appearance, utilities, records.
2. **Ranking.** Fuzzy matching on title and keywords (initials, word starts, typos of one letter), boosted by recent use and favourites; results grouped and capped per group.
3. **Records.** The existing `globalSearch` (products, services, customers, suppliers, offers, invoices, purchase orders) extended to vessels and job cards. Enter opens the record in a window; Shift+Enter opens it beside the current one.
4. **Utilities, answered as you type** (drafted in `src/lib/desk/calc.ts`):
   - Arithmetic: `1250*3 - 400`, `12.5%`, `2k + 350`.
   - VAT: `vat 1200` → $1,332.00; `1332 incl vat` → net and VAT.
   - Currency at the company's stored rate: `250 usd to lbp`, `4.5m lbp`. When no rate is set it says so; it never guesses.
   - Dates: `today + 30 days`, `in 3 weeks`, `days until 15/1/2027`, `1/12/2026 to 15/1/2027`.
   - Enter copies the result.
5. **Multi-step commands.** "Open X beside Y", "Arrange: left / right", "Tile all", "Close all in workspace", "Open preset: Workshop".
6. **Memory.** Command history (last 50), favourites (star with Ctrl+D), recent records; empty palette shows favourites, recent and suggestions for the focused window.
7. **Custom shortcuts.** Bind any command to a key combination; conflicts detected; F-keys and existing shortcuts kept.
8. **Window switcher.** Ctrl+` cycles windows in the order last used, with titles and app icons; release to switch.
9. **Shortcut sheet.** `?` lists every command with a shortcut, generated from the registry so it can't go stale.
10. **Tests.** Ranking, calculator edge cases (bad input, no rate, division by zero), bindings; Playwright flows for each command type.

**Exit criteria:** every action available by pointer is also a command; answers appear within 50 ms for local commands and 300 ms for records; no command exists that does nothing.

---

## Phase 3: Context

**Goal:** any record explains itself without leaving the work, and the day's activity is visible.

### Tasks

1. **Object inspector.** A side panel (Ctrl+I) for the focused window's record: status, key properties, linked records (customer ↔ vessels ↔ job cards ↔ offers ↔ invoices ↔ receipts), and its own history from the audit log. Supported first: invoices, offers, customers, vessels, job cards, products, services, purchase orders, purchases; other types show their history. Server code drafted in `src/lib/actions/desk.ts`, permission-checked per record type.
2. **Activity timeline.** The audit log as a feed: grouped by day, filter by record type and person, text search, "load older", click to open the record. Managers see everyone; others see their own actions.
3. **Notification centre.** The existing notices (overdue invoices, low stock, due job cards, cheques, appointments, unread customer messages) in a panel with a count on the status bar; items open the right page in a window; "seen" remembered; held in focus mode.
4. **Control centre.** Appearance (light, dark, system), wallpaper, reduce motion, focus mode, dock pins, reset this workspace.
5. **Focus mode.** Dims everything behind the front window, hides the dock until hovered, holds notifications until it ends.
6. **Tests.** Permission tests (a cashier can't inspect an invoice), empty, error and long-content states; screenshots.

**Exit criteria:** the inspector never shows data the person couldn't open as a page; timeline and notices match the database.

---

## Phase 4: Connected work

**Goal:** a record leads to the next piece of work in one action, with the existing business rules doing the work.

### Tasks

1. **Object actions registry.** Each object type declares its actions, shown in the inspector, the palette and the window's menu:
   - Customer → New offer, New job card, New invoice, Statement, Add vessel.
   - Vessel → New job card, Book appointment, Service history.
   - Offer → Duplicate as revision, Create job card, Invoice it, Share link.
   - Job card → Invoice it, Open vessel, Open customer.
   - Invoice → Record payment, Credit note, Send, PDF.
   - Product → Order from supplier, Adjust count, Price history.
   Every action uses the existing pages and server actions (pre-filled through their URL parameters); no business rule is re-implemented.
2. **Open beside.** Actions open their result beside the source window as a group, so the two move together.
3. **Drag and drop.** Drag a record from the inspector or the timeline onto the dock or another window to open it there; drag a window onto a workspace dot to move it.
4. **Role presets.** Workshop, Counter, Accounts, Sales desk, Buying, Overview (drafted in the registry), offered on a person's first visit by role, and editable: save the current arrangement as a preset.
5. **Dark pages.** Dark appearance for the pages inside windows: remap the theme tokens and the Tailwind slate scale under `html[data-appearance=dark]`, then fix the remaining hard-coded colours page by page, checked in screenshots.
6. **Clipboard.** "Copy number", "Copy link", "Copy as text" on records, using the browser clipboard.
7. **Tests.** Each action end to end on demo data.

**Exit criteria:** the common chains (customer → offer → job card → invoice → payment) take one action per step from the desk; every page passes a contrast check in dark.

---

## Phase 5: Automations (owner review before any code)

**Goal:** routine follow-ups happen on their own, visibly and safely.

### Proposed shape (for the review)

- **Rules** = trigger (an audit event, such as "JobCard status → DONE"), conditions (company, customer, amount), actions (create a draft, notify a role, send the portal message).
- **Drafts only.** An automation never posts to the ledger or moves stock by itself; it prepares a draft for a person to confirm.
- **Run history.** Every run is recorded (inputs, result, errors); dry run before enabling.
- **Starter rules:** job card done → draft invoice and notify the cashier; offer accepted in the portal → job card draft; invoice overdue 30 days → reminder in the notification centre; stock below minimum → draft purchase order line.
- **Visual builder** in a window: trigger, conditions, actions as a vertical flow, with a test panel.

Needs a new table (rules and runs), so it waits for the owner's approval of the design and the migration.

---

## Phase 6: Hardening

**Goal:** the desk is ready to become the default.

### Tasks

1. Accessibility pass with web-design-guidelines on every desk component (labels, focus order, live regions, contrast, keyboard-only run of all flows).
2. Performance budget: desk first paint < 1 s on the shop PCs, window open < 300 ms, memory with 8 windows measured; lazy load of non-visible workspaces if needed.
3. Layouts synced to the server so they follow a person between PCs (new table; approval required).
4. Full automated suite: unit, server-action permission tests, Playwright regression flows with stored screenshots.
5. Documentation: user guide (shortcuts, workspaces, commands), extension guide (adding an app, command, object type, action, automation).
6. Rollout proposal: desk as the default on desktop for a pilot role, feedback, then both companies.

**Exit criteria:** owner signs off the pilot.

---

## Not planned

Developer Studio, network diagnostics, terminal, media studio, research studio, generic file manager, and an AI workspace without a configured provider. See VISION.md.
