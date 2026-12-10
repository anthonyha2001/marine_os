# Task queue

Ordered. A task is done only when it works, meets the design system, has its states, handles errors, passes tests and has been inspected in screenshots (see VISION.md and the definition of done in the brief).

## Phase 1: the desk (next)

1. Framed mode: inline script sets `html[data-framed]`; classic sidebar, top bar and tabs hidden inside windows.
2. `FrameBridge` in the classic shell: nav, key, open and focus messages to the desk (origin and shape checked).
3. `/desk/[company]` route: auth through `requireCompany`, app registry built from `navFor` on the server.
4. Desk store wired (drafted: `src/lib/desk/store.ts`), persisted per user and company.
5. Window component: title bar, drag, 8-way resize, double-click to maximise, snap preview and snap, minimise, close, focus ring, iframe with loading and error states.
6. Dock: pinned apps, running indicators, minimised windows, launcher button.
7. Launcher: all apps by family, typed filter.
8. Status bar: company switcher, workspace dots, clock, user menu, link back to the classic view.
9. Four workspaces with Ctrl+Alt+1..4 and slide transitions.
10. Contour wallpaper (seeded SVG per company), light and dark chrome tokens, reduced motion.
11. Phone (< 768px): launcher home with search, pinned apps and notices; pages open full-screen in the classic shell.
12. Tests: unit (store, snap maths, registry), Playwright at 1920, 1440, 1280, 1024 (tablet) and 390.
13. Entry point: "Open desk" in the classic top bar; the classic view stays the default until the owner decides.

## Drafted ahead (uncommitted, part of phases 1 to 3)

- `src/lib/desk/store.ts`: state, migrations, window operations, snapping maths
- `src/lib/desk/registry.ts`: apps from navigation, object types from paths, presets
- `src/lib/desk/calc.ts`: arithmetic, VAT, USD↔LBP, date maths (phase 2)
- `src/lib/actions/desk.ts`: inspector, activity, rate (phase 3)

## Later phases

See ROADMAP.md; each phase's tasks are written out when it starts.
