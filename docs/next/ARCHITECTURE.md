# Architecture: the desk

## Shape

```
/desk/[company]                 the desk (new): status bar, windows, dock, palette, inspector, centres
   └─ window ── iframe ──▶ /c/[company]/<any page>     the existing pages, unchanged, drawn "framed"
/c/[company]/…                  the classic shell (kept): phones, deep links, fallback
```

The desk is a client application in one route. It hosts the existing pages in **same-origin iframes**, one per window. This choice is the central decision (DECISIONS.md D-002):

- All 74 business pages, their server actions, permission checks, PDFs and keyboard habits work inside windows on day one, with no change to business code.
- Each window keeps its own state (a half-filled invoice survives switching workspaces), as on a real desktop.
- A failing page can't take the desk down; the iframe is the error boundary.
- Cost: every window loads the app's client bundle once. This is acceptable on a desk that typically holds 2 to 6 windows; minimised windows stay alive and inactive workspaces are hidden, not unmounted.

## Framed mode

`src/app/layout.tsx` runs a 1-line inline script before paint: inside an iframe it sets `<html data-framed>`. `globals.css` then hides the classic sidebar, top bar and section tabs and removes their padding, so a page fills its window. Nothing on the server changes, and the same URL still works full-page in a browser tab.

`FrameBridge` (client, mounted by the classic `AppShell` only when framed) is the page's side of the bridge:

| Frame → desk message | When |
|---|---|
| `{t:"nav", path, title}` | Every client navigation (window title and inspector follow the page) |
| `{t:"key", combo}` | Desk shortcuts pressed inside the page (Ctrl+K, Ctrl+Alt+arrows, Ctrl+Shift+W …) are forwarded instead of handled twice |
| `{t:"open", href}` | Shift+click on an internal link: open it in a new window |
| `{t:"focus"}` | Pointer down inside the page: bring its window to the front |

Messages are checked by origin and shape (`zod`) on the desk side; anything else is ignored.

## Registries (the extension system)

All in `src/lib/desk/`. A new module plugs in by adding entries, never by editing the shell.

| Registry | File | Entries come from |
|---|---|---|
| Apps | `apps.ts` | `NAV` in `lib/navigation.ts` (each nav item is an app: title, icon, family, default size, shortcut, permission already applied server-side) |
| Commands | `commands.ts` | Apps (open), "+ New" items (create), window, workspace and appearance commands, utilities, and record search (`globalSearch`) |
| Object types | `objects.ts` | Path patterns → `{type, id}` (Invoice, Offer, Customer, Vessel, JobCard, Product …), each with its inspector loader |
| Presets | `presets.ts` | Workspace layouts per role (workshop, till, accounts, overview) |

`Command = { id, title, group, keywords?, icon?, shortcut?, when?(ctx), run(ctx, arg?) }`. `ctx` exposes the window manager, the current company, the focused window's object and the notifier, so a command never imports the shell.

## State

`src/lib/desk/store.ts`: one external store (`useSyncExternalStore`), no new dependency.

```
DeskState v1 {
  version: 1
  workspaces: { id, name, windows: Win[] }[]   // 4 virtual desktops
  active: number
  focus: string | null                            // window id
  prefs: { appearance: "light"|"dark"|"system", wallpaper, reduceMotion, dockSize, focusMode }
  commands: { history: string[], favourites: string[], bindings: Record<combo, commandId> }
}
Win { id, app, href, title, x, y, w, h, z, state: "normal"|"min"|"max", snap?: "left"|"right"|"tl"|"tr"|"bl"|"br", group?: string }
```

Saved to `localStorage["marine.desk.<userId>.<company>"]` (debounced 300ms) and migrated by version on load, so a layout survives reloads and later releases. Server-side sync across devices is a later step (ROADMAP phase 2); it needs a migration and is held for review.

## Server surface added

| Server action | File | Guard |
|---|---|---|
| `inspectObject(company, type, id)` | `lib/actions/desk.ts` | `requireCompany` + `canAccessModule` for the type's module; returns properties, linked records, last 20 audit entries |
| `deskActivity(company, filter)` | same | `requireCompany` + `audit` module (managers/admin) or own entries only |
| `deskRates(company)` | same | `requireCompany`; reads the stored USD/LBP rate |

No endpoint runs shell commands, reads the filesystem or proxies the network. Capabilities a browser can't honestly provide (files on disk, hardware stats, terminal) are not offered.

## Capability boundaries

| Capability | Where it runs | Status |
|---|---|---|
| Windows, workspaces, palette, calculator, date maths | Browser | Built |
| Records, inspector, activity, currency rate | Server actions (Prisma) | Built |
| Clipboard copy | Browser (`navigator.clipboard`, secure context) | Built; paste is the browser's own |
| Notifications | Server notices + in-desk centre | Built; OS push notifications are not used |
| Files on disk, terminal, system monitor | Native runtime | Not offered |
| AI | Provider not configured | Not offered; nothing pretends |

## Phones

Under 768px the desk does not draw windows. It shows a launcher (search, pinned apps, recent records, notices) and opens pages full-screen in the classic shell, which is already responsive. Windows on a 390px screen would be an imitation of a desktop, not a design.
