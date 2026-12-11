# Website guidelines (public company websites)

Updated 2026-12-11 (D-081). The owner rejected both earlier passes: phase 14 ("broken animation") and the restrained design-kit version ("looks like a PowerPoint"). The direction is now **cinematic**: scroll-driven scenes, smooth scrolling, micro-interactions on everything a visitor can touch. This file is the rulebook for that direction; the Xpert Marine site is the reference build (`src/app/site/[company]/_xm/`).

## Why the earlier animation broke (and the rule that prevents it)

Next streams the page inside a Suspense boundary and React hydrates it **after** the shell. Motion code in the shell ran first, split text and wrapped sections for pinning, and React then found a DOM it did not render, threw the page away and rebuilt it, leaving every animation attached to dead nodes.

- **Rule 1.** Code that changes the DOM (SplitText, pinning, wrappers) runs from a client component **inside the page it animates** (`scenes.tsx` is rendered by `home.tsx`), never from the layout.
- **Rule 2.** The shell (`motion.tsx`) only owns things that don't rewrite page content: smooth scroll, the cursor, the header, page transitions, the loader. It uses event delegation for page elements.
- **Rule 3.** No `new Date()` in server components of the site (it blocks prerender): the footer year is a client component; pages reading "today" call `await connection()` first.
- **Rule 4.** Every picture path the site uses must be public in `src/proxy.ts` (the `/site-photos/` folder was redirecting to the login page).

## Stack

- GSAP 3.13+ (ScrollTrigger, SplitText, both free) and Lenis for smooth scroll, driven from one GSAP ticker.
- Plain CSS in `cinema.css`, every rule scoped under `.cx` or a `cx-` class, so nothing leaks into the ERP app.
- Fonts: Inter Tight (text and display) with Instrument Serif italics for one accent word per heading.
- Colours: deep navy `#050b16`, ink `#f2f5fa`, accent `#3d8bff` (the logo's blue, lifted for dark grounds); inner pages keep a light paper ground under a navy title band.

## Motion inventory (Xpert Marine home)

| Scene | What moves |
|---|---|
| Loader (first visit per session) | name rises letter by letter, counter 000→100, panel lifts into the hero |
| Page change | two-colour curtain covers the jump, lifts on the next page |
| Hero | photo settles from 1.35×, headline rises letter by letter, pointer leans the photo; on scroll the photo is framed into a rounded still while the text leaves |
| Statement | words light up as they pass; two small photographs open inside the sentence |
| Services | pinned film strip slides sideways; photos pan inside their cards; counter and progress line |
| Process | pinned; each step wipes its photograph over the last; counter rolls; bars fill |
| Marquee | two lines in opposite directions; speed and lean follow scroll velocity |
| About | photo opens from below and drifts; each point draws its rule |
| Coast | five photographs at five speeds around a held, inverting title |
| Final | a window grows to full screen, then the call to action rises |
| Everywhere | custom cursor (grows on links, "View" label on cards), magnetic buttons, rolling button labels, sliding arrows, drawn underlines, header hides going down and returns going up, scroll progress line |

Under `prefers-reduced-motion` nothing moves, nothing is hidden, and pinned scenes become ordinary sections. On touch screens there is no cursor; under 1024 px the pinned scenes become stacked sections with reveal-on-arrival.

## Photographs

Stand-ins from Wikimedia Commons (credited in the footer) until the company uploads its own in Marketing → Website; the slots take the company's picture first. Full-screen scenes use the 1920 px files.

## Checks before showing the owner

Typecheck and lint; then a headless browser (`playwright-cli`, not the owner's own browser) at 1440×900 and 390×844, a screenshot at each scene's scroll position, and no page errors in the console.
