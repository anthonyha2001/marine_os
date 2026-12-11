# Roadmap: Marine OS, next version

Work runs **one phase at a time**; the next phase starts only on the owner's command. Inside a phase the work goes **page by page, feature by feature**: for each page, screenshot the current version, redesign it, add its new features, test it, screenshot it again, commit. Each phase ends with a report and before/after screenshots. Nothing is pushed without approval.

Every phase keeps the business logic intact: new features call the existing server actions and data functions, or add new ones beside them.

| Phase | Area | Status |
|---|---|---|
| 0 | Foundation: audit, vision, references, plan | Done |
| 1 | Design system + new navigation | Done (2026-12-10) |
| 2 | Dashboard and owner view | Done (2026-12-10) |
| 3 | Sales: offers, invoices, credit notes, letters | Next |
| 4 | Customers, vessels, statements, messages | Planned |
| 5 | Workshop: appointments, job cards, warranties | Planned |
| 6 | Point of sale | Planned |
| 7 | **Offline mode** (owner request, 2026-12-10) | Stages A and B done; C (drafts offline) open |
| 8 | Purchasing and suppliers | Planned |
| 9 | Stock and services | Planned |
| 10 | Money and accounting | Planned |
| 11 | Marketing and website, people and payroll | Done (leave days and staff documents wait for schema approval) |
| 12 | Settings, team, audit, recycle bin, login, customer portal | Done (customer portal not redone) |
| 13 | Hardening and rollout | Planned |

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

## Phase 3: Sales (done 2026-12-10)

- Redesign: Offers list and editor, Invoices list and editor, Credit notes, Letters.
- **New:** offer follow-up dates and an "offers waiting for an answer" view; duplicate an offer or invoice; payment reminder from an overdue invoice; profit per offer from cost prices; an invoice preview that matches the PDF.

Carried over from phase 1: row selection with a bulk bar (send, export, print several invoices), table density and column choice, combobox, date and money fields.

## Phase 4: Customers and vessels (done 2026-12-10)

- Redesign: Customers, Customer record, Vessels, Vessel record, Statements, Portal messages.
- **New:** a customer overview page (boats, open jobs, offers, invoices, balance, messages); a vessel service timeline; **service due by engine hours or date**, with a reminder list; customer balance and ageing on the record.

## Phase 5: Workshop (done 2026-12-10)

- Redesign: Appointments, Job cards board and record, Warranties.
- **New:** a **planning board** by technician and day (drag to reschedule); time logged per job; parts reserved from stock when added to a job; checklist templates per job type; photos on job cards; "ready to invoice" queue.
- **Done:** On hold status, parts short, workshop views and planning board, job card page, warranties and appointments figures. **Waiting for approval (schema):** time clock, checklists, photos, hold reason, parts reservation, drag and drop.

## Phase 6: Point of sale (done 2026-12-10)

- Redesign: Till, Counter sales, Shifts, Prices, Settings.
- **New:** faster product search and favourites grid, held sales, customer lookup at the till, a clearer end-of-day close with cash count.
- **Done:** best-seller tiles, held sales (this till), customer search, count by note, card check at closing, shifts and sales on the kit. **Waiting for approval (schema):** held sales across tills, saving the note count.

## Phase 7: Offline mode (stage A done 2026-12-10; stage B waiting for the design review)

Keep working through internet and power cuts. Today the app is installable but shows only "You're offline" without a connection.

**Stage A: read offline**
- Offline banner in the top bar ("Offline: showing what was saved at 10:42") and a status dot. Actions that need the server are disabled with a reason; nothing fails silently.
- Pages and records opened recently stay readable offline (service worker cache per user, cleared on sign-out).
- Price list, products with barcodes and stock, customers and boats kept on the device (IndexedDB) for lookups.

**Stage B: the till offline**
- Counter sales recorded on the device with a temporary number (for example `XM-OFF-0007`); the receipt prints at once.
- An outbox sends them when the connection returns: the server gives the real number and posts stock and ledger with the existing rules. Problems (price changed, out of stock) go to a list for a person to settle.
- Shift totals include offline sales. Nothing posts twice: each offline sale carries a unique id.

**Stage C: drafts offline**
- New job cards, job card notes and offer drafts created offline, sent when back online.
- A "Waiting to send" list showing the outbox, with retry and discard.

**Rules:** invoices, receipts, vouchers and anything that posts to the ledger are never finalised on the device; they are queued and the server posts them. Device data is removed on sign-out. **Design review with the owner before Stage B** (numbering and posting of offline sales).

## Phase 8: Purchasing and suppliers (done 2026-12-10)

- Redesign: Purchase orders, Purchases, Suppliers, Supplier statements.
- **New:** **reorder suggestions** from minimum stock and sales speed, turned into a draft PO in one action; last prices per supplier; expected deliveries calendar.

## Phase 9: Stock and services (done 2026-12-10)

- Redesign: Products, Product record, Services, Serials, Counts, Transfers.
- **New:** stock value by product and in total; movement history with a chart per product; dead stock (no movement in 90 days); barcode label printing.

