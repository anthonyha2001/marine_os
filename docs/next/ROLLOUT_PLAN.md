# Rollout plan: switching from `main` to `next`

Done on 2026-12-11: the owner gave full autonomy and asked to go live. `next` was merged into `main`; the production build applies the migrations itself (D-084).

## What changes on the database

Three migrations exist on `next` and not on `main`. Both are additive: no data is changed or removed, and the current `main` code keeps working with them in place.

| Migration | What it does |
|---|---|
| `20261210000000_offer_lost_reason` | adds a nullable "lost reason" column to offers |
| `20261211000000_boat_rental` | adds the rental fleet and booking tables and a "Boat rentals" tick on the website settings (off) |
| `20261210010000_pos_offline` | adds three nullable columns to counter sales (offline id, offline number, offline time) and a unique index on company + offline id |

Not included and still waiting for approval: leave days, staff documents, customer credit limit, boat expiry dates, workshop time clock, saved note count.

## Before the switch

1. **[owner]** Pick a quiet time (closed day or after hours) and tell the cashiers not to use the till during the switch.
2. Make sure no counter sale is waiting offline on any till (the waiting strip is empty).
3. **[owner]** Take a backup of the production database (Supabase dashboard → Database → Backups, or a `pg_dump`). Write down when it was taken.
4. Run the checks on `next`: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npx next build`. All must pass.

## The switch

5. The production build applies the migrations (`scripts/vercel-build.mjs`). If one fails, the deploy stops and the old version stays live.
6. **[owner]** Merge `next` into `main` and push. The host builds and deploys `main` as it does today.
7. Smoke test on production with the owner, one person per role: sign in, open the start page, open one invoice, one customer, one product; on the Eliche Radice till make one small sale and refund it; open the audit log and check that both appear.

## After the switch

8. Show **What's new** to everyone; share the user guide (`docs/next/USER_GUIDE.md`).
9. For the first week, check **Counter sales → To check** and the audit log every day.

## Going back

- **Code:** revert the merge commit on `main` and push. The old screens come back. They ignore the new columns, so nothing breaks.
- **Database:** the new columns can stay. Restore the backup only if data was damaged, and only with the owner, because it also removes everything entered after it was taken.
