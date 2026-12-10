# Progress

## Phase 0: Foundation (2026-12-10), complete

- Cloned the repo; created branch `next`. `main` is untouched.
- Local database: Docker container `marineos_next_pg` (Postgres 16, port 55432) and a local `.env` (git-ignored). The production Supabase is not used.
- Audit written (REPOSITORY_AUDIT.md), vision and scope (VISION.md), three design directions with the decision (DESIGN_SYSTEM.md), architecture (ARCHITECTURE.md), roadmap, queue, decisions, feature inventory.
- Skills located and read: taste-skill (`design-taste-frontend`), web-design-guidelines, design-md-library (Linear, Raycast and Apple read for the directions), playwright-cli (CLI 0.1.25 installed). How each is applied is in DECISIONS.md D-010 and DESIGN_SYSTEM.md.
- Drafted ahead for later phases, not yet wired or committed: desk store, registries, calculator, desk server actions (see TASK_QUEUE.md).
- `npm install` was still running at the end of the phase (very slow registry downloads today); nothing has been run against the app yet.

Waiting for the owner's command to start phase 1.

## Direction corrected (2026-12-10)

- Owner clarified: a complete page-by-page redesign of the ERP with better navigation and more useful tools, not a windowed desktop (D-011). VISION, ROADMAP (12 phases by module), ARCHITECTURE and TASK_QUEUE rewritten.
- ERP references downloaded and installed as the `erp-design-reference` skill: 123 Shopify Polaris guideline files and 57 IBM Carbon files (list and record layouts, data tables, filtering, forms, states, wording). A community "enterprise" skill was reviewed and not installed (generic, recommends glass panels).
- The window-store draft was deleted.

## Phase 1: design system and new navigation (done 2026-12-10)

- **Look:** new tokens for light and dark (warm paper, navy ink, one blue accent; Eliche Radice keeps its bronze), restyled shared components (inputs, buttons, badges, cards, dialogs) so all 74 pages change at once. Dark mode with Light / Dark / System in the user menu.
- **Navigation:** new sidebar (company badge and switcher, search, favourites, two-level groups that open on the current section, attention counts from the notices, collapse to icons, drawer on phones); new top bar (breadcrumbs, favourite star, "+ New" menu, notifications).
- **Command bar (Ctrl + K):** pages, records (customers, boats, invoices, offers, job cards…), create actions, commands (theme, copy link, favourite, reload), recent and favourite pages, fuzzy ranking that learns what you use, quick answers (sums, VAT 11 %, USD↔LBP at the stored rate, date maths).
- **Peek panel:** preview any invoice, offer, customer, boat, job card, product, service or purchase on the side (Space on a row, or Shift + Enter in the command bar), with linked records and history.
- **Shortcut sheet (?):** every key, grouped by where it works.
- **Customers list (pilot):** figures strip, views All / Owing / Overdue with counts, boats column, sortable amounts, preview button, phone layout.
- **Customer record (pilot):** header with status, figures, tabs (Overview, Invoices, Offers, Job cards, Payments, Appointments). Overview shows **Needs attention** (late invoices with days late, offers with no answer for 14+ days, finished jobs not yet invoiced, booking requests) and **Latest activity**. Side column: contact with Call / WhatsApp / Email, balance with ageing (not due, 1–30 … 90+ days late) and how long they usually take to pay, boats, portal, notes.
- **Tests:** 10 unit tests (`npm test`); typecheck and lint clean; screenshots at 1920 / 1440 / 1280 / 1024 / 390 in light and dark (TEST_REPORT.md).
- **Offline mode** added to the roadmap as phase 7 (owner request; D-013).

## Phase 2: dashboard and owner view (done 2026-12-10)

References first: what Lightspeed DMS, DockMaster and Boatyard (marine dealer and boatyard systems) and NetSuite put on their home pages, saved with sources in the `erp-design-reference` skill. Ideas taken: the reminders inbox, receivables ageing and DSO (NetSuite), a cash forecast (NetSuite Cash 360), repair cycle time (Lightspeed RECT), automatic service reminders (DockMaster, Boatyard).

**Today** (every role sees only the blocks for the modules it opens):
- A one-line summary of the day under the greeting ("no visits booked today · $1,935.12 overdue · 4 jobs past due").
- Pulse: sales this month against the same days of last month, collected this month, customers owe (overdue), offers waiting with the recent win rate, boats in the workshop (late, usual job length).
- **Next 7 days:** visits, job card deadlines, offers expiring with no answer, cheques to deposit or being cashed, supplier bills due, grouped Today / Tomorrow / weekday.
- **Cash outlook, next 8 weeks:** money due in (invoices, cheques received) against money due out (supplier bills, our cheques), late amounts in this week, with the net.
- **In the workshop:** open job cards, longest first, days in, technician, late badge.
- **Who owes, by lateness:** ageing bar and how many days customers take to pay.
- **Due for service:** boats whose last job card is 11+ months old, with a ready WhatsApp message to the owner.
- Needs attention and running low, restyled.

