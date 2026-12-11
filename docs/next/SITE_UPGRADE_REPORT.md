# Eliche Radice website upgrade and customer app: final report

Branch `site-upgrade` (the customer app branch `customer-app` is merged into it). Nothing is merged into `main`,
pushed or deployed. Written 2026-12-11 after phase 10. The plan this follows is `SITE_UPGRADE_AUDIT.md`; every
decision has a row in `DECISIONS.md` (D-088 to D-097).

## What changed, phase by phase

| Phase | What the visitor or owner gets | Decision |
|---|---|---|
| 1 | Audit of the live site, plan, baseline screenshots (`shots/site-baseline/`) | - |
| 2 | Empty Shop and Gallery leave the menu and say so; boats named like test data hidden (records kept); Charter shows the bookable fleet | D-088 |
| 3 | Own title, description, canonical address and share picture per page; sitemap and robots; WebP photos (12.6 MB to 5.7 MB); scroll scenes set up one by one | D-089 |
| 4 | A page for each service (details, duration, steps and questions when the owner fills them in) with a quote form that takes up to 4 photos; photos in the staff inbox (staff only) | D-092 |
| 5 | Gallery photos can carry a before photo: a before/after slider (drag, click or arrow keys) | D-093 |
| 6 | Why trust us and Our team blocks, hidden until filled in; "What your website still needs" checklist (15 checks) on the Website screen | D-094 |
| 7 | The Customer app block leads to the installable app (Get the app) and its phone turns through work, trip and messages screens, with controls and a pause button | D-095 |
| 8 | Shop search, the owner's own categories, order and live count on the full shop | D-096 |
| 9 | Propeller guide page (/propeller-guide) and block: six parts on an animated drawing, general facts with sources | D-097 |
| 10 | QA at every width, Lighthouse, fixes below, screenshots (`shots/site-final/`) | - |
| App | One installable app for both companies at /p: password sign-in, Rent and Trips, trip page with boarding pass QR, check-in with signature and ID photo, calendar file, change or cancel request, dock view for staff, notifications, day-before reminder | D-090, D-091 |

All existing animations, scenes, the loader and the page curtain are kept. Nothing was invented: every new section
stays hidden until the owner enters real content, and the checklist tells the owner what is missing.

## Checks run (phase 10)

- Typecheck, lint of the whole project and 71 unit tests: all clean.
- Production build, then 21 routes (12 Eliche Radice pages, 4 Xpert Marine, 4 app entry pages, a service page) at
  1440, 1024, 768, 390 and 320 px: no error status, no sideways scroll, no console error (105 page loads).
- Browser tests per phase: quote with a photo end to end (visitor, staff inbox, staff-only photo, other company
  refused); owner saving service steps and questions; before/after pair uploaded through the editor and moved by
  mouse and keyboard; trust blocks and checklist; app tour (auto, manual, pause, reduced motion); shop search,
  chips, order and empty result; propeller guide parts.
- Lighthouse 12, mobile, local production build:

| Page | Performance | Accessibility | Best practices | SEO | LCP |
|---|---|---|---|---|---|
| Home | 44 | 96 | 100 | 92 | 6.0 s |
| Service page | 70 | 100 | 100 | 92 | 6.0 s |
| Propeller guide | 68 | 97 | 100 | 92 | 5.6 s |
| Shop | 65 | 100 | 100 | 92 | 5.0 s |

Home performance is where phase 3 left it (43 to 48 between runs): the time goes to React hydrating the page, the
first-visit loader and content streaming in; going further means dropping the loader or animations, which the brief
keeps. Layout shift is 0 on every page.

## Fixed during QA

- The hero photo (and the other parallax photos) stopped about 60 px short of the right edge on both company sites:
  a general image rule beat their own. This was already on the live site.
- The app's Create account screen scrolled sideways at 320 px for half a second while the company choice animated.
- Heading order on the shop and the guide; the guide's source line was too faint.
- The propeller guide's pitch check is off by default: the plan said no recommendation tool. It is built, tested
  and sourced (300 to 400 RPM per 2 inches of pitch, Mercury Marine and West Marine); a switch on the block turns it on.

## Not done, or done differently from the plan

- Phase 5: no repair type, linked service or full-screen viewer on gallery items; the caption carries the details.
- Phase 8: no specifications, stock status or several photos per product. Marine OS has no product categories, so
  the website has its own optional category per product. Related products already existed.
- Phase 7: three app screens are shown (work, trip, messages), not every portal screen; no "boat passport".
- Phase 9: no 3D viewer (needs a real model and data from the owner).
- Xpert Marine keeps its plain services list, catalogue and gallery; the new pages are Eliche Radice only.

## Open, already there before

- An unknown address (service, product) shows the 404 page with status 200, because pages stream in.
- Lighthouse flags the contrast of the small gold label in the call-to-action band and the step numbers on the home
  page (measured while they animate in).

## Before going live (needs your approval)

1. Merge `site-upgrade` into `main` and deploy. The production deploy applies five migrations, all additive (new
   nullable columns and new tables only): `20261212030000_service_pages`, `20261212040000_customer_app`,
   `20261212050000_customer_app_trips`, `20261212060000_gallery_before_after`, `20261212070000_shop_categories`.
   Preview deploys do not touch the database, but a preview pointed at the production database would fail on the
   new columns until production has them.
2. In Vercel set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (push notifications) and `CRON_SECRET`
   (day-before reminder). Without them the app works and simply sends no notifications.
3. The reminder runs once a day (15:00 UTC); on the Vercel Hobby plan daily is the most a cron can run.
4. Push notifications are not yet tested on a real phone (a headless browser cannot receive them).

## What the owner needs to provide

Everything is listed live on Marketing, Website ("What your website still needs"): contact details, WhatsApp,
opening hours, an own home photo, the real services with photos, steps and questions, photos of the work and a
before/after pair, product photos and categories, true key numbers, customer reviews with permission,
credentials, the team, and brand logos with permission.

## Local only

- The speed-test database `marineos_perf` (20 000 invoices) was emptied by mistake while generating a migration;
  the script that filled it was never committed. Production and the main local database were not touched.
- Test records left in the local database from the app tests: the test customer with phone 03 607529, booking
  RB-2026-0016 set to confirmed. Test rows made in phases 4 to 9 were removed. The boat "testexampleboat0001" was
  there before and is hidden from the website by D-088; it is kept (no deletion without your approval).
