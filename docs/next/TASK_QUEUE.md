# Task queue

A task is done only when it works, meets the design system, has its states (loading, empty, error, long content), handles errors, passes tests and has been inspected in screenshots.

## Phase 1: design system and new navigation (done 2026-12-10, waiting for the owner's command for phase 2)

1. ✔ Get the app running locally on the demo data; Playwright "before" screenshots of every sidebar page (baseline).
2. ✔ Tokens in `globals.css` (light, dark, XM and ER accents); type, spacing, radius, elevation, motion.
3. ✔ Components: the shared `src/components/ui.tsx` restyled in place (inputs, buttons, badges, cards, keycap, empty state, stat card; API unchanged for 144 files) plus `src/components/kit/` (metric strip, index frame, view tabs, sort header, peek button, record header and layout, cards, facts). **Moved to the phases that first need them:** combobox, date and money fields (phase 3 offer and invoice editors), switch, drawer, tooltip.
4. ✔ Data table: sorting, aligned figures, whole-row links, keyboard rows, preview, empty and loading states. **Moved:** selection + bulk bar to phase 3 (D-015); density and column choice to phase 3 with the invoice list (the first wide table).
5. ✔ List shell and record shell (title, actions, filters bar, saved views, tabs, related panel).
6. ✔ Sidebar redesign: groups, favourites, collapse, attention counts, company switcher.
7. ✔ Top bar: breadcrumbs, command bar trigger, quick create, notifications, theme switch, user menu.
8. ✔ Command bar: pages, records, create actions, commands, fuzzy ranking, recent and favourites, quick answers (calc, VAT, USD↔LBP, dates).
9. ✔ Record peek panel from any list.
10. ✔ Shortcut sheet generated from the registry.
11. ✔ Pilot pages: Customers list and Customer record, fully redesigned.
12. ✔ Tests and "after" screenshots; docs updated; commit.


## Added by the owner (2026-12-10)

- **Offline mode**, phase 7 (see ROADMAP.md): Stage A read offline + banner, Stage B offline till with an outbox (owner design review first), Stage C offline drafts. Builds on the existing `public/sw.js`.

## Phase 2: dashboard and owner view (done 2026-12-10)

1. ✔ References: marine dealer and boatyard ERPs (Lightspeed DMS, DockMaster, Boatyard), NetSuite home dashboard, Carbon dashboard guidance; saved in the `erp-design-reference` skill (`marine-erp-references.md`, `carbon/data-visualization/`).
2. ✔ Today page, per role: day summary line, pulse figures, next 7 days agenda, cash outlook, workshop floor, needs attention, ageing with days to get paid, due for service, running low.
3. ✔ Owner view: group figures, side-by-side comparison of both companies, cash runway, 8-week net, days to get paid, charts and top lists per company.
4. ✔ Charts follow light and dark, draw at their real width on phones, clean axis steps.
5. ✔ Tests (21), typecheck, lint, screenshots, docs, commit.

## Phase 3: sales (done 2026-12-10)

1. ✔ Invoices list: figures (still to collect, overdue, collected this month), views with counts (all, unpaid, overdue, paid, cancelled), sortable columns, days late, still to pay with a progress line, checkboxes with select all, bulk Remind.
2. ✔ Invoice record: record header, lines card, payments and credit notes, balance, payment reminder card, details; PDF, download, credit note, duplicate and cancel in a More menu.
3. ✔ Offers list: waiting for an answer (to follow up after 7 days, urgent after 14), won this year, win rate, drafts; views and sorts; Answer column; Follow up button.
4. ✔ Offer record: record header with expired and locked badges, estimated profit, More menu (download, duplicate, new revision, letter).
5. ✔ Payment reminder and offer follow-up messages (Send button kinds).
6. ✔ Duplicate an invoice (pre-filled custom invoice).
7. ✔ Credit notes and Letters lists on the kit.
8. ✔ Typecheck, lint, tests, screenshots, docs, commit.

**Not done, moved:** table density and column choice, combobox, date and money fields (phase 4 with the customer and vessel editors, which need them most); an invoice preview matching the PDF (the PDF already opens in one click and with Ctrl+P, so a second renderer was not worth the risk of the two drifting apart; revisit with the PDF redesign).

## Phase 4: customers and vessels (done 2026-12-10)

1. ✔ References: DockMaster, Yamaha, Mercury, YachtWave, Business Central, Odoo, Boatyard (sources in `marine-erp-references.md`).
2. ✔ Service rule (100 h or 12 months) as tested pure functions; dashboard switched to it.
3. ✔ Vessels list: figures, views (service due, no service here yet, inactive), engines with hours, last service, service state, WhatsApp to the owner.
4. ✔ Vessel page: record header, service figures, engines table with hours since service, update engine hours, service history.
5. ✔ Customer page: each boat's service state; due services under Needs attention.
6. ✔ Customer statements: lateness columns and figures. Messages: list on the kit.
7. ✔ Fixed: hour edits on the boat form were not dated.

**Waiting for the owner (schema):** credit limit with a warning (Business Central); insurance and registration expiry on boats (DockMaster Web).
**Still not done:** table density and column choice, combobox, date and money fields (carried since phase 1).

