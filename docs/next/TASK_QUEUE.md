# Task queue

A task is done only when it works, meets the design system, has its states (loading, empty, error, long content), handles errors, passes tests and has been inspected in screenshots.

## Phase 1: design system and new navigation (next, waiting for the owner's command)

1. Get the app running locally on the demo data; Playwright "before" screenshots of every sidebar page (baseline).
2. Tokens in `globals.css` (light, dark, XM and ER accents); type, spacing, radius, elevation, motion.
3. Component library `src/components/ui/`: button, icon button, input, textarea, select, combobox, checkbox, switch, date field, money field, badge/status, card, tabs, dialog, drawer, menu, tooltip, toast, empty state, skeleton, keycap.
4. Data table: sticky header, sorting, aligned figures, selection + bulk bar, density, column visibility, keyboard rows, loading and empty states.
5. List shell and record shell (title, actions, filters bar, saved views, tabs, related panel).
6. Sidebar redesign: groups, favourites, collapse, attention counts, company switcher.
7. Top bar: breadcrumbs, command bar trigger, quick create, notifications, theme switch, user menu.
8. Command bar: pages, records, create actions, commands, fuzzy ranking, recent and favourites, quick answers (calc, VAT, USD↔LBP, dates).
9. Record peek panel from any list.
10. Shortcut sheet generated from the registry.
11. Pilot pages: Customers list and Customer record, fully redesigned.
12. Tests and "after" screenshots; docs updated; commit.

## Drafted ahead (uncommitted)

- `src/lib/desk/calc.ts`: quick answers for the command bar
- `src/lib/desk/registry.ts`: pages and record types (its window presets will be removed)
- `src/lib/actions/desk.ts`: record peek and activity
