# Selling at the till without internet: design for review

**Status:** approved by the owner on 2026-12-10 (all 7 proposals and the three new fields) and built: see D-066 in DECISIONS.md.
**Applies to:** the Eliche Radice till (the only company with a point of sale).

## What it would do

When the internet drops, the cashier keeps selling. Each sale is saved on the till computer and its receipt prints straight away. When the connection comes back, the till sends the saved sales to the server one by one. The server then does what it does today for every sale:

- gives the sale its real number;
- takes the items out of stock;
- posts the sale to the accounts.

Nothing is posted twice. Each offline sale carries a code that is unique to that sale, and the server ignores a code it has already received.

## How other systems handle it

| System | What it does offline |
|---|---|
| [Shopify POS](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/selling-offline/offline-features) | Cash keeps working. Orders and stock sync when the connection returns. Cards work offline only if a manager has allowed it, and there's a risk of declined payments, so Shopify advises reconnecting within 24 hours. |
| [Odoo](https://www.odoo.com/documentation/20.0/applications/general/offline_mode.html) | Meant for short outages. Changes wait in a queue on the device and are sent when the connection is back. The till shows how many orders are waiting. |
## Decisions needed from you

1. **The number on the receipt.**
   - **Proposed:** an offline sale prints with a temporary number, for example `ER-OFF-T1-0012` (T1 is the till). After sending, the sale gets its real `POS-2026-…` number, and its page shows both numbers.
   - **The question:** is a temporary number acceptable on the customer's receipt? Check this with your accountant for VAT.
   - **The alternative:** reserve a block of real numbers for each till in advance. That avoids a second number, but numbers can be left unused.
2. **Card payments.**
   - **Proposed:** allowed. The card machine is separate from the app, so the cashier records the amount only once the machine has approved it, exactly as today.
   - **Or:** cash only while offline, as Shopify does by default.
3. **Price changes.** If a price changed on the server while the till was offline, the sale keeps the price the customer paid. **Proposed:** yes, and such sales are listed for a manager to see.
4. **Stock.** The till can't see other tills' or the warehouse's sales while offline, so stock can go negative. **Proposed:** the sale is accepted anyway and goes on a "to check" list. Your current rule "sell when out of stock: off" can't be enforced offline.
5. **Closing the shift.** **Proposed:** a shift can't be closed until every offline sale has been sent, so the cash count includes them.
6. **Limits.** **Proposed:** a warning after 24 hours offline (Shopify's guidance). No limit on the number of sales.
7. **Refunds.** **Proposed:** not available offline. A refund changes a posted sale, so it waits for the connection.

## What it needs

- **Database change (needs your approval):** three new fields on counter sales:
  - the unique code of the offline sale;
  - its temporary number;
  - when it was made offline.
- **On the till computer:** the products, prices and stock, the customer list and the open shift, kept in the browser's storage. All of it is deleted on sign-out.
- **No change** to how sales are numbered, posted or taken out of stock. The server uses the same code it uses today, only later.

## Not included

- Invoices, receipts, vouchers or anything else that posts to the accounts is never finished on the device.
- Opening a new shift while offline.
