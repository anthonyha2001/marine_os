# Test report

## Phase 0

No application code changed in this phase, so there was nothing to run.

## Phase 1 (2026-12-10)

Local app on the demo data (Postgres in Docker, port 55432), signed in as the admin.

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npx eslint src/app/c/[company] src/components src/lib` | Clean (fixed: a variable reassigned during render in the command bar; comma expressions in the calculator) |
| `npm test` (node test runner via tsx): calculator, VAT, USD↔LBP, dates, fuzzy ranking, record paths | 10 / 10 pass |
| Browser console on Customers list, Customer record, command bar, peek, shortcut sheet | 0 errors, 0 warnings (fixed earlier: 24 "Decimal" errors per load from the customer list cache) |
| Horizontal overflow (page wider than the screen) | None at 1920, 1440, 1280, 1024, 390 (fixed: activity list overflowing on phones) |
| Invoice opened from the record's Invoices tab, closed with Esc | Returns to `?tab=invoices` |
| Command bar search "rami" | Finds the invoice, job card, boat and customer, grouped |

Screenshots in `docs/next/shots/phase-1/`: customer list and record at 1920, 1440, 1280, 1024 and 390, light and dark; invoices tab; command bar; peek panel; shortcut sheet. The "before" set is in `shots/before/`.

Not covered yet: a screen reader pass (planned for phase 13), Safari.

## Phase 2 (2026-12-10)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npx eslint src/app/c/[company] src/components src/lib` | Clean |
| `npm test` | 21 / 21 pass (11 new: month-to-date incl. short months, days to get paid, ageing, cash outlook weeks, workshop floor and cycle time, service due, win rate, agenda grouping) |
| Browser console, Today and Owner view | 0 errors, 0 warnings |
| Horizontal overflow | None at 1920, 1440, 1280, 1024, 390 (the comparison table scrolls inside its frame on phones) |

Fixed during the checks: chart bars black (colour variables dropped by the CSS build), chart text ~5px on phones (chart now drawn at its real width), uneven axis steps, "-11.7 months" runway with negative cash (now "No cash left"), figure hints cut off on phones, workshop table scrolling on phones.

Screenshots: `docs/next/shots/phase-2/` (today and owner, light at five widths, dark at 1440 and 390).