**Owner view:** group figures (including what the cash covers), one comparison table of both companies and the total (sales, profit, cash, runway, 8-week net, who owes whom, days to get paid, stock, jobs, cheques), then per company: 12-month sales vs expenses, cash outlook, best customers, most profitable products.

Demo data note: the demo invoices are dated August to November 2026, so "this month" figures and the 7-day agenda are empty today; the blocks show their empty states.

## Phase 3: sales (done 2026-12-10)

**Invoices.** The list opens on what matters: money still to collect, what is overdue and what came in this month. Views (unpaid, overdue, paid, cancelled) show their counts; each row shows how many days late it is and how much is still to pay. Tick invoices (or shift-click a range) to print, download, send, export, or **send payment reminders** to every late customer, most late first. The invoice page has a balance card and a **reminder card** that writes the message with what is still due (after payments and credit notes), how late it is, and a private link to the PDF. **Duplicate** starts a new invoice with the same customer and lines.

**Offers.** "Waiting for an answer" now means sent and still valid. Offers waiting a week are flagged to follow up, two weeks urgent, with a **Follow up** button that writes the message (a different one if the offer has expired). The list shows the win rate and what was won this year; accepted offers show how much is invoiced. The offer page shows **estimated profit** from the average cost of parts, plus a More menu (download, duplicate, new revision, write a letter).

**Credit notes and letters** moved onto the same list layout.

Fixed on the way: the dashboard pipeline counted expired offers; a phone-width overflow on the invoice page.

### Phase 3 reference check (2026-12-10)

The sales features were checked against Odoo 18, NetSuite, Business Central, Zoho Invoice, Xero and DockMaster documentation (sources in `marine-erp-references.md`). Changed after the check: payment reminders now step up by stage (courtesy, first, second at 14 days, final notice at 30). Fixed: cards cut off the send menu. Proposed, waiting for the owner: lost reasons on declined offers, a reminder history on the invoice, margin per offer line, a read-only customer preview.

### Phase 3 additions from the references (2026-12-10)

- **Why offers are lost:** marking an offer Rejected asks for a reason; customers declining online can give one. The Rejected tab shows lost offers of the last 12 months by reason, with value (Odoo lost reasons).
- **Reminder history:** each reminder or follow-up opened in WhatsApp or email (or link copied) is recorded with stage, channel, time and person, and listed on the invoice; the offer shows how many follow-ups and when (Xero, Odoo).
- **Margin per line** in the offer editor and an estimated margin under the totals, never printed (Odoo).
- **See it as the customer:** read-only preview of the customer's offer page, from the More menu (Odoo Preview).
- Fixed: duplicating an offer that had been shared failed (the copy took the same private link) and copied the customer's answer.

## Phase 4: customers and vessels (done 2026-12-10)

References first (DockMaster, Yamaha, Mercury, YachtWave, Business Central, Odoo, Boatyard). **Service due** now follows the engine makers' rule: 100 hours or 12 months since the last finished job card, whichever comes first, flagged 30 days or 10 hours before. The **Vessels** list shows each boat's engines and hours, last service and service state, with a Service due view and a WhatsApp message to the owner. The **vessel page** shows engines with hours since service, an "Update engine hours" card (dated and signed readings), and the full service history. The **customer page** shows each boat's service state and lists due services under Needs attention. **Customer statements** show what is owed by lateness. **Messages** moved onto the list layout. Fixed: hours edited on the boat form were not dated.


## Phase 5: workshop (done 2026-12-10)

References first (DockMaster, Odoo Field Service, Business Central, RepairDesk). Job cards have an **On hold** status for work waiting on parts or the customer. The app now works out which open jobs are **short of parts**, giving the shelf to the job due first. The **Workshop** list has figures and views for late, on hold, short of parts, no technician and ready to invoice. A **Planning** board shows jobs by technician and day. The **job card page** shows total, still to invoice, labour hours, parts and due date, with details, boat and billing beside them. **Warranties** moved onto the list layout with an Open claims view, and **Appointments** shows which booked boats are due in with no job card.

## Phase 6: point of sale (done 2026-12-10)

References first (Odoo POS, Shopify POS, Lightspeed). The till shows **best-seller tiles** (last 90 days). Sales can be **held** and resumed on the same till. **Customers** are found by name or phone. **Closing a shift** can count note by note in USD and LBP, and shows card takings to check against the card machine. **Shifts** and **counter sales** moved onto the list layout, with a "Short or over" view. Fixed: an empty sale showed "LBP -0".

## Phase 7: offline mode, stage A (done 2026-12-10)

References first (Shopify POS, Odoo, web.dev). Pages opened while online are **kept on the device** and shown when the connection drops, with a banner giving the time they were saved. Customers, vessels, stock, workshop, invoices and offers are **saved in the background**. A page that wasn't saved shows the list of those that were. **Forms are stopped** while offline with "Nothing was sent". **Signing out deletes** everything kept on the device. Selling offline (stage B) is written up for the owner's review in OFFLINE_TILL_DESIGN.md.

