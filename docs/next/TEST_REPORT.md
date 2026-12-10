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
