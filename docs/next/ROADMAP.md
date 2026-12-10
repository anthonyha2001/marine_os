# Roadmap

Work runs **one phase at a time**. Each phase ends with tests, Playwright screenshots, a commit and a report; the next phase starts only on the owner's command.

| Phase | Name | Outcome | Status |
|---|---|---|---|
| 0 | Foundation | Audit, vision, three design directions and the chosen system, architecture, roadmap, queue | **Done, awaiting "next phase"** |
| 1 | The desk | Every existing page opens in a window: drag, resize, snap (halves, quarters, maximise), minimise to the dock, restore, 4 workspaces, layouts remembered, status bar, dock, Chart Room / Night Watch chrome with the contour wallpaper, phone launcher | Next |
| 2 | Command engine | One registry for apps, creates, records, windows, workspaces, appearance and utilities; fuzzy search; calculator, VAT, USD↔LBP at the stored rate, date maths; history, favourites, custom shortcuts; window switcher; "open beside" and preset commands | Planned |
| 3 | Context | Object inspector (properties, linked records, history) beside any window; activity timeline from the audit log with search and filters; notification centre from existing notices; control centre (appearance, wallpaper, reduce motion, focus mode, dock) | Planned |
| 4 | Connected work | Cross-app actions from the inspector and palette (offer → job card → invoice, customer → new offer, vessel → new job card); workspace presets per role; dark appearance for the pages inside windows | Planned |
| 5 | Automations | Business rules on audit events, such as "job card done → draft invoice" or "offer accepted → job card", with history and dry runs. **Needs a design review with the owner first**: it touches posting rules | Planned |
| 6 | Hardening | Accessibility pass against web-design-guidelines, performance budget, full test suite, layouts synced to the server (needs a migration, held for approval), documentation | Planned |

## Not planned

Developer Studio, network diagnostics, terminal, media studio, research studio, and an AI workspace without a configured provider. See VISION.md for why.
