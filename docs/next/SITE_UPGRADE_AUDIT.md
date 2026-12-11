# Eliche Radice website upgrade: audit and plan (phase 1)

Branch `site-upgrade` (from `next`). Nothing here is merged into `main` or deployed until the owner has reviewed it.
Audited 2026-12-11 against the live site https://os.elicheradicelb.com/site/eliche-radice (read only) and the code in
`src/app/site/[company]` (the Eliche Radice blocks are in `_er/`, the shared shell and motion in `_xm/`).

Baseline images: `docs/next/shots/site-baseline/` — `d…` desktop 1440×900 and `m…` phone 390×844 first screens of every
page; `sheet-d.jpg` and `sheet-m.jpg` are the home page filmed while scrolling (one frame per screen).

## 1. What already works (keep)

- **The look**: deep navy, cream, gold accent, serif display type with italic gold second lines, large
  photography. It already reads as a premium marine brand, not a template.
- **The motion system** (GSAP + ScrollTrigger + SplitText, Lenis smooth scroll, D-082). Measured while scrolling the
  live home page: steady 60 fps (median frame 16.7 ms, 95th percentile 16.9 ms desktop / 17.3 ms phone, 0 and 1
  frames over 50 ms). Layout shift 0. Reduced motion and the theme's "motion off" already stop every scene.
  Scenes to preserve exactly (`_er/scenes.tsx`):
  1. Hero and page banner: photo settles while the title rises letter by letter; on scroll the words clear and the
     photo frames down (banners sink slower than the page).
  2. Services: stacked cards, one scroll = one card sliding over the previous (phones too).
  3. Steps: a gold line runs through the steps and lights each one (down the side on phones).
  4. Photographs open from below and drift inside their frame; numbered points draw their rules, then words rise.
  5. Portal phone: tilts up on arrival, the work order moves through its stages.
  6. Charter: the yacht opens out of a window to full screen, then the title rises.
  7. Closing call: a window grows to full screen, then the words rise.
  8. Footer: the company name rises letter by letter. Plus the loader/curtain entrance, the custom cursor and the
     magnetic buttons from `_xm/motion.tsx`.
- **Everything is editable** in Marketing → Website: pages, blocks (hero, stats, services, products, split, steps,
  gallery, testimonials, FAQ, portal, charter, CTA, contact, text, video, logos), visibility and order, theme
  (colours, fonts, corners, motion), SEO title and description per page.
- **Working journeys**: contact form, booking an appointment, account (portal sign-in/sign-up), boat rentals with
  direct booking, hours and opening hours (D-083 to D-087). No console errors and no failed requests on any page;
  no sideways scroll at 1440 or 390.

## 2. What is weak (evidence)

| # | Area | Finding |
|---|------|---------|
| 1 | Content | **Shop and Gallery are empty**: hero, then straight to the footer. No empty state, yet both are in the menu and the home page has a "Shop" service card. |
| 2 | Content | **Rentals shows a boat named "example"** with no photo (a dark panel); the page also has a large empty navy band above the footer. |
| 3 | Content | **Charter and Rentals contradict each other**: Charter (and the home page) say "Bookings open soon, join the waiting list" while Rentals takes bookings now. |
| 4 | Content | All photographs are licensed Wikimedia stand-ins (credited in the footer). One (shop banner) shows a Wärtsilä propeller with its logo: it can read as a partnership. Nothing shows the real workshop, team or work. |
| 5 | Trust | No testimonials, projects, team, certifications, partners, location map or history on the site; About is one paragraph. Blocks exist for some (testimonials, logos) but are empty. Must come from the owner, never invented. |
| 6 | Services | One services page; no page per service (process, duration, FAQ, related, quote with photos). The quote/contact form takes no photographs. |
| 7 | SEO | No canonical URLs, no Open Graph image, no structured data (LocalBusiness), Shop and Charter have no description, `robots.txt` and `sitemap.xml` redirect to the login page. |
| 8 | Speed | Lighthouse (live, mobile / desktop): home 43 / 78, services 54 / 81. Mobile LCP 6.2 s and 10.0 s, total blocking time 1,040 ms and 470 ms. Cause: hero photos served as JPEG up to 1920 px to phones (`sizes="(orientation: portrait) 160vh"`), ~1.2–1.6 MB of image savings available (WebP/AVIF), 9.5 s of main-thread work on a mid phone (scenes set up at once). |
| 9 | Access | Accessibility 92: some images without width/height, an `aria-*` attribute on an element that does not allow it, some low-contrast text (small grey on navy). Best practices 100. |
| 10 | Gallery | Gallery items are a single photo + caption: no before/after pair, no repair type, no technical details, no link to a service. |
| 11 | Shop | Products come from inventory (no prices, "ask for a quote"); no categories, search, filters, specifications, compatibility, several photos or stock shown. |
| 12 | Portal section | Good animated phone, but it shows only the work order; boats, invoices, warranties, appointments and messages exist in the real portal and are not shown. |

## 3. Plan (phases; each ends with screenshots, tests and a stop for the owner's review)

Each phase starts with a short sourced reference pass (premium marine, automotive and engineering sites, and the
skill rules), and keeps every scene listed in 1. No fake content: where content is missing, the site hides the
section or shows a tasteful empty state, and the admin shows a checklist of what to provide.

1. **Audit, branch, baseline** (this document). Done.
2. **Clean-up and honesty**: empty states for Shop and Gallery (or hide them from the menu automatically when
   empty); hide boats whose name or details look like test data from the website (records kept); one boat experience
   (Charter becomes the rental fleet when rentals are on, waiting list only when no boat is published); replace the
   branded stand-in photo; fix the empty band on Rentals.
3. **SEO and speed** (no visual change): canonical, Open Graph image per page, LocalBusiness and Service structured
   data, sitemap and robots for the public site, descriptions; responsive WebP/AVIF images with correct `sizes`,
   dimensions on every image, scenes set up lazily per section on phones. Target Lighthouse 90+ where reachable;
   measured, not claimed.
4. **Services**: a page per service (photo, explanation, benefits, process, duration if set, FAQ, related, book and
   quote), managed in Marketing → Website; quote requests with photo upload into the existing website messages.
5. **Projects (before and after)**: gallery items get an optional "before" photo, repair type, details and service;
   interactive slider and full-screen viewer; empty state.
6. **Trust and about**: team, history, facilities, certifications, partners, testimonials and location as editable
   blocks that stay hidden while empty; an owner checklist in the admin.
7. **Portal showcase**: the real portal screens (boats, work progress, invoices, warranties, appointments,
   messages) in the existing phone scene, demo data labelled as such; a "boat passport" view only if built on data
   the portal really has.
8. **Shop as a catalogue**: categories, search, filters, specifications, stock status, several photos, related
   products, quote request.
9. **Propeller viewer**: a 3D viewer only with a real model and real data from the owner; until then a lightweight
   interactive explainer of pitch, diameter, blades and balancing with general (not invented) facts and no
   recommendation tool.
10. **Final pass**: all widths (320 to 1920), every route and form, console and network, Lighthouse, before/after
    screenshots, report.

## 4. What the owner needs to provide

Real photographs (workshop, team, balancing machine, finished propellers, before/after pairs), the company history
and team names and roles, genuine certifications and brand partnerships (with permission to show logos), customer
testimonials with permission, the workshop address for the map, service durations, the real rental boats (or
confirmation that "example" can be hidden), and a 3D model or drawings of a propeller if the 3D viewer is wanted.
