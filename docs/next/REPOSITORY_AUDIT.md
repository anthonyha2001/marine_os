# Repository audit: Marine OS (main @ e0e7da4)

Audited 2026-12-10 on branch `next`. The `main` branch is untouched.

## What it is

Marine OS is the business system shared by two sister companies, **Xpert Marine** (XM) and **Eliche Radice** (ER). It is not a desktop operating system: it is an ERP for a marine workshop and chandlery that the companies use daily. It covers sales, stock, workshop, accounting, POS, payroll, a customer portal and a public website builder.

| Measure | Value |
|---|---|
| Source | ~43,600 lines of TypeScript/TSX in 359 files |
| Database | 66 Prisma models, 36 migrations, Supabase Postgres (Sydney), RLS on every table |
| Pages | 74 staff pages under `/c/[company]`, 14 portal pages under `/p/[token]`, 9 website pages under `/site/[company]` |
| Stack | Next.js 16.4 (App Router, Cache Components, React Compiler), React 19.3, Prisma 6, Tailwind 4, zod 4, jose sessions, react-pdf |
| History | 49 commits; the latest work moved ledger and list sums into SQL and added period locks |

## Architecture as found

- **Routing.** `app/c/[company]/…` is the staff workspace; `requireCompany` (lib/auth.ts) checks the signed session and company access on every page and action.
- **Permissions.** One table in `lib/permissions.ts` maps 7 roles to modules, with per-user custom access. Every page and server action checks it.
- **Navigation.** `lib/navigation.ts` is a single registry that drives the sidebar, section tabs, the "+ New" menu, F-key shortcuts and Ctrl+K. This is the seed of a command registry.
- **Data.** `lib/data/*` holds cached reads (`use cache` + tags); `lib/actions/*` holds server actions that write. Ledger postings go through `postEntry` with period locks; posted entries are reversed, never deleted.
- **Audit.** A Prisma query extension (`lib/audit.ts`) writes every create, update and delete of 30 important models to `AuditLog`, after the response. This is a real, company-scoped activity history.
- **Shell.** `app/c/[company]/shell/*`: fixed sidebar, top bar with breadcrumbs, "+ New" menu, notices bell, company switcher, Ctrl+K palette (screens + record search), keyboard shortcuts overlay, row keys, a payment pop-up and a PWA install prompt.
- **Documents.** react-pdf renders offers, invoices, letters, statements and POs on company letterheads.
- **Storage.** Supabase Storage holds product pictures and supplier documents; optional (the app runs without it).

## Strengths to keep

1. The business logic: numbering, ledger posting, stock movements, period locks, reversals, row locks inside transactions. It is careful and must not be rewritten for a redesign.
2. One navigation registry for every way of moving around.
3. Permission checks on the server for every action.
4. Keyboard-first habits: F-keys, Enter moves to the next field, arrow-key rows, Ctrl+S, Ctrl+P.
5. A real audit trail.

## Weaknesses and gaps

| Area | Finding | Consequence |
|---|---|---|
| One page at a time | The shell shows a single page. Looking up a customer while writing an invoice means leaving the invoice. | Daily work is tab juggling in the browser. |
| Command palette | Ctrl+K jumps to screens and records, but it can't run actions, calculate, convert USD/LBP, open things side by side or remember history and favourites. | It's a search box, not a command engine. |
| No object model | Records are pages. There is no common way to show a record's properties, links and history next to the work. | Relationships (customer → boats → job cards → invoices) are found by clicking around. |
| Activity | AuditLog is shown only on the Audit page, as a table. | No "what happened today" view for one record or the whole company. |
| Workspaces per role | Roles hide modules, but a cashier, a workshop lead and an accountant all get the same layout. | Everyone rebuilds their working set every morning. |
| Appearance | One light theme; colour tokens are partly hard-coded as Tailwind slate values in components (`text-slate-600`, `bg-slate-200`). | A dark theme needs token work before it's possible. |
| Tests | No automated tests in the repo. | Changes rely on manual checking. |
| Docs | README only. | Architecture lives in commit messages. |

## Preserve, improve, replace, remove

- **Preserve:** every business page, server action, data function, PDF, the portal and the website. They keep working unchanged and become the "apps" of the new shell.
- **Improve:** navigation registry → command and app registry; Ctrl+K → command engine; notices → notification centre; AuditLog → activity timeline and per-record history.
- **Replace:** nothing in business logic. The classic single-page shell stays as the fallback and for phones.
- **Remove:** nothing.

## How the existing parts talk

Browser → server components (cached reads) and server actions (writes) → Prisma (+ audit extension) → Postgres. Client components talk to each other through window events (`marine:search`) and URL parameters (`?pay=…`, `?new=…`, `?flash=…`). The new shell keeps these and adds a typed event bus.

## Opportunities the original missed

1. Several records open at once, side by side, with their positions remembered.
2. A command engine that also acts: "new job card for Ocean Star", "convert 250 USD to LBP", "open invoices and payments side by side".
3. An inspector for any record: properties, linked records and its own history.
4. Workspace presets per role, so a cashier's morning starts with the till, today's sales and the price list already arranged.
5. A company-wide activity feed built from the audit log that already exists.
