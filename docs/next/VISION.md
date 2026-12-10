# Vision: Marine OS, next generation

## One sentence

Marine OS becomes the desk where Xpert Marine and Eliche Radice run the day. Every customer, boat, job, invoice and payment is one keystroke away, and the screens a person needs stay open side by side the way they left them.

## Who it is for

| Person | Their day | What "extraordinary" means to them |
|---|---|---|
| Workshop lead | Job cards, boats, engine hours, parts | The board, the boat's history and the parts list open together; a finished job becomes an invoice in one command |
| Cashier | Till, sales, prices, shifts | The till opens full-size every morning; price checks never leave the sale |
| Accountant | Receipts, vouchers, journal, statements, cheques | Statement, ledger and receipt side by side; USD/LBP and VAT sums in the command bar |
| Manager / owner | Everything, both companies | Today across the company in one feed; any record inspected without losing their place |

## Product principles

1. **The business logic is the product.** The shell adds speed and context. It never re-implements posting, numbering or stock.
2. **Keyboard first, pointer friendly.** Every action has a command; every command can have a shortcut.
3. **Several things at once.** Windows, snapping and workspaces exist so related records can be seen together, not for show.
4. **Nothing pretends.** No fake statistics, no buttons that do nothing, no AI that isn't connected. Empty states say what to do next.
5. **Quiet by default.** Motion explains where things came from and went to. Colour is reserved for state and for the company's own accent.
6. **Phones get their own design.** A phone is a launcher, a search field and one record at a time, not a shrunken desktop.

## What is in scope (mapped from the brief)

| Brief item | Decision | Why |
|---|---|---|
| Desktop environment (windows, dock, launcher, workspaces, snapping, notifications, control centre, themes) | **Build** | It's the core of the new experience |
| Universal command engine | **Build**, on top of `navigation.ts` | Already half-present; becomes the centre |
| Cross-app actions, object inspector, activity timeline, workspace presets | **Build** | They join the 70+ pages into one system |
| Extension system | **Build** as typed registries (apps, commands, inspectors, actions) | So new modules plug in without touching the shell |
| Utilities | **Build into the command engine**: calculator, USD↔LBP at the stored rate, VAT, date maths | These are the sums staff do on a phone calculator today |
| Project Studio | **Map to the Workshop**: job cards already are the company's projects | Avoid a second task system |
| Automation Studio | **Later (phase 3)**, as business rules on audit events ("job card closed → draft invoice") | Valuable, but it touches posting rules; designed carefully, not rushed |
| Knowledge / Data / Research / Media studios | **Not now** | No business need found in the audit; would compete with the ERP for quality |
| Developer Studio, Network diagnostics, terminal | **No** | Not this business's work; a shell endpoint would be a security risk |
| AI Workspace | **No until a provider is configured** | The repo has none; the UI will not pretend |

## Success looks like

- A user opens the desk and their workspace is exactly as they left it, within a second.
- The ten most common tasks of each role take fewer clicks than in the classic shell.
- Every page of the classic system works inside a window, with no change to business code.
- Lighthouse accessibility ≥ 95 on the desk; keyboard can do everything a mouse can.
