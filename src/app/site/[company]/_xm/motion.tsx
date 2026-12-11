"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { runGates, setLenis } from "./scroll-bus";

gsap.registerPlugin(ScrollTrigger, SplitText);

// The Xpert Marine site's motion: one client component in the shell runs every scene on whatever the page
// holds (the home page's scenes find their sections; other pages get the header, cursor, transitions and
// reveals). Under reduced motion nothing moves and everything stands. All of it is undone on unmount.

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const EXPO = "expo.out";

export function XmMotion() {
  useEffect(() => {
    const html = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || !!$('[data-motion="off"]');
    const fine = matchMedia("(pointer: fine)").matches;
    const off: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: Window | Document | Element, type: K | string, fn: EventListener, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, opts);
      off.push(() => t.removeEventListener(type, fn, opts));
    };

    const header = $(".cx-header");
    const menu = $(".cx-menu");
    const burger = $<HTMLButtonElement>(".cx-burger");
    const isHome = !!$(".cx-home");

    // ---------- menu (works with or without motion) ----------
    let lenis: Lenis | null = null;
    const setMenu = (open: boolean) => {
      menu?.classList.toggle("is-open", open);
      burger?.setAttribute("aria-expanded", String(open));
      burger?.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
      if (open) lenis?.stop();
      else lenis?.start();
    };
    if (burger) on(burger, "click", () => setMenu(!menu?.classList.contains("is-open")));
    $$("a", menu ?? document.createElement("div")).forEach((a) => on(a, "click", () => setMenu(false)));
    on(document, "keydown", ((e: KeyboardEvent) => e.key === "Escape" && setMenu(false)) as EventListener);

    // ---------- header: solid after the hero's top, hides going down, returns going up ----------
    const bar = $(".cx-scrollbar");
    let last = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      header?.classList.toggle("is-solid", !isHome || y > 40);
      header?.classList.toggle("is-hidden", y > last && y > 320 && !menu?.classList.contains("is-open"));
      last = y;
      if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    };
    onScroll();
    on(window, "scroll", onScroll, { passive: true });

    const top = $(".cx-top");
    if (top) on(top, "click", () => (lenis ? lenis.scrollTo(0, { duration: 1.6 }) : scrollTo({ top: 0, behavior: "smooth" })));

    if (reduce) {
      html.classList.add("cx-safe");
      html.classList.remove("cx-loading", "cx-entering");
      return () => off.forEach((f) => f());
    }

    // ---------- smooth scroll ----------
    // syncTouch: a finger swipe glides and settles the same way the mouse wheel does, so phones get
    // the smooth scroll too (not only the browser's own touch scroll)
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.075, touchInertiaExponent: 1.7, virtualScroll: runGates });
    setLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis!.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // photos load as the page scrolls and can make it taller; the scroll scenes measured their places
    // before that, so they re-measure whenever the page height changes (or they pin out of place)
    let lastH = document.body.offsetHeight;
    let reflow = 0;
    const ro = new ResizeObserver(() => {
      const h = document.body.offsetHeight;
      if (h === lastH) return;
      lastH = h;
      window.clearTimeout(reflow);
      reflow = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    ro.observe(document.body);
    off.push(() => {
      ro.disconnect();
      window.clearTimeout(reflow);
      gsap.ticker.remove(tick);
      setLenis(null);
      lenis?.destroy();
    });
    // in-page links glide (delegated, so links React renders later work too)
    on(document, "click", ((e: MouseEvent) => {
      const a = (e.target as Element)?.closest?.('a[href^="#"]');
      const id = a?.getAttribute("href");
      const target = id && id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
      if (!target) return;
      e.preventDefault();
      lenis!.scrollTo(target, { duration: 1.6, offset: 0 });
    }) as EventListener);

    // ---------- cursor ----------
    const cursor = $(".cx-cursor");
    if (fine && cursor) {
      html.classList.add("cx-fine");
      off.push(() => html.classList.remove("cx-fine"));
      const dot = $(".cx-cursor__dot", cursor)!;
      const ring = $(".cx-cursor__ring", cursor)!;
      const label = $(".cx-cursor__label", cursor)!;
      const dx = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power3" });
      const dy = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power3" });
      const rx = gsap.quickTo(ring, "x", { duration: 0.55, ease: "power3" });
      const ry = gsap.quickTo(ring, "y", { duration: 0.55, ease: "power3" });
      gsap.set(cursor, { opacity: 0 });
      on(window, "pointermove", ((e: PointerEvent) => {
        gsap.to(cursor, { opacity: 1, duration: 0.3, overwrite: "auto" });
        dx(e.clientX);
        dy(e.clientY);
        rx(e.clientX);
        ry(e.clientY);
        const t = e.target as Element | null;
        const lab = t?.closest?.("[data-cursor]");
        cursor.classList.toggle("is-label", !!lab);
        if (lab) label.textContent = lab.getAttribute("data-cursor");
        cursor.classList.toggle("is-link", !lab && !!t?.closest?.("a, button, summary"));
      }) as EventListener);
      on(document, "pointerleave", () => gsap.to(cursor, { opacity: 0, duration: 0.3 }));
      on(document, "mousedown", () => gsap.to(ring, { scale: 0.8, duration: 0.2 }));
      on(document, "mouseup", () => gsap.to(ring, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.4)" }));

      // magnetic buttons (delegated: the element under the pointer leans toward it, springs back on leave)
      let mag: HTMLElement | null = null;
      on(document, "pointermove", ((e: PointerEvent) => {
        const el = (e.target as Element)?.closest?.<HTMLElement>("[data-magnetic]") ?? null;
        if (mag && mag !== el) gsap.to(mag, { x: 0, y: 0, duration: 1, ease: "elastic.out(1, 0.35)", overwrite: true });
        mag = el;
        if (!el) return;
        const strength = Number(el.dataset.magnetic) || 0.35;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2 - (Number(gsap.getProperty(el, "x")) || 0);
        const cy = r.top + r.height / 2 - (Number(gsap.getProperty(el, "y")) || 0);
        gsap.to(el, { x: (e.clientX - cx) * strength, y: (e.clientY - cy) * strength, duration: 0.6, ease: "power3", overwrite: true });
      }) as EventListener);
    }

    // ---------- page transitions (links are full page loads; a curtain covers the jump) ----------
    const curtain = $(".cx-curtain");
    const panels = curtain ? $$(".cx-curtain__panel", curtain) : [];
    on(document, "click", ((e: MouseEvent) => {
      const a = (e.target as Element)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !curtain || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target || a.hasAttribute("download") || !a.href.startsWith(location.origin)) return;
      const url = new URL(a.href);
      if (url.pathname === location.pathname && url.hash) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      curtain.classList.add("is-on");
      gsap.set(panels, { yPercent: 100 });
      gsap.set($(".cx-curtain__logo", curtain), { opacity: 0 });
      gsap
        .timeline({
          onComplete: () => {
            try {
              sessionStorage.setItem("cx-nav", "1");
            } catch {}
            location.href = a.href;
          },
        })
        .to(panels, { yPercent: 0, duration: 0.75, ease: "expo.inOut", stagger: 0.08 })
        .to($(".cx-curtain__logo", curtain), { opacity: 1, duration: 0.3 }, "-=0.2");
    }) as EventListener);
    on(window, "pageshow", ((e: PageTransitionEvent) => {
      if (e.persisted) curtain?.classList.remove("is-on");
    }) as EventListener);

    // ---------- the entrance: first visit plays the loader, later pages lift the curtain ----------
    // the home page's scenes wait for this signal before the hero plays
    const startIntro = () => {
      html.classList.add("cx-ready");
      window.dispatchEvent(new Event("cx:ready"));
    };
    off.push(() => html.classList.remove("cx-ready"));
    const loader = $(".cx-loader");
    if (html.classList.contains("cx-loading") && loader) {
      const count = $(".cx-loader__count", loader)!;
      const n = { v: 0 };
      gsap
        .timeline({
          onComplete: () => {
            html.classList.remove("cx-loading");
          },
        })
        .to($$(".cx-loader__name span", loader), { yPercent: 0, duration: 1, ease: EXPO, stagger: 0.04 })
        .to(n, { v: 100, duration: 1.5, ease: "power2.inOut", onUpdate: () => (count.textContent = String(Math.round(n.v)).padStart(3, "0")) }, 0)
        .to($(".cx-loader__bar", loader), { scaleX: 1, duration: 1.5, ease: "power2.inOut" }, 0)
        .to($(".cx-loader__inner", loader), { yPercent: -12, opacity: 0, duration: 0.7, ease: "power3.in" }, 1.6)
        .to($(".cx-loader__panel", loader), { yPercent: -100, duration: 1.1, ease: "expo.inOut" }, 1.75)
        .add(startIntro, 2.1);
    } else if (html.classList.contains("cx-entering") && curtain) {
      gsap.set(panels, { yPercent: 0 });
      gsap
        .timeline({ onComplete: () => html.classList.remove("cx-entering") })
        .to($(".cx-curtain__logo", curtain), { opacity: 0, duration: 0.25 })
        .to(panels.slice().reverse(), { yPercent: -100, duration: 0.9, ease: "expo.inOut", stagger: 0.08 }, 0.1)
        .add(startIntro, 0.45);
    } else {
      startIntro();
    }

    // inner pages: blocks rise as they arrive (styles only, so nothing React owns is rebuilt)
    // React marks a node it has hydrated with a "__reactFiber" key: wait for the page's own nodes before
    // touching their styles, or React finds attributes it did not render.
    const hydrated = (el: Element | null) => !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber"));
    if (!isHome) {
      let tries = 0;
      const start = () => {
        if (!alive) return;
        if (!hydrated(document.querySelector(".cx-main > *")) && tries++ < 120) return void requestAnimationFrame(start);
        innerReveals();
      };
      requestAnimationFrame(start);
    }
    let alive = true;
    off.push(() => {
      alive = false;
    });
    function innerReveals() {
      const ctx2 = gsap.context(() => {
        $$(".cx-main h1, .cx-main h2, .cx-main section > div > *").forEach((el) => {
          if (el.getBoundingClientRect().top < innerHeight * 0.9) return;
          gsap.from(el, { y: 48, opacity: 0, duration: 1.2, ease: EXPO, scrollTrigger: { trigger: el, start: "top 92%" } });
        });
        const word = $(".cx-footer__word");
        if (word) gsap.from($$("span", word), { yPercent: 105, duration: 1.4, ease: EXPO, stagger: 0.035, scrollTrigger: { trigger: word, start: "top 95%" } });
      });
      off.push(() => ctx2.revert());
      on(window, "load", (() => ScrollTrigger.refresh()) as EventListener);
    }

    return () => off.forEach((f) => f());
  }, []);

  return null;
}
