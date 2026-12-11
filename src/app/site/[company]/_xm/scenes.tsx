"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { stepScroll, withLenis } from "./scroll-bus";

gsap.registerPlugin(ScrollTrigger, SplitText);
// The phone address bar showing or hiding must not re-measure pinned scenes mid-scroll.
ScrollTrigger.config({ ignoreMobileResize: true });

// The home page scenes. This component sits inside the home page, so it runs only after React has hydrated
// that page: GSAP may then wrap, split and pin its sections without React rebuilding them underneath.
// The shell (./motion.tsx) owns smooth scroll, the cursor and the entrance; it fires "cx:ready" when the
// loader or curtain has cleared, and the hero plays then.

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const EXPO = "expo.out";

export function HomeScenes() {
  useEffect(() => {
    const html = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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

    document.fonts.ready.then(() => {
      if (!alive) return;
      ctx.add(() => {
        heroScene(intro);
        statementScene();
        aboutScene();
        footerScene();
        $$("[data-split]").forEach((h) => {
          const s = SplitText.create(h, { type: "lines", mask: "lines" });
          gsap.from(s.lines, { yPercent: 110, duration: 1.3, ease: EXPO, stagger: 0.09, scrollTrigger: { trigger: h, start: "top 88%" } });
        });
        $$("[data-fade]").forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: EXPO, scrollTrigger: { trigger: el, start: "top 90%" } }));
      });
      mm.add("(min-width: 1024px)", () => {
        heroScroll(true);
        const undos = [servicesScene(true), processScene()];
        coastScene(1);
        undos.push(finalScene(true));
        return () => undos.forEach((f) => f?.());
      });
      // phones get the same scenes, sized for a phone screen
      mm.add("(max-width: 1023px)", () => {
        heroScroll(false);
        const undos = [servicesScene(false), processScene()];
        coastScene(0.4);
        undos.push(finalScene(false));
        return () => undos.forEach((f) => f?.());
      });
      marqueeScene(ctx);
      ScrollTrigger.refresh();
      const play = () => intro.play();
      if (html.classList.contains("cx-ready")) play();
      else on(window, "cx:ready", play);
    });
    on(window, "load", () => ScrollTrigger.refresh());

    // hero: the photograph settles, the headline rises letter by letter; scrolling frames it like a film still
    function heroScene(tl: gsap.core.Timeline) {
      const hero = $(".cx-hero");
      if (!hero) return;
      const img = $(".cx-hero__img", hero)!;
      const title = $(".cx-hero__title", hero)!;
      const split = SplitText.create(title, { type: "lines,chars", mask: "lines", linesClass: "cx-line", charsClass: "cx-char" });
      gsap.set($$("[data-hero-in]", hero), { visibility: "visible" });
      tl.from(img, { scale: 1.35, duration: 2.4, ease: EXPO }, 0)
        .from(split.chars, { yPercent: 115, rotate: 6, duration: 1.3, ease: EXPO, stagger: 0.022 }, 0.1)
        .from($$("[data-hero-fade]", hero), { y: 30, opacity: 0, duration: 1.1, ease: EXPO, stagger: 0.08 }, 0.55)
        .from($(".cx-badge", hero), { scale: 0, rotate: -90, duration: 1.4, ease: EXPO }, 0.8);
      // the pointer leans the photograph
      if (fine) {
        const px = gsap.quickTo(img, "xPercent", { duration: 1.2, ease: "power3" });
        const py = gsap.quickTo(img, "yPercent", { duration: 1.2, ease: "power3" });
        on(hero, "pointermove", ((e: PointerEvent) => {
          px((e.clientX / innerWidth - 0.5) * -2.4);
          py((e.clientY / innerHeight - 0.5) * -2.4);
        }) as EventListener);
      }
    }

    // hero on scroll: no hold. From the first scroll the words clear out and the photo frames down into a
    // rounded still as the hero moves up, the same on phones and wide screens.
    function heroScroll(wide: boolean) {
      const hero = $(".cx-hero");
      if (!hero) return;
      const media = $(".cx-hero__media", hero)!;
      const img = $(".cx-hero__img", hero)!;
      const inset = wide ? "inset(9% 7% 9% 7% round 32px)" : "inset(6% 5% 6% 5% round 24px)";
      gsap
        .timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } })
        .to($(".cx-hero__content", hero), { yPercent: -30, opacity: 0, duration: 0.35, ease: "power2.in" }, 0)
        .to($(".cx-hero__meta", hero), { opacity: 0, duration: 0.2 }, 0)
        .fromTo(media, { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: inset, duration: 1, ease: "none" }, 0)
        .to(img, { scale: 1.18, yPercent: 8, duration: 1, ease: "none" }, 0)
        .to($(".cx-hero__shade", hero), { opacity: 0.25, duration: 0.6, ease: "none" }, 0);
    }

    // statement: each word lights up as it passes, the small photographs open inside the sentence
    function statementScene() {
      const text = $(".cx-statement__text");
      if (!text) return;
      const split = SplitText.create(text, { type: "words", wordsClass: "cx-w" });
      gsap.to(split.words, { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: text, start: "top 80%", end: "bottom 45%", scrub: true } });
      $$(".cx-pill", text).forEach((p) => {
        gsap.from(p, { width: 0, marginLeft: 0, marginRight: 0, ease: "power2.out", scrollTrigger: { trigger: p, start: "top 85%", end: "top 55%", scrub: true } });
        gsap.from($("img", p), { scale: 1.6, ease: "none", scrollTrigger: { trigger: p, start: "top 85%", end: "top 40%", scrub: true } });
      });
    }

    // services: the strip slides sideways while the section holds the screen; each photo drifts in its frame
    function servicesScene(wide: boolean): (() => void) | undefined {
      const sec = $(".cx-services");
      if (!sec) return;
      const track = $(".cx-track", sec)!;
      const cards = $$(".cx-card", track);
      const distance = () => track.scrollWidth - innerWidth;
      const count = $(".cx-services__count", sec);
      const total = cards.length;
      const slide = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: sec,
          // on a phone the section is about a screen tall: hold it once its bottom (the cards) is in view
          start: wide ? "top top" : "bottom bottom",
          end: () => `+=${distance()}`,
          scrub: 0.8,
          pin: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!count) return;
            // the card number is the last card whose left edge has reached the strip's start
            const x = self.progress * distance();
            const x0 = cards[0].offsetLeft;
            const next = cards.findIndex((c) => c.offsetLeft - x0 > x + 8);
            const now = self.progress > 0.995 || next < 0 ? total : next;
            count.textContent = `${String(now).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
          },
        },
      });
      gsap.to($(".cx-progress i", sec), { scaleX: 1, ease: "none", scrollTrigger: { trigger: sec, start: wide ? "top top" : "bottom bottom", end: () => `+=${distance()}`, scrub: true } });
      cards.forEach((c) => {
        const img = $(".cx-card__img", c);
        if (img) gsap.fromTo(img, { objectPosition: "15% 50%" }, { objectPosition: "85% 50%", ease: "none", scrollTrigger: { trigger: c, containerAnimation: slide, start: "left right", end: "right left", scrub: true } });
        gsap.from(c, { rotate: 3, y: 40, ease: "none", scrollTrigger: { trigger: c, containerAnimation: slide, start: "left 110%", end: "left 60%", scrub: true } });
      });
      gsap.from(cards.slice(0, 2), { y: 120, opacity: 0, duration: 1.4, ease: EXPO, stagger: 0.12, scrollTrigger: { trigger: sec, start: "top 70%" } });
      // one scroll, one card: each wheel notch or swipe glides the strip to the next card and settles it
      const st = slide.scrollTrigger!;
      const stops = () => {
        const d = distance();
        const x0 = cards[0].offsetLeft;
        const at = cards.map((c) => st.start + Math.min(1, Math.max(0, (c.offsetLeft - x0) / d)) * (st.end - st.start));
        return at.filter((v, i) => i === 0 || v - at[i - 1] > 4);
      };
      return withLenis((lenis) => stepScroll(lenis, stops));
    }

    // process: held on screen; each step wipes its photograph over the last, the counter rolls, the bars fill
    function processScene(): (() => void) | undefined {
      const sec = $(".cx-process");
      if (!sec) return;
      const imgs = $$(".cx-process__media img", sec);
      const steps = $$(".cx-step", sec);
      const bars = $$(".cx-process__bar b", sec);
      const digits = $(".cx-process__digits > span", sec);
      const n = steps.length;
      const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: "top top", end: `+=${n * 70}%`, scrub: 0.6, pin: true } });
      const shown: number[] = []; // timeline time at which each step is fully on screen
      for (let k = 0; k < n; k++) {
        shown.push(tl.duration());
        tl.to(bars[k], { scaleX: 1, duration: 1, ease: "none" });
        if (k < n - 1) {
          const at = tl.duration();
          tl.fromTo(imgs[k + 1], { clipPath: "inset(100% 0% 0% 0%)", scale: 1.25 }, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 0.8, ease: "power2.inOut" }, at)
            .to(imgs[k], { scale: 1.12, duration: 0.8, ease: "power2.inOut" }, at)
            .to(steps[k], { opacity: 0, y: -40, duration: 0.4 }, at)
            .fromTo(steps[k + 1], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.4 }, at + 0.15)
            .to(digits, { y: `${-(k + 1)}em`, duration: 0.6, ease: "power3.inOut" }, at + 0.1);
        }
      }
      // one scroll, one step: each scroll plays the next step through and settles on it
      const st = tl.scrollTrigger!;
      const total = tl.duration();
      const stops = () => [...shown, total].map((t) => st.start + (t / total) * (st.end - st.start));
      return withLenis((lenis) => stepScroll(lenis, stops, { duration: 1.2 }));
    }

    // marquee: two lines run in opposite directions and speed up and lean with the scroll
    function marqueeScene(context: gsap.Context) {
      const rows = $$(".cx-marquee__row");
      if (!rows.length) return;
      context.add(() => {
        const tweens = rows.map((r, i) => gsap.fromTo(r, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: 28, ease: "none", repeat: -1 }));
        let dir = 1;
        ScrollTrigger.create({
          trigger: ".cx-marquee",
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => {
            const v = self.getVelocity();
            dir = v < 0 ? -1 : 1;
            const speed = 1 + Math.min(Math.abs(v) / 250, 6);
            tweens.forEach((t) => gsap.to(t, { timeScale: speed * dir, duration: 0.2, overwrite: true }));
            gsap.to(rows, { skewX: gsap.utils.clamp(-10, 10, v / -180), duration: 0.3, overwrite: true });
            gsap.to(tweens, { timeScale: dir, duration: 1.2, delay: 0.25, ease: "power2.out", overwrite: false });
            gsap.to(rows, { skewX: 0, duration: 0.8, delay: 0.25, ease: "power3.out", overwrite: false });
          },
        });
      });
    }

    // about: the photograph opens from below and drifts, the points draw their rules
    function aboutScene() {
      const sec = $(".cx-about");
      if (!sec) return;
      const media = $(".cx-about__media", sec)!;
      gsap.fromTo(media, { clipPath: "inset(100% 0% 0% 0% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 28px)", duration: 1.6, ease: "expo.inOut", scrollTrigger: { trigger: media, start: "top 95%" } });
      gsap.fromTo($("img", media), { yPercent: -8, scale: 1.25 }, { yPercent: 8, scale: 1, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
      $$(".cx-hl li", sec).forEach((li, i) => {
        const st = { trigger: li, start: "top 88%" };
        gsap.fromTo(li, { "--line-x": 0 }, { "--line-x": 1, duration: 1.4, ease: "expo.inOut", delay: i * 0.05, scrollTrigger: st });
        gsap.from(li.children, { y: 40, opacity: 0, duration: 1.1, ease: EXPO, stagger: 0.08, delay: 0.15, scrollTrigger: st });
      });
    }

    // coast: five photographs at five speeds around one line
    function coastScene(k: number) {
      const sec = $(".cx-coast");
      if (!sec) return;
      $$(".cx-coast__img", sec).forEach((el) => {
        const s = Number(el.dataset.speed) || 1;
        gsap.fromTo(el, { y: 140 * s * k }, { y: -140 * s * k, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
        gsap.fromTo($("img", el), { scale: 1.3 }, { scale: 1, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
      });
      gsap.fromTo($(".cx-coast__title h2", sec), { scale: 0.82 }, { scale: 1.08, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
    }

    // closing: a window grows to the whole screen, then the call to action rises
    function finalScene(wide: boolean): (() => void) | undefined {
      const sec = $(".cx-final");
      if (!sec) return;
      const title = $(".cx-final__title", sec)!;
      const split = SplitText.create(title, { type: "lines,chars", mask: "lines", charsClass: "cx-char" });
      const rest = $$("[data-final-fade]", sec);
      const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: "top top", end: wide ? "+=120%" : "+=90%", scrub: 0.6, pin: true } });
      tl
        .fromTo($(".cx-final__media", sec), { clipPath: wide ? "inset(22% 30% 22% 30% round 28px)" : "inset(20% 7% 20% 7% round 24px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 1, ease: "power2.inOut" })
        .to($(".cx-final__media img", sec), { scale: 1, duration: 1, ease: "power2.inOut" }, 0)
        .from(split.chars, { yPercent: 115, duration: 0.6, ease: "power3.out", stagger: 0.02 }, 0.65)
        .from(rest, { y: 40, opacity: 0, duration: 0.4, stagger: 0.1 }, 0.95);
      // one scroll opens the window all the way and settles it
      const st = tl.scrollTrigger!;
      return withLenis((lenis) => stepScroll(lenis, () => [st.start, st.end], { duration: 1.3, enterPastFirst: true }));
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
