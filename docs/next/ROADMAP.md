# Roadmap: Marine OS, next version

Work runs **one phase at a time**; the next phase starts only on the owner's command. Inside a phase the work goes **page by page, feature by feature**: for each page, screenshot the current version, redesign it, add its new features, test it, screenshot it again, commit. Each phase ends with a report and before/after screenshots. Nothing is pushed without approval.

Every phase keeps the business logic intact: new features call the existing server actions and data functions, or add new ones beside them.

| Phase | Area | Status |
|---|---|---|
| 0 | Foundation: audit, vision, references, plan | Done |
| 1 | Design system + new navigation | Next |
| 2 | Dashboard and owner view | Planned |
| 3 | Sales: offers, invoices, credit notes, letters | Planned |
| 4 | Customers, vessels, statements, messages | Planned |
| 5 | Workshop: appointments, job cards, warranties | Planned |
| 6 | Point of sale | Planned |
| 7 | Purchasing and suppliers | Planned |
| 8 | Stock and services | Planned |
| 9 | Money and accounting | Planned |
| 10 | Marketing and website, people and payroll | Planned |
| 11 | Settings, team, audit, recycle bin, login, customer portal | Planned |
| 12 | Hardening and rollout | Planned |

---

## Phase 1: Design system and new navigation

The base every later page is built on.

**Design system**
1. Tokens in `globals.css`: colour (light and dark, company accents for XM and ER), type scale, spacing, radius, elevation, motion. Hard-coded `slate` colours in shared components replaced by tokens so dark mode can work.
2. Core components rebuilt in `src/components/ui/`: buttons, inputs, selects, checkboxes, date fields, money fields, badges/status, cards, tabs, dialogs, drawers, menus, tooltips, toasts, empty states, skeletons, keycaps.
3. **Data table** component (from Carbon and Polaris): sticky header, sortable columns, aligned figures, row selection with a bulk action bar, density toggle, column visibility, loading and empty states, keyboard rows.
4. **List page layout** (resource index) and **record page layout** (resource details) as shared shells: title, primary action, secondary actions, filters bar, saved views, tabs, side panel for related records.

**Navigation**
5. Redesigned sidebar: grouped modules, favourites pinned on top, collapsible, counts where something needs attention, company switcher.
6. Top bar: breadcrumbs, global search / command bar, quick create, notifications, user menu, light/dark switch.
7. **Command bar** (Ctrl+K): pages, records, create actions and commands in one list, fuzzy matching, recent and favourites, and quick answers: arithmetic, +VAT / incl. VAT, USD ↔ LBP at the stored rate, date maths (drafted in `src/lib/desk/calc.ts`).
8. **Record peek**: open a customer, invoice, job card or product in a side panel from any list without leaving it: key facts, linked records, recent history (drafted in `src/lib/actions/desk.ts`).
9. Recent items and favourites, remembered per person.
10. Shortcut sheet (`?`) generated from the navigation registry.

**Proof:** the shell and two pilot pages (Customers list, one Customer record) redesigned end to end, before/after screenshots, unit tests for the calculator and registry.

---

## Phase 2: Dashboard and owner view

- Redesign: Today (per role) and Owner view.
- **New:** a "needs attention" inbox (overdue invoices, due job cards, low stock, cheques due, unread messages), today's agenda (appointments, deliveries), a sales and cash trend from real ledger sums, both companies side by side for the owner.

## Phase 3: Sales

- Redesign: Offers list and editor, Invoices list and editor, Credit notes, Letters.
- **New:** offer follow-up dates and an "offers waiting for an answer" view; duplicate an offer or invoice; payment reminder from an overdue invoice; profit per offer from cost prices; an invoice preview that matches the PDF.

## Phase 4: Customers and vessels

- Redesign: Customers, Customer record, Vessels, Vessel record, Statements, Portal messages.
- **New:** a customer overview page (boats, open jobs, offers, invoices, balance, messages); a vessel service timeline; **service due by engine hours or date**, with a reminder list; customer balance and ageing on the record.

## Phase 5: Workshop

- Redesign: Appointments, Job cards board and record, Warranties.
- **New:** a **planning board** by technician and day (drag to reschedule); time logged per job; parts reserved from stock when added to a job; checklist templates per job type; photos on job cards; "ready to invoice" queue.

## Phase 6: Point of sale

- Redesign: Till, Counter sales, Shifts, Prices, Settings.
- **New:** faster product search and favourites grid, held sales, customer lookup at the till, a clearer end-of-day close with cash count.

## Phase 7: Purchasing and suppliers

- Redesign: Purchase orders, Purchases, Suppliers, Supplier statements.
- **New:** **reorder suggestions** from minimum stock and sales speed, turned into a draft PO in one action; last prices per supplier; expected deliveries calendar.

## Phase 8: Stock and services

- Redesign: Products, Product record, Services, Serials, Counts, Transfers.
- **New:** stock value by product and in total; movement history with a chart per product; dead stock (no movement in 90 days); barcode label printing.

## Phase 9: Money and accounting

- Redesign: Receipts, Vouchers, Cheques, Cash & bank, Overview, Reports, Profit, Journal, Chart of accounts, Reconciliation.
- **New:** **receivables and payables ageing** (0-30, 31-60, 61-90, 90+); a cash-flow view; a VAT summary per period for the declaration; cheque calendar; reconciliation with suggested matches.

## Phase 10: Marketing and website, people and payroll

- Redesign: Marketing overview, Website builder, Staff, Payroll.
- **New:** website enquiries turned into customers or offers in one action; staff documents and leave days; payroll summary per month.

## Phase 11: Settings and the rest

- Redesign: Company details, Team & roles, Audit log (as an activity timeline with filters), Recycle bin, Login, Select company, Customer portal.
- **New:** an activity timeline per record and for the company; preferences per person (theme, density, start page).

## Phase 12: Hardening and rollout

- Accessibility pass (web-design-guidelines) and contrast in both themes on every page.
- Performance: page loads and table rendering with real-size data.
- Test suite: unit, permission tests for new server actions, Playwright flows for the main jobs of each role.
- User guide and a short "what's new" page.
- Rollout plan: switch over with the owner's approval.

---

## Not planned

Generic tools unrelated to the business (developer studio, network diagnostics, terminal, media studio), and AI features until a provider is configured. They can be added later if a real need appears.
