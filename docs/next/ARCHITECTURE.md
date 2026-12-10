# Architecture: the redesign

## Approach

The redesign happens **inside the existing app**, page by page, on branch `next`. Routes, server actions, data functions, permissions, the ledger and PDFs keep working throughout; each page is rebuilt on new shared components and gains its new features beside the existing logic.

```
src/app/globals.css           new tokens (light + dark, company accents), replaces hard-coded colours
src/components/ui/            new component library (buttons, fields, table, badges, dialogs, …)
src/components/layout/        list-page and record-page shells, filters bar, peek panel
src/app/c/[company]/shell/    new sidebar, top bar, command bar, shortcut sheet
src/lib/desk/calc.ts          command-bar answers: arithmetic, VAT, USD↔LBP, dates (pure, tested)
src/lib/desk/registry.ts      pages from the navigation registry; record types from paths
src/lib/actions/desk.ts       record peek (properties, links, history) and activity, permission-checked
```

## Rules

1. **One registry.** `lib/navigation.ts` stays the single source for the sidebar, tabs, "+ New", shortcuts and the command bar. New pages are added there.
2. **Shared layouts.** Every list page uses the list shell and the data table; every record page uses the record shell. No one-off page structures.
3. **Tokens only.** Components use design tokens, never raw colours, so light, dark and both company accents work everywhere.
4. **Business logic untouched.** A redesign changes how a page looks and behaves, not how it posts, numbers or moves stock. New features add new server actions with the same guards (`requireCompany` / `requireModule`, zod input).
5. **Schema changes are reviewed.** A feature that needs a new table or column (e.g. service reminders, time logging) is described in the phase report first; its migration runs only on the local database until the owner approves.
6. **No fake capabilities.** No AI unless a provider is configured; no fake numbers; capabilities the browser can't provide aren't offered.

## Data and environments

- Development: local Docker Postgres `marineos_next_pg` (port 55432) seeded with the demo script. Never the production Supabase.
- Picture uploads need Supabase Storage keys; without them the upload buttons say so (existing behaviour).

## Testing

- Unit: Node's test runner for pure modules (calculator, registry, money formatting).
- Server: permission tests for new server actions.
- UI: Playwright CLI at 1440, 1280, 1024 and 390 px, light and dark, before and after each page; console errors recorded in TEST_REPORT.md.
