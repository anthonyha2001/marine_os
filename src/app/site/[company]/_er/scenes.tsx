"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { stepScroll, withLenis } from "../_xm/scroll-bus";

gsap.registerPlugin(ScrollTrigger, SplitText);
// The phone address bar showing or hiding must not re-measure pinned scenes mid-scroll.
ScrollTrigger.config({ ignoreMobileResize: true });

// The Eliche Radice page scenes (D-082). This component sits at the end of each page, so it runs only after
// React has hydrated that page: GSAP may then split, wrap and pin the blocks without React rebuilding them.
// Scenes find blocks by their data- attributes, so any page the builder makes gets them. The shell
// (../_xm/motion.tsx) owns smooth scroll, the cursor and the entrance, and fires "cx:ready" when the loader
// or curtain has cleared. Theme motion "off" (or reduced motion) runs nothing; "calm" keeps only reveals.

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const EXPO = "expo.out";
/** Line masks clip; give them room below so italic descenders (the "y" of "day") are not cut off. */
const room = (split: SplitText) => {
  split.masks.forEach((m) => Object.assign((m as HTMLElement).style, { paddingBottom: "0.16em", marginBottom: "-0.16em" }));
  return split;
};

export function ErScenes() {
  useEffect(() => {
    const html = document.documentElement;
    const site = $(".er-site");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || site?.dataset.motion === "off") return;
    const calm = site?.dataset.motion === "calm";
    const fine = matchMedia("(pointer: fine)").matches;
    const off: (() => void)[] = [];
    const on = (t: EventTarget, type: string, fn: EventListener) => {
      t.addEventListener(type, fn);
      off.push(() => t.removeEventListener(type, fn));
    };
    const ctx = gsap.context(() => {});
    const mm = gsap.matchMedia();
    const intro = gsap.timeline({ paused: true });
    let alive = true;

    // D-089: the scenes are set up in short steps with a pause between them, so a phone stays responsive while
    // they are made (one long block was over a second of frozen page); what they do is unchanged.
    const step = () => new Promise<void>((r) => setTimeout(r, 0));
    document.fonts.ready.then(async () => {
      if (!alive) return;
      ctx.add(() => {
        heroIntro(intro);
        $$("[data-reveal]").forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: EXPO, scrollTrigger: { trigger: el, start: "top 90%" } }));
        $$("[data-stagger]").forEach((el) =>
          gsap.from(el.children, { y: 60, opacity: 0, duration: 1.2, ease: EXPO, stagger: 0.08, scrollTrigger: { trigger: el, start: "top 85%" } }),
        );
      });
      for (const h of $$("[data-split]")) {
        await step();
        if (!alive) return;
        ctx.add(() => {
          const split = room(SplitText.create(h, { type: "lines", mask: "lines" }));
          gsap.from(split.lines, { yPercent: 110, duration: 1.3, ease: EXPO, stagger: 0.09, scrollTrigger: { trigger: h, start: "top 88%" } });
        });
      }
      for (const scene of [clipScene, pointsScene, phoneScene, footerScene]) {
        await step();
        if (!alive) return;
        ctx.add(scene);
      }
      await step();
      if (!alive) return;
      if (!calm) {
        mm.add("(min-width: 1024px)", () => {
          heroScroll(true);
          bannerScroll();
          const undoStack = stackScene(true);
          stepsScene(true);
          charterScene(true);
          const undoFinal = finalScene(true);
          return () => {
            undoStack?.();
            undoFinal();
          };
        });
        mm.add("(max-width: 1023px)", () => {
          heroScroll(false);
          bannerScroll();
          const undoStack = stackScene(false);
          stepsScene(false);
          charterScene(false);
          const undoFinal = finalScene(false);
          return () => {
            undoStack?.();
            undoFinal();
          };
        });
      }
      ScrollTrigger.refresh();
      const play = () => intro.play();
      if (html.classList.contains("cx-ready")) play();
      else on(window, "cx:ready", play);
    });
    on(window, "load", () => ScrollTrigger.refresh());

    // the opening photograph settles while the title rises letter by letter (home hero or page banner)
    function heroIntro(tl: gsap.core.Timeline) {
      const hero = $("[data-er-hero], [data-er-banner]");
      if (!hero) return;
      const img = $(".cx-hero__img, .er-banner__img", hero);
      const lines = $$(".er-tl", hero);
      const chars = lines.flatMap((l) => room(SplitText.create(l, { type: "lines,chars", mask: "lines", charsClass: "cx-char" })).chars);
      // SplitText names each split line; a plain span may not carry a name, so the heading takes the whole title
      const title = lines[0]?.closest("h1, h2");
      if (title) {
        title.setAttribute("aria-label", lines.map((l) => l.getAttribute("aria-label") ?? l.textContent ?? "").join(" ").replace(/\s+/g, " ").trim());
        lines.forEach((l) => l.removeAttribute("aria-label"));
      }
      gsap.set($$("[data-hero-in]", hero), { visibility: "visible" });
      if (img) tl.from(img, { scale: 1.3, duration: 2.4, ease: EXPO }, 0);
      tl.from(chars, { yPercent: 115, rotate: 5, duration: 1.3, ease: EXPO, stagger: 0.02 }, 0.1).from($$("[data-hero-fade]", hero), { y: 30, opacity: 0, duration: 1.1, ease: EXPO, stagger: 0.08 }, 0.5);
      if (fine && img && hero.matches("[data-er-hero]")) {
        const px = gsap.quickTo(img, "xPercent", { duration: 1.2, ease: "power3" });
        const py = gsap.quickTo(img, "yPercent", { duration: 1.2, ease: "power3" });
        on(hero, "pointermove", ((e: PointerEvent) => {
          px((e.clientX / innerWidth - 0.5) * -2.4);
          py((e.clientY / innerHeight - 0.5) * -2.4);
        }) as EventListener);
      }
    }

    // home hero on scroll: from the first scroll the words clear and the photo frames down into a still
    function heroScroll(wide: boolean) {
      const hero = $("[data-er-hero]");
      if (!hero) return;
      const inset = wide ? "inset(9% 7% 9% 7% round 32px)" : "inset(6% 5% 6% 5% round 24px)";
      gsap
        .timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } })
        .to($(".cx-hero__content", hero), { yPercent: -30, opacity: 0, duration: 0.35, ease: "power2.in" }, 0)
        .fromTo($(".cx-hero__media", hero), { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: inset, duration: 1, ease: "none" }, 0)
        .to($(".cx-hero__img", hero), { scale: 1.18, yPercent: 8, duration: 1, ease: "none" }, 0)
        .to($(".cx-hero__shade", hero), { opacity: 0.25, duration: 0.6, ease: "none" }, 0);
    }

    // page banner on scroll: the photo sinks slower than the page, the title lifts away
    function bannerScroll() {
      const b = $("[data-er-banner]");
      if (!b) return;
      const st = { trigger: b, start: "top top", end: "bottom top", scrub: true };
      gsap.to($(".er-banner__img", b), { yPercent: 14, ease: "none", scrollTrigger: st });
      gsap.to($(".er-banner__content", b), { yPercent: -24, opacity: 0, ease: "power1.in", scrollTrigger: st });
    }

    // services: each card holds near the top while the next slides over it, the one beneath sinks back
    function stackScene(wide: boolean): (() => void) | undefined {
      const cards = $$(".er-stack__card");
      if (!cards.length) return;
      cards.forEach((c) => {
        gsap.fromTo($(".er-stack__media img", c), { scale: 1.25 }, { scale: 1, ease: "none", scrollTrigger: { trigger: c, start: "top bottom", end: "top 30%", scrub: true } });
        gsap.from($$(".er-stack__body > *", c), { y: 50, opacity: 0, duration: 1.2, ease: EXPO, stagger: 0.1, scrollTrigger: { trigger: c, start: "top 70%" } });
      });
      // phones stack the cards too (each one holds under the header while the next slides over it)
      cards.slice(0, -1).forEach((c, i) => {
        const st = { trigger: cards[i + 1], start: "top bottom", end: wide ? "top 104px" : "top 76px", scrub: true };
        gsap.to($(".er-stack__inner", c), { scale: 0.9, ease: "none", scrollTrigger: st });
        gsap.to($(".er-stack__shade", c), { opacity: 0.55, ease: "none", scrollTrigger: st });
      });
      // one scroll, one card: each wheel notch or swipe slides the next card all the way up and settles it
      const stack = cards[0].parentElement!;
      const top = wide ? 104 : 76;
      const stops = () => {
        const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
        let y = stack.getBoundingClientRect().top + window.scrollY - top;
        return cards.map((c) => {
          const at = y;
          y += c.offsetHeight + gap;
          return at;
        });
      };
      return withLenis((lenis) => stepScroll(lenis, stops));
    }

    // steps: a gold line runs through them and each lights as the line reaches it
    function stepsScene(wide: boolean) {
      $$("[data-er-steps]").forEach((list) => {
        const steps = $$(".er-step", list);
        // on phones the line runs down the side of the steps
        const line = $(".er-steps__line i", list)!;
        const tl = gsap.timeline({ scrollTrigger: { trigger: list, start: wide ? "top 80%" : "top 75%", end: wide ? "bottom 55%" : "bottom 65%", scrub: 0.6 } });
        tl.fromTo(line, { "--p": 0 }, { "--p": 1, duration: steps.length, ease: "none" }, 0);
        steps.forEach((st, k) => {
          tl.fromTo(st, { opacity: 0.18, y: 30 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, k);
          tl.fromTo($(".er-step__num", st), { yPercent: 40 }, { yPercent: 0, duration: 0.6, ease: "power2.out" }, k);
        });
      });
    }

    // photographs open from below and drift inside their frame
    function clipScene() {
      $$("[data-er-clip]").forEach((m) => {
        gsap.fromTo(m, { clipPath: "inset(100% 0% 0% 0% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 28px)", duration: 1.6, ease: "expo.inOut", scrollTrigger: { trigger: m, start: "top 92%" } });
        const pic = $("img", m);
        if (pic) gsap.fromTo(pic, { yPercent: -6, scale: 1.2 }, { yPercent: 6, scale: 1.04, ease: "none", scrollTrigger: { trigger: m, start: "top bottom", end: "bottom top", scrub: true } });
      });
    }

    // numbered points draw their rules, then their words rise
    function pointsScene() {
      $$("[data-er-points] li").forEach((li, i) => {
        const st = { trigger: li, start: "top 90%" };
        gsap.fromTo(li, { "--line-x": 0 }, { "--line-x": 1, duration: 1.4, ease: "expo.inOut", delay: i * 0.06, scrollTrigger: st });
        gsap.from(li.children, { y: 30, opacity: 0, duration: 1.1, ease: EXPO, stagger: 0.08, delay: 0.15 + i * 0.06, scrollTrigger: st });
      });
    }

    // the app on a phone: it tilts up as it arrives, then the work order moves through its stages
    function phoneScene() {
      const phone = $(".er-phone");
      if (!phone) return;
      gsap.fromTo(phone, { y: 120, rotate: -8 }, { y: -40, rotate: 3, ease: "none", scrollTrigger: { trigger: phone, start: "top bottom", end: "bottom top", scrub: true } });
      const items = $$(".er-track li", phone);
      const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { duration: 0.01 } });
      tl.call(() => items.forEach((li) => li.classList.remove("is-on")), [], 0);
      items.forEach((li, i) => tl.call(() => li.classList.add("is-on"), [], 0.5 + i * 0.8));
      tl.to({}, { duration: 1.6 });
      ScrollTrigger.create({ trigger: phone, start: "top 90%", end: "bottom top", onToggle: (self) => (self.isActive ? tl.play() : tl.pause()) });
    }

    // charter: the yacht opens out of a window to the whole screen, then the title rises
    function charterScene(wide: boolean) {
      $$("[data-er-charter]").forEach((stage) => {
        const media = $(".er-charter__media", stage)!;
        const from = wide ? "inset(14% 10% 14% 10% round 32px)" : "inset(8% 5% 8% 5% round 24px)";
        const st = { trigger: stage, start: "top bottom", end: "top top", scrub: true };
        gsap.fromTo(media, { clipPath: from }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: st });
        gsap.fromTo($("img", media), { scale: 1.35 }, { scale: 1, ease: "none", scrollTrigger: { ...st, end: "bottom top" } });
        const title = $("[data-chars]", stage);
        if (title) {
          const split = room(SplitText.create(title, { type: "lines,chars", mask: "lines", charsClass: "cx-char" }));
          gsap.from(split.chars, { yPercent: 115, duration: 1.2, ease: EXPO, stagger: 0.025, scrollTrigger: { trigger: stage, start: "top 35%" } });
        }
      });
    }

    // closing call: a window grows to the whole screen, then the words rise
    function finalScene(wide: boolean) {
      const undos: (() => void)[] = [];
      $$("[data-er-final]").forEach((sec) => {
        const split = room(SplitText.create($(".cx-final__title", sec)!, { type: "lines,chars", mask: "lines", charsClass: "cx-char" }));
        const rest = $$("[data-final-fade]", sec);
        const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: "top top", end: wide ? "+=120%" : "+=90%", scrub: 0.6, pin: true } });
        tl
          .fromTo($(".cx-final__media", sec), { clipPath: wide ? "inset(22% 30% 22% 30% round 28px)" : "inset(20% 7% 20% 7% round 24px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 1, ease: "power2.inOut" })
          .to($(".cx-final__media img", sec), { scale: 1, duration: 1, ease: "power2.inOut" }, 0)
          .from(split.chars, { yPercent: 115, duration: 0.6, ease: "power3.out", stagger: 0.02 }, 0.65)
          .from(rest, { y: 40, opacity: 0, duration: 0.4, stagger: 0.1 }, 0.95);
        // one scroll opens the window all the way and settles it
        const st = tl.scrollTrigger!;
        undos.push(withLenis((lenis) => stepScroll(lenis, () => [st.start, st.end], { duration: 1.3, enterPastFirst: true })));
      });
      return () => undos.forEach((f) => f());
    }

    // footer: the name rises letter by letter as it arrives
    function footerScene() {
      const word = $(".cx-footer__word");
      if (!word) return;
      gsap.from($$("span", word), { yPercent: 105, duration: 1.4, ease: EXPO, stagger: 0.035, scrollTrigger: { trigger: word, start: "top 95%" } });
      gsap.from($$(".cx-footer__top > *"), { y: 50, opacity: 0, duration: 1.2, ease: EXPO, stagger: 0.08, scrollTrigger: { trigger: ".cx-footer", start: "top 85%" } });
    }

    return () => {
      alive = false;
      off.forEach((f) => f());
      mm.revert();
      ctx.revert();
    };
  }, []);

  return null;
}
