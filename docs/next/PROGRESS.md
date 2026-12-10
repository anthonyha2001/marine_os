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