## Phase 3 (2026-12-10)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npx eslint src/app/c/[company] src/components src/lib` | Clean |
| `npm test` | 21 / 21 pass |
| Browser console (invoices, offers, credit notes, letters, invoice and offer records) | 0 errors, 0 warnings |
| Horizontal overflow at 390 | None (fixed: the payments table's hidden header escaped its scroll box by 4px) |
| Reminder message | Checked on XM-INV-2026-0003: $771.73 still due after a $500 payment, 61 days late, PDF link |
| Duplicate invoice | Form opens pre-filled with customer, subject and 5 lines linked to the catalogue; totals match the original ($1,271.73). Not saved during the test, to keep the local books unchanged |

Screenshots: `docs/next/shots/phase-3/` (lists at 1920, 1440, 1280, 1024; records, menus and the duplicate form at 1440; phones at 390; dark at 1440).

### Phase 3 additions (2026-12-10)

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| `npm test` | 22 / 22 pass (new: reminder stages) |
| Migration on the local database | Applied; schema and database match (`prisma migrate diff`: no difference) |
| Lost reason | XM-OF-2026-0004 marked Rejected with "Price too high": saved, shown in the row and the breakdown; then set back to Sent (reason cleared) |
| Reminder history | Copy link on XM-INV-2026-0003 recorded "Final notice · copied link"; shown on the invoice; the test row was then removed |
| Line margins | XM-OF-2026-0004: engine $14,065 − cost $10,900 = $3,165 (23%); total $3,525 (24%), same as the offer page |
| Customer preview | Opens read-only, answer buttons disabled |

## Phase 4 (2026-12-10)

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| `npm test` | 23 / 23 pass (new: engine service due by hours and date, worst engine, last finished job card, services due ordering) |
| Console | 0 errors |
| Overflow | None at 1920, 1280, 1024, 390 (fixed: vessels table 1px at 1280) |
| Update engine hours | 1250 h saved and signed "Admin"; a lower reading is refused; the demo reading was then restored |

Demo data note: no boat is due yet (the demo job cards are from Aug to Oct 2026 and note no engine hours); the due and soon cases are covered by the unit tests.
Screenshots: `docs/next/shots/phase-4/` (before, light at 1920/1440/1280/1024, phones at 390, dark at 1440).


## Phase 5 (2026-12-10)

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| `npm test` | 24 / 24 pass (new: parts shortage, job due first gets the shelf) |
| Console | 0 errors |
| Overflow | None at 1920, 1280, 1024, 390 (workshop, planning, job card, appointments, warranties) |
| On hold | JC-2026-0007 put on hold from the job card, shown in the On hold view, resumed from the list; demo status and log rows then restored |

Demo data note: no job is short of parts with the demo stock; the case is covered by the unit test.
Screenshots: `docs/next/shots/phase-5/` (light at 1920/1440/1280/1024, phones at 390, dark at 1440).

## Phase 6 (2026-12-10)

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| `npm test` | 26 / 26 pass (new: best sellers since a date net of refunds, count by note) |
| Console | 0 errors |
| Overflow | None at 1920, 1280, 1024, 390 (till, sales, shifts, close dialog). Fixed: sales table cut at 1280 |
| Till run (Eliche Radice, local DB) | Rate set, shift opened, 2 items added, sale held, resumed, paid exact USD, saved; tile appeared; closing count $100 + $5 + $1.56 balanced. All test rows (sale, stock, ledger entry, shift, rate, log, counters) then removed |

The demo database has no till sales, so the tiles are empty until the first sale.
Screenshots: `docs/next/shots/phase-6/`.

## Phase 7, stage A (2026-12-10)

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| `npm test` | 26 / 26 pass |
| Production build, offline (port 3200, browser set offline) | Customers list saved in the background opens offline, styled and working, with the banner; an unsaved page shows the saved-pages list; a form submit is stopped with "Nothing was sent"; reconnecting shows "Back online"; signing out empties the saved pages |
| Fixed during testing | Background saving blocked by React's double effect in development; scripts and styles of background-saved pages not kept; saved files not found (Vary header) |

Note: in development (`next dev`) a saved page shows its content offline but its scripts don't start, because the dev server loads code on demand. Use a production build to try offline mode.
Screenshots: `docs/next/shots/phase-7/`.

## Phase 8 (2026-12-10)

- `npm test`: 29 pass (new `src/lib/reorder.test.ts`: reorder point, top-up quantity, covered-at-minimum gives nothing, learned delivery days). `tsc` and eslint clean.
- Browser (Xpert Marine, 1440 / 1024 / 390, light and dark; shots in `docs/next/shots/phase-8`):
  - Reorder page lists 8 products for 2 suppliers; "Create draft order" opened the new order form with supplier, 5 lines, prices and expected date today + 14.
  - Saved a 2-line test order, set it Sent with a past date: list shows "7 days late", Late view 1; the reorder page showed the 2 products on order and dropped them (bug found and fixed: a product covered exactly to its minimum was still suggested 1 piece).
  - Test order, its lines and audit row deleted afterwards; PO numbers come from the latest order, so nothing else to reset.
- Second part: purchases list (5 invoices, 3 overdue, partly paid shows "$400.00 paid"), Pay opens the supplier payment pop-up on the right invoice (closed without paying); suppliers list figures match; Vetus BV record shows 3 prices paid, its open invoice, and Statement opens the statement with Vetus BV selected. 30 tests pass (price history test added; registry test covers `purchase-orders/reorder`, which was wrongly read as a purchase order id).

## Phase 9 (2026-12-10)

- `npm test`: 33 pass (new `src/lib/stock.test.ts`: running balance, daily levels, dead stock). `tsc` and eslint clean.
- Browser (Xpert Marine, 1440 / 390, light and dark; shots in `docs/next/shots/phase-9`): stock value $28,235.20 over 14 products in stock; product 1003 shows 3 movements linked to YME-55120, JC-2026-0001 and JC-2026-0002 with balances 12 → 11 → 10; edit pop-up opens; A4 labels with "one per item in stock" printed 10 + 6 labels; services show 12-month billing (Labour $1,215); transfers and counts render their empty states.
- Demo data note: every movement was recorded when the database was filled, so "last moved" is today and nothing is dead stock yet.

## Phase 10 (2026-12-10)

- `npm test`: 38 pass (new `src/lib/finance.test.ts`: bucket edges at 30/31/90/91 days, ageing rows and totals, weekly forecast with overdue apart, reconciliation match of 1/2/3 lines, quarter presets across the year end). `tsc` and eslint clean.
- Browser (Xpert Marine; shots in `docs/next/shots/phase-10`): ageing receivable $1,935.12 (Rami Saade $771.73 in 61–90), payable $3,827.99 all 31–60 (matches the purchases list); cash forecast starts at −$31,948.58, the same as Cash & bank (demo books have no opening capital), with everything past due shown apart; reconciliation: statement −$27,774.42 → suggested JV-2026-00002 + JV-2026-00004, "Tick them" balanced it (not saved); quick periods highlight the active one. The demo has no cheques, so the calendar showed its empty state.

## Phase 7 stage B (2026-12-10)

- `npm test`: 38 pass. `tsc` and eslint clean. Migration applied to the local database only.
- Browser (Eliche Radice, manager; shots in `docs/next/shots/phase-7b`): browser set offline, 2 oil filters sold for cash → "Sale OFF-F6H-0001 kept on this till", 1 waiting; back online → sent as POS-2026-00001 with its journal entry, flagged "stock went to −2"; the same sale replayed from the device → no second sale; Mark checked cleared the list; a planted unsent sale of the shift disabled Close shift with the reason; production build: reload while offline → till starts, card sale OFF-ZDV-0001 kept, sent on reconnect; online sale still saved normally.
- Found: on the dev server only, a page reloaded while offline shows but its scripts don't start (the dev server's live-reload); in the production build they do. Test offline reloads on a build.
- Test sales, shift, rate, journal entries, log rows removed and counters put back.

