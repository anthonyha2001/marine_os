# Decisions

| ID | Date | Decision | Why | Reversible? |
|---|---|---|---|---|
| D-001 | 2026-12-10 | Next gen = the marine ERP with an OS-grade shell, not a generic web desktop | Owner's choice, after the audit showed the repo is the live ERP of two companies | Yes |
| D-002 | 2026-12-10 | ~~Windows host existing pages in iframes~~ **Superseded by D-011** | All 74 pages work in windows without touching business code; each window keeps its state; a page crash stays inside its window | Yes: a window body is one component |
| D-003 | 2026-12-10 | ~~A separate desk route~~ **Superseded by D-011** | No risk to daily work while the desk matures | Yes |
| D-004 | 2026-12-10 | Visual identity "Chart Room / Night Watch" (light/dark of one system); "Hull Glass" rejected | Legible all day, distinctive; blur costs GPU on workshop PCs and fails contrast | Yes |
| D-005 | 2026-12-10 | No new runtime dependencies for the shell (own store, own drag/resize, lucide icons) | Smaller bundle, fewer supply-chain risks, full control of motion | Yes |
| D-006 | 2026-12-10 | Personal settings (favourites, recent, theme) in localStorage first; server sync only behind a reviewed migration | No schema change on a production database without the owner | Yes |
| D-007 | 2026-12-10 | Development uses a local Docker Postgres (`marineos_next_pg`, port 55432), never the production Supabase | Production data must not be touched by development | — |
| D-008 | 2026-12-10 | Work proceeds phase by phase; each next phase starts only on the owner's command | Owner's request | — |
| D-009 | 2026-12-10 | Generic studios (dev, network, media, research) and AI are left out | No business need found; AI provider not configured | Yes |
| D-010 | 2026-12-10 | taste-skill's page gate is not run on the desk | It checks marketing pages (one section per screen, photographs, hero); the desk is an application. Its house rules that apply (no violet, real icons, motion layer, plain copy, no fake numbers) are adopted in DESIGN_SYSTEM.md | Yes |
| D-011 | 2026-12-10 | **Owner clarified the goal:** a complete redesign of the ERP, page by page and feature by feature, with better navigation and more useful tools. The windowed desktop is dropped | Owner's direction | — |
| D-012 | 2026-12-10 | ERP structure follows Shopify Polaris (resource index / details layouts) and IBM Carbon (data tables, filtering, forms), downloaded as the `erp-design-reference` skill; the look stays our own | Proven patterns for list and record pages; consistent across 70+ pages | Yes |
| D-013 | 2026-12-10 | Offline mode added as phase 7, after the POS redesign: read offline, then offline counter sales through an outbox, then offline drafts. Nothing posts to the ledger on the device; the server posts on sync | Owner request; internet and power cuts are common | Yes |
| D-014 | 2026-12-10 | Amounts use Inter tabular figures, not a mono face | Mono amounts read as code in screenshots; tabular Inter keeps columns aligned | Yes |
| D-015 | 2026-12-10 | ~~Row selection with a bulk bar is built in phase 3~~ **Corrected in phase 3:** the invoice list already had a bulk bar (click to select; PDF, download, send, Excel). Phase 3 added checkboxes, select all (shift-click for a range) and a Remind action | The phase 1 note was wrong; nothing was missing | Yes |
| D-016 | 2026-12-10 | The invoice list query also reads `jobCardId` and `paidAt` (read only) | The customer page shows "finished but not invoiced" jobs and how long the customer takes to pay | Yes |
| D-017 | 2026-12-10 | Dashboard figures are computed by pure functions in `src/lib/dashboard/compute.ts` over rows the app already loads; no new tables, no schema change | Testable (11 unit tests), and figures match the existing pages | Yes |
| D-018 | 2026-12-10 | "Sales this month" on Today compares with the same days of last month (1–10 Dec vs 1–10 Nov) | Comparing a part month with a whole month always looks like a drop | Yes |
| D-019 | 2026-12-10 | Chart colours are theme colours (`--color-series-1/2`) used as classes, with their own validated dark steps | The CSS build drops variables no class uses; the old chart was unreadable in dark mode | Yes |
| D-020 | 2026-12-10 | "Days to get paid" is not added up across companies on the owner view | Days from two companies cannot be summed; a weighted figure would mislead | Yes |
| D-021 | 2026-12-10 | Saved views on lists use `?show=` (`?view=` already opens a record in a pop-up and stays) | Old links and bookmarks keep working | Yes |
| D-022 | 2026-12-10 | An offer is "waiting for an answer" only while it is sent and still valid; a sent offer past its date is "expired". The dashboard pipeline uses the same rule | Expired offers inflated the pipeline | Yes |
| D-023 | 2026-12-10 | Payment reminders and offer follow-ups are new kinds of the existing Send button (WhatsApp / email links the user sends), not automatic messages | No message leaves the app without a person; no new provider | Yes |
| D-024 | 2026-12-10 | "Estimated profit" on an offer uses the average cost of parts from purchases, scaled to the offer's discounted total; labour and services are shown apart and not counted as cost. Labelled "estimated" | Labour has no recorded cost; showing it as profit would mislead | Yes |
| D-025 | 2026-12-10 | Duplicating an invoice opens the custom invoice form pre-filled (discounts folded into the unit price); saving goes through the existing create action and numbering | No new posting or numbering code; the user checks before an invoice is issued | Yes |