## Phase 8: purchasing (done 2026-12-10)

- New **Reorder suggestions** page (Purchasing menu): per supplier, what to order and how many, with on hand, on order, needed by job cards, use in 90 days, reorder point and last price; "Create draft order" fills a new purchase order.
- Purchase orders list rebuilt on the kit: metrics, views Open / Late / Due in 14 days / Drafts / Received / Cancelled / All, "N days late" badges.
- Calculation in `src/lib/reorder.ts` with tests. No schema change, no posting change.
- Later the same day: Purchases list with amounts left to pay (views To pay, Overdue, Due in 7 days, Paid; Pay link); Suppliers list on the kit with this company's figures; new supplier record page with prices paid, open orders and invoices.

## Phase 9: stock and services (done 2026-12-10)

- Inventory list on the kit: stock value at average cost, views In stock / Low / Out / Dead stock, last moved, preview, label printing for the products shown.
- Product page: on hand, value, use in 90 days, last moved; stock level chart (180 days, minimum line, hover); every movement with its document and the quantity after it; edit in a pop-up; print label.
- Services with what each earned in 12 months; stock counts valued at cost; transfers with To receive / On the way views.
- Label page shared by the till and the stock pages.

## Phase 10: money and accounting (new tools done 2026-12-10)

- Ageing (Accounting → Ageing): customers and suppliers by 0 / 1–30 / 31–60 / 61–90 / 90+ days past due.
- Cash forecast (Accounting → Cash forecast): 8 weeks from cash and bank, invoices, bills and cheques by date; past-due shown apart.
- Cheques: Calendar view by week of cheque date.
- Bank reconciliation: suggests the 1–3 unticked lines that explain the difference.
- Quick periods (month, quarter, last quarter, year) on all finance reports, for the quarterly VAT return.
- Still to do in this area: receipts, vouchers, journal and chart of accounts lists on the kit (they work as before).

## Phase 7, stage B: selling offline at the till (done 2026-12-10)

- No connection: the till keeps selling. Each sale is kept on that computer with a temporary number (OFF-<till>-0001), the receipt prints from the till itself, and a strip shows how many sales wait to be sent.
- Connection back: waiting sales go out by themselves (at once, then every 30 s), get their POS number and are posted exactly like other counter sales. Sending twice records once.
- Close shift is blocked on that till until its offline sales of the shift are sent; the strip turns amber after 24 hours.
- Counter sales: new views "Made offline" and, for managers, "To check" (price changed, stock below zero) with "Mark checked". The sale page and the receipt show the offline number.

## Phase 11: marketing, website, people and payroll (done 2026-12-10)

- Marketing overview: messages to answer, requests in the last 30 days, website status. Placeholder cards removed.
- Website inbox: "Customer" and "Offer" on each message (reuses an existing customer with the same phone or email).
- Staff list with Active / Left views; new employee page with pay history and this year's totals.
- Payroll list with Draft / Approved / Paid views; new Payroll summary by month (People → Payroll summary).
- Not built, needs new tables (waiting for approval): leave days, staff documents.

## Phase 12: settings and the rest (done 2026-12-11)

- Audit log as a day-by-day timeline with tabs and filters; entries open their record. Bug fixed: searching could show the other company's entries.
- History card on customer, product, invoice, supplier, vessel and employee pages.
- My preferences (user menu): light / dark / device, compact rows, start page after sign-in.
- Team & roles: pop-up to add a person, Active / Deactivated tabs, confirmation before deactivating.
- Kept as they were (already on the standard layout): Company details, Recycle bin, Sign-in, Select company. The customer portal was not redone in this phase.

## Phase 13: hardening and rollout (done 2026-12-11)

- Contrast and markup fixed in both themes; axe-core finds 0 violations on 18 pages, light and dark.
- Permission test: every server action must check who is signed in before touching the database (45 tests pass).
- Role flows: the six Xpert Marine roles each open the 14 pages they should and are refused the others.
- Speed with 20,000 invoices, 60,000 invoice lines, 3,000 customers, 2,000 products and 50,000 log rows: the Accounting overview went from 7.8 s to 0.19 s and Stock from 2.6 s to 0.32 s; every timed page now loads in under 1 s.
- What's new page (user menu), user guide (`USER_GUIDE.md`) and rollout plan (`ROLLOUT_PLAN.md`). Nothing has been switched over: that waits for the owner.

## Phase 14: website motion foundation (done 2026-12-11)

- Motion kit for the public websites: headline reveal, developing photographs, pinned story chapters, sideways fleet row, magnetic buttons, card-to-page photo morph.
- Motion lab page for staff to try every effect (`/site/xpert-marine/motion-lab`), with stand-in boats and credited stand-in photographs.
- The real website pages are not changed yet: that is phases 15 (Xpert Marine) and 16 (Eliche Radice).
