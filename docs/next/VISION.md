# Vision: Marine OS, next version

## In one sentence

The same Marine OS, rebuilt page by page: a complete new design, faster navigation, and on every page the extra tools that turn it from a record-keeping system into the place where Xpert Marine and Eliche Radice actually run the business.

## What we are doing

1. **Redesign completely.** A new design system (colours, type, spacing, components, light and dark) applied to every page, one page at a time. No page keeps the old look.
2. **Better navigation.** Finding any page, record or action takes seconds: a redesigned sidebar, a command bar that also acts and calculates, record previews without leaving a list, recent items and favourites, and consistent list and detail layouts everywhere.
3. **More useful features and tools.** Each module gets the tools a marine workshop and chandlery need but don't have yet: ageing of what customers owe, service reminders by engine hours, a workshop planning board, reorder suggestions, cash-flow views, and more (listed per phase in ROADMAP.md).
4. **Keep what works.** The business logic (numbering, ledger posting, stock movements, period locks, permissions, PDFs, the portal) stays as it is and is only extended. A redesign never puts the books at risk.

## Who it is for

| Person | What the new version gives them |
|---|---|
| Workshop lead | A planning board of jobs by technician and day, each boat's full service history, service due by engine hours |
| Cashier | A faster till, price checks without leaving the sale, a clean end-of-day close |
| Accountant | What's owed and to whom (ageing), cash flow, VAT ready for the declaration, statements in one click |
| Stock worker | What to reorder and from whom, stock value, movement history per product |
| Manager / owner | Today's priorities on one screen, both companies at a glance, every record one search away |

## Design principles

- **Dense but calm.** An ERP shows a lot of data; the design makes it readable through hierarchy, alignment and restraint, not by hiding it.
- **The same patterns everywhere.** Every list page and every record page follows one layout (from the Polaris and Carbon ERP references), so learning one page teaches all of them.
- **Keyboard first.** The existing F-keys, Enter-to-next-field and row keys stay and grow; every action has a command.
- **Nothing pretends.** Real numbers only; empty states say what to do next; no buttons that don't work; no AI unless a provider is connected.
- **Phones get their own layout** for the pages people use on the move (job cards, stock lookup, customer, approvals).

## References in use

- **Taste skill**: anti-generic rules (no violet, no fake numbers, real icons, purposeful motion, plain wording).
- **Web design guidelines**: accessibility and interaction checks on every redesigned page.
- **design-md-library** (awesome-design-md): visual direction from Linear, Stripe, Ramp, Mercury, Square and Shopify.
- **erp-design-reference**: Shopify Polaris and IBM Carbon guidelines for list pages, record pages, tables, filters, forms and states.
- **Playwright CLI**: every page screenshotted before and after, at 1440, 1280, 1024 and 390 px, in light and dark.
