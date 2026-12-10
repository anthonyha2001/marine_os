# Feature inventory

What exists on `main` (kept, and opened as desk apps) and what the next generation adds.

## Existing modules (all preserved)

| Family | Pages | Highlights |
|---|---|---|
| Overview | Dashboard, Owner dashboard | Today's figures; owner view across the business |
| Sales | Offers (+ revisions, share link, customer accept), Invoices (from offers or job cards, bulk PDF/Excel/send), Credit notes, Letters on letterhead | Numbering per company and year; PDFs; per-line discounts |
| Customers | Customers, Vessels (engines, history), Statements, Portal messages | Customer portal with boats, live work tracker, invoices, offers, warranties, messages |
| Workshop | Appointments, Job cards (board), Warranties + claims | Engine hours, parts from stock, invoice from job card |
| Point of sale | Till, Counter sales, Shifts & reports, Prices & margins, Settings | Barcode scan, `3*` quantities, refunds, shift reports |
| Purchasing | Purchase orders (PDF, receive), Purchases, Suppliers (documents), Supplier statements | Landed cost; receive goods from PO |
| Stock | Products, Services, Serial numbers, Stock counts, Transfers | Fractional quantities, barcodes, minimum stock |
| Money | Receipts, Vouchers, Cheques, Cash & bank, payment pop-ups | Payments open on any page (`?pay=`) |
| Accounting | Overview, Reports, Profit, Journal, Chart of accounts, Bank reconciliation | Ledger in SQL, period locks, reversals |
| Marketing | Overview, Website builder (pages, blocks, design) | Public sites per company with catalogue, booking, accounts |
| People | Staff, Payroll runs | Payroll posting with undo by reversal |
| System | Company details, Team & roles, Audit log, Recycle bin | 7 roles + custom access; full audit trail |
| Shell | Sidebar, tabs, "+ New", notices bell, Ctrl+K search, F-key shortcuts, `?` sheet, Enter-to-next-field, row keys, PWA install | Driven by `lib/navigation.ts` |

## Added by the next generation

| Feature | Phase | Built on |
|---|---|---|
| Desk with windows, snapping, dock, launcher, status bar, 4 workspaces | 1 | Every existing page, framed |
| Phone launcher | 1 | Classic responsive pages |
| Command engine (apps, creates, records, windows, utilities, history, favourites, bindings) | 2 | `navigation.ts`, `globalSearch` |
| Calculator, VAT, USD↔LBP, date maths | 2 | `VAT_RATE`, stored exchange rate |
| Object inspector | 3 | Prisma reads + AuditLog |
| Activity timeline | 3 | AuditLog |
| Notification centre, control centre, focus mode | 3 | `noticesFor` |
| Cross-app actions, role presets, dark pages | 4 | Existing create flows (`?new=`, `offers/new`, …) |
| Business automations | 5 | Audit events (after owner review) |
| Server-synced layouts | 6 | New table (after owner approval) |
