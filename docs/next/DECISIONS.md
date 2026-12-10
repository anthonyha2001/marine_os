# Decisions

| ID | Date | Decision | Why | Reversible? |
|---|---|---|---|---|
| D-001 | 2026-12-10 | Next gen = the marine ERP with an OS-grade shell, not a generic web desktop | Owner's choice, after the audit showed the repo is the live ERP of two companies | Yes |
| D-002 | 2026-12-10 | Windows host existing pages in same-origin iframes ("framed" mode) | All 74 pages work in windows without touching business code; each window keeps its state; a page crash stays inside its window | Yes: a window body is one component |
| D-003 | 2026-12-10 | The desk lives at `/desk/[company]`, beside the classic shell, which stays the default and serves phones | No risk to daily work while the desk matures | Yes |
| D-004 | 2026-12-10 | Visual identity "Chart Room / Night Watch" (light/dark of one system); "Hull Glass" rejected | Legible all day, distinctive; blur costs GPU on workshop PCs and fails contrast | Yes |
| D-005 | 2026-12-10 | No new runtime dependencies for the shell (own store, own drag/resize, lucide icons) | Smaller bundle, fewer supply-chain risks, full control of motion | Yes |
| D-006 | 2026-12-10 | Layouts saved in localStorage first; server sync later, behind a reviewed migration | No schema change on a production database without the owner | Yes |
| D-007 | 2026-12-10 | Development uses a local Docker Postgres (`marineos_next_pg`, port 55432), never the production Supabase | Production data must not be touched by development | — |
| D-008 | 2026-12-10 | Work proceeds phase by phase; each next phase starts only on the owner's command | Owner's request | — |
| D-009 | 2026-12-10 | Generic studios (dev, network, media, research) and AI are left out | No business need found; AI provider not configured | Yes |
| D-010 | 2026-12-10 | taste-skill's page gate is not run on the desk | It checks marketing pages (one section per screen, photographs, hero); the desk is an application. Its house rules that apply (no violet, real icons, motion layer, plain copy, no fake numbers) are adopted in DESIGN_SYSTEM.md | Yes |