## Phase 10: Money and accounting (new tools done 2026-12-10; list redesigns of receipts, vouchers, journal, accounts still open)

- Redesign: Receipts, Vouchers, Cheques, Cash & bank, Overview, Reports, Profit, Journal, Chart of accounts, Reconciliation.
- **New:** **receivables and payables ageing** (0-30, 31-60, 61-90, 90+); a cash-flow view; a VAT summary per period for the declaration; cheque calendar; reconciliation with suggested matches.

## Phase 11: Marketing and website, people and payroll

- Redesign: Marketing overview, Website builder, Staff, Payroll.
- **New:** website enquiries turned into customers or offers in one action; staff documents and leave days; payroll summary per month.

## Phase 12: Settings and the rest

- Redesign: Company details, Team & roles, Audit log (as an activity timeline with filters), Recycle bin, Login, Select company, Customer portal.
- **New:** an activity timeline per record and for the company; preferences per person (theme, density, start page).

## Phase 13: Hardening and rollout (done 2026-12-11; switch-over waits for the owner)

- Accessibility pass (web-design-guidelines) and contrast in both themes on every page.
- Performance: page loads and table rendering with real-size data.
- Test suite: unit, permission tests for new server actions, Playwright flows for the main jobs of each role.
- User guide and a short "what's new" page.
- Rollout plan: switch over with the owner's approval.

## Phase 14: Website motion foundation (done 2026-12-11)

- GSAP scroll and text effects, page morph, reduced-motion fallbacks, motion lab.

## Phase 15: Xpert Marine website rebuilt, cinematic direction (done 2026-12-11, D-081)

- Scroll scenes, cursor, loader and page curtain; rules in docs/next/WEBSITE_GUIDELINES.md. The phase-14 motion lab was replaced.

## Phase 16: Eliche Radice website rebuilt in the cinematic direction (done 2026-12-11, D-082)

## Phase 17: Boat rental, app and website, and go-live (done 2026-12-11, D-083)

- Off by default. Ticking "Boat rentals" in Marketing → Website turns on **Workshop → Boat rentals** in the app and a **Rentals** page in that company's own website (menu and footer). No separate rental website.
- App: fleet (name, type, length, guests, price a day, deposit, photo, shown on the website or not, in service or not), bookings by phone, website requests to confirm or decline, a 14-day availability board, pick-up and return checks with a note, deposit received tick. A boat can never be held twice on the same day (checked inside the save, with the boat row locked).
- Website: every boat open for booking with its booked days, a request form with the full price before sending, nothing paid online. A request also lands in Marketing → Website → Messages.
- Go-live: `next` merged into `main`; production builds apply the pending migrations first (`scripts/vercel-build.mjs`).
- Not built yet: invoice from a booking, rental requests in the customer account, online payment (no provider connected).

## Phase 18: A real rental desk (done 2026-12-11, D-085)

Researched first: BookingCentral, Checkfront, Reservety, Odoo Rental, Booqable (pricing rules, contracts), Booking Manager, Charter Zone, SuperSaaS, WaveRez.

- Prices: weekend price and half-day price per boat; seasons (percent up or down between two dates every year); longer-rental discount; the price is saved line by line on the booking.
- Half days: morning or afternoon on a one-day rental; the two halves of a day can go to two customers.
- Extras: once a booking or each day, offered on the website or at the desk only.
- Blocked days per boat (maintenance, owner use): no booking possible, shown on the board and the website.
- Pick-up and return: fuel in eighths, engine hours, the company's checklist, the customer's signature on screen; return charges (fuel suggested from the eighths missing, late days, damage, cleaning).
- Desk money: payments, refunds, deposit taken and given back, payment out of the deposit, balance. Not posted to the books (said on screen).
- Rental agreement PDF with terms, check and signature; booking page with history; WhatsApp message to the customer.
- Invoice from a booking through the normal invoice path (numbering and posting unchanged); one invoice per booking.
- Reports: use and money per boat, desk takings, website requests turned into bookings.
- Customer portal: Rentals page for customers who rented.
- Still not built: online payment (no provider connected), e-mail confirmations (no mail provider connected), several boats in one booking.

## Phase 19: Hours, direct booking and the calendar (done 2026-12-11, D-086)

Researched first: Reservety, SpeedyDock, SuperSaaS, Booqable, WPRentals, Guesty.

- Prices by the hour: hour price, shortest rental, packages of set lengths; seasons apply to them too.
- Start times every half hour within the opening hours; two hour rentals share a day when their hours do not meet.
- Website bookings confirmed at once when the boat is free (switch in the rental rules).
- Calendar tab: month view per boat or for every boat; close and open single days; the + starts a booking on that day.
- Board and website strip show the hours booked inside each day.

## Phase 20: Opening hours for each day (done 2026-12-11, D-087)

- A week of opening hours: each day open or closed, with its own hours.
- Other hours on single dates from the calendar (also opens a closed weekday).
- No pick-up or return on a closed day; hour rentals within that day's hours; the board, calendar and website show closed weekdays.

---

## Not planned

Generic tools unrelated to the business (developer studio, network diagnostics, terminal, media studio), and AI features until a provider is configured. They can be added later if a real need appears.