## Phase 5: workshop (done 2026-12-10)

1. ✔ References: DockMaster, Odoo Field Service, Business Central service orders, RepairDesk (sources in `marine-erp-references.md`).
2. ✔ "On hold" job status (Business Central): Put on hold / Resume; counts as still in the workshop everywhere (dashboard, notices, customer page, portal shows "In progress").
3. ✔ Parts short: stock on hand shared out to open jobs in due-date order (tested pure function); shown on the list, the planning board and the job card.
4. ✔ Workshop list on the kit: figures, views (late, on hold, short of parts, no technician, ready to invoice, done, cancelled, all), table with quick actions.
5. ✔ Planning board by technician and day (Odoo "By user" Gantt), unassigned row, late and no-date columns, week navigation.
6. ✔ Job card page: record header, figures (total, still to invoice, labour hours, parts, due), details / boat / billing cards, parts-short warning, profit as a metric strip.
7. ✔ Warranties list on the kit with an "Open claims" view; appointments figures with "due in, no job card".

**Waiting for the owner (schema):** time clocked per technician (DockMaster time clock), checklist templates per job type (Odoo worksheets), photos on job cards, a hold reason, parts reserved in stock. Drag and drop on the planning board.
**Still not done:** table density and column choice, combobox, date and money fields (carried since phase 1).

## Phase 6: point of sale (done 2026-12-10)

1. ✔ References: Odoo POS, Shopify POS, Lightspeed (sources in `marine-erp-references.md`).
2. ✔ Best-seller tiles on the till (last 90 days, net of refunds; tested pure function). Tapping a tile honours "3*".
3. ✔ Hold sale / Held sales: kept in this browser, so on this till only; resuming takes today's prices and stock.
4. ✔ Customer search at the till by name or phone, instead of a long dropdown.
5. ✔ Closing: count note by note (USD and LBP notes plus loose amount; tested), card takings shown to check against the card machine.
6. ✔ Shifts list on the kit with figures and a "Short or over" view; counter sales on the kit.
7. ✔ Fixed: an empty sale showed "LBP -0".

**Waiting for the owner (schema):** held sales shared between tills (needs a table); counted notes saved with the shift.
**Still not done:** table density and column choice, combobox, date and money fields (carried since phase 1).

## Phase 7: offline mode, stage A (done 2026-12-10)

1. ✔ References: Shopify POS offline, Odoo offline mode, web.dev offline cookbook (sources in `marine-erp-references.md`).
2. ✔ Service worker: pages network first; each staff page opened is kept on the device (80 at most) with the time it was saved, plus the scripts and styles it needs; offline, a page not kept shows the list of pages that are.
3. ✔ Customers, vessels, stock, workshop, invoices and offers saved in the background every 2 hours at most (not on data-saver connections).
4. ✔ Offline banner with the saved time; "Back online, load the latest"; forms stopped offline with "Nothing was sent".
5. ✔ Saved pages, held sales and save times deleted when the sign-in page is reached (sign-out or session ended).
6. ✔ Stage B design written for review: `docs/next/OFFLINE_TILL_DESIGN.md`.

Stage B approved and built 2026-12-10 (D-066). Stage C (drafts offline) still to do, on command.
**Still not done:** table density and column choice, combobox, date and money fields (carried since phase 1).

## Phase 8: purchasing and suppliers (done 2026-12-10: reorder suggestions, purchase orders list, purchases and suppliers lists, supplier record with price history)

See ROADMAP.md, phase 8.

## Phase 11 (done 2026-12-10)

1. ✔ References: Odoo lead conversion, Odoo Employees / Time Off, Gusto Payroll journal, QuickBooks Payroll Summary.
2. ✔ Marketing overview; website message → customer / offer.
3. ✔ Staff list and employee page; payroll list; payroll summary by month.

**Waiting for the owner (schema):**
- Leave days: a table of leave taken (employee, type annual / sick / unpaid, from, to, days, note) and a yearly allowance per employee; unpaid leave could fill the payroll deduction. Lebanese Labour Code (1946, art. 39): 15 working days of paid annual leave after 12 months of service, weekly rest days and public holidays not counted (WageIndicator Lebanon, NRC employment rights guide). Some sources add 17 / 19 / 21 days at 5 / 10 / 15 years of service after a 2025 amendment: not confirmed from the official text, so to check with the accountant before building.
- Staff documents: files on the employee (contract, ID copy, NSSF card) with an optional expiry date.

## Phase 13 (done 2026-12-11)

1. ✔ References: WCAG 2.2, axe-core rules, Core Web Vitals.
2. ✔ Contrast and markup in both themes (axe 0).
3. ✔ Permission test for server actions; role flows for six roles.
4. ✔ Timing with large data; Accounting overview and Stock drawn in pages.
5. ✔ What's new page, user guide, rollout plan.

**Waiting for the owner:** the switch-over itself (`ROLLOUT_PLAN.md`), and the schema items listed there.
**Open:** `@playwright/test` not installed (blocked here; the scripts run with playwright-cli); customer portal not redone; offline drafts (stage C).