## Phase 11 (2026-12-10)

- `npm test`: 41 pass (new `src/lib/payroll-summary.test.ts`: drafts left out, weekly runs grouped by month, unpaid approved runs, year totals, service length; registry ignores `payroll/summary`). `tsc` and eslint clean.
- Browser (Xpert Marine; shots in `docs/next/shots/phase-11`, 1440 light and 390 dark): a contact message sent from the public contact page showed on the overview (To answer 1); "Offer" made customer Karim and opened a new offer with him filled in; "Customer" then opened the same customer (no duplicate); December payroll created and approved: summary gross $3,800.00, employee NSSF $114.00, net $3,686.00, employer NSSF $855.00 (22.5%), cost $4,655.00; employee page shows the payroll; Edit → Save returns to the employee.
- Found: after adding a server action the running dev server answered "reading 'apply'" until restarted (stale module, dev only).
- Test message, customer, payroll, counter and log rows removed.

## Phase 12 (2026-12-11)

- `npm test`: 43 pass (new `src/lib/activity.test.ts`: record links, none for deleted records; day grouping in Beirut time across midnight). `tsc` and eslint clean.
- Browser (Xpert Marine; shots in `docs/next/shots/phase-12`, 1440 light, 390 dark): audit log 51 entries (39 created, 12 changed), filtered to offers 8 with links to XM-OF-2026-0001…0005; customer page shows its History; compact rows set data-density and shrink list rows; start page Workshop saved as a cookie and the next sign-in opened /workshop; Deactivate asks "Deactivate Xpert Marine Accountant?" and Cancel left the account active.
- No test data written; preferences reset afterwards.

## Phase 13 (2026-12-11)

- `npm test`: 45 pass (new `src/lib/actions/guards.test.ts`; checked that it fails on a probe action with no guard). `tsc` and eslint clean.
- Accessibility: axe-core on 18 pages × light and dark at 1440: 0 violations after the fixes (D-076).
- Role flows (`e2e/role-flows.js`, dev server): manager, accountant, stock, worker, marketing, cashier: 14/14 pages each as expected.
- Speed (`e2e/perf-pages.js`, production build on port 3200, local copy `marineos_perf` seeded with 20,000 invoices, 60,000 lines, 3,000 customers, 2,000 products, 50,000 audit rows; median of 3 loads after a warm-up; "load" = load event):

| Page | Before | After |
|---|---|---|
| Accounting overview | 7,768 ms (16,009 rows) | 187 ms (31 rows) |
| Stock | 2,579 ms (2,022 rows) | 321 ms (100 rows) |
| Ageing | 855–1,027 ms (2,403 rows) | unchanged, a full report |
| Dashboard / Owner view | 394–767 ms | same |
| Invoices, Customers, Audit, Reports, Statements, an invoice, a customer | 150–470 ms | same |

  First byte stays under 25 ms on every page (streamed). The seed adds no journal entries, so money reports are not meaningful on that copy; it is only for timing. The dev database was not touched.
- Shots in `docs/next/shots/phase-13`.

## Phase 14 (2026-12-11)

- `tsc` and eslint clean. No database change.
- Browser (dev server, shots in `docs/next/shots/phase-14`): at 1440 the hero builds, the chapters section pins and turns 4 chapters, the fleet row pins and travels sideways (2 pinned sections); at 390 nothing pins, chapters are a list, the fleet row swipes, no sideways overflow; with reduced motion nothing pins and no text is left hidden; no page errors. The card-to-page morph needs a browser with View Transitions; a still shot cannot show it, check it by hand.
- Found and fixed: the user lookup ran before the page became dynamic ("new Date() while prerendering"); the fleet card had lost its link role.
