"use client";

// Website motion kit (phase 14, D-079). GSAP with ScrollTrigger and SplitText (free for commercial use
// since 2025-04-30), wrapped so every effect:
//  - plays only when the visitor has not asked for reduced motion (WCAG 2.3.3, technique SCR40) and the
//    site is not switched to data-motion="off"; otherwise the content simply shows, nothing stays hidden;
//  - moves only inside its own section (no fade-in on every block, no scroll-jacking);
//  - cleans up after itself on navigation (useGSAP).

import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const OK = "(prefers-reduced-motion: no-preference)";
const WIDE = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

function motionOff(el: Element | null) {
  return !el || !!el.closest('[data-motion="off"]');
}

/** A headline that builds line by line from under a mask, once, when the page opens. */
export function SplitReveal({
  as: Tag = "h1",
  children,
  className,
  delay = 0.15,
}: {
  as?: "h1" | "h2" | "p";
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useGSAP(
    () => {
      if (motionOff(ref.current)) return;
      const mm = gsap.matchMedia();
      mm.add(OK, () => {
        const split = SplitText.create(ref.current!, {
          type: "lines",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.09, delay }),
        });
        return () => split.revert();
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

/**
 * A photograph that develops: it opens from a smaller frame and settles from a slight zoom.
 * on="load" plays once when the page opens (a hero); on="scroll" follows the scroll while its own
 * frame crosses the screen.
 */
export function PhotoDevelop({
  src,
  alt,
  className,
  imgClassName,
  on = "scroll",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  on?: "load" | "scroll";
  priority?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (motionOff(ref.current)) return;
      const img = ref.current!.querySelector("img");
      const mm = gsap.matchMedia();
      mm.add(OK, () => {
        if (on === "load") {
          gsap.fromTo(ref.current, { clipPath: "inset(8% 8% 8% 8% round 24px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 1.6, ease: "expo.out" });
          gsap.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 2.2, ease: "expo.out" });
        } else {
          const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: "top 90%", end: "center 55%", scrub: 0.6 } });
          tl.fromTo(ref.current, { clipPath: "inset(14% 10% 14% 10% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none" }, 0);
          tl.fromTo(img, { scale: 1.25 }, { scale: 1, ease: "none" }, 0);
        }
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={`overflow-hidden ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- site photos come from /site-media or the site folder */}
      <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`size-full object-cover will-change-transform ${imgClassName ?? ""}`} />
    </div>
  );
}

export type Chapter = { title: string; text: string; src: string; alt: string };

/**
 * Story told in chapters. On a wide screen the section stays in place while the chapters turn: the
 * photograph wipes to the next one and the text changes, with a progress rail. On a phone, under
 * reduced motion or without JavaScript, the chapters are a plain list of photograph + text.
 */
export function PinnedChapters({ chapters, eyebrow }: { chapters: Chapter[]; eyebrow?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  useGSAP(
    () => {
      if (motionOff(ref.current)) return;
      const mm = gsap.matchMedia();
      mm.add(WIDE, () => {
        setPinned(true);
        return () => setPinned(false);
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  useGSAP(
    () => {
      if (!pinned) return;
      const root = ref.current!;
      const photos = gsap.utils.toArray<HTMLElement>("[data-ch-photo]", root);
      const texts = gsap.utils.toArray<HTMLElement>("[data-ch-text]", root);
      const bar = root.querySelector("[data-ch-bar]");
      gsap.set(photos.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
      gsap.set(texts.slice(1), { autoAlpha: 0, y: 40 });
      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: { trigger: root, start: "top top", end: `+=${(chapters.length - 1) * 100}%`, pin: true, scrub: 0.8, snap: chapters.length > 1 ? 1 / (chapters.length - 1) : undefined },
      });
      for (let i = 1; i < chapters.length; i++) {
        tl.to(texts[i - 1], { autoAlpha: 0, y: -40, duration: 0.4 }, i - 1)
          .to(photos[i], { clipPath: "inset(0% 0% 0% 0%)", duration: 1 }, i - 1)
          .fromTo(photos[i].querySelector("img"), { scale: 1.2 }, { scale: 1, duration: 1 }, i - 1)
          .to(texts[i], { autoAlpha: 1, y: 0, duration: 0.4 }, i - 0.45);
      }
      if (bar) tl.fromTo(bar, { scaleY: 1 / chapters.length }, { scaleY: 1, ease: "none", duration: chapters.length - 1 }, 0);
    },
    { scope: ref, dependencies: [pinned, chapters.length] },
  );

  return (
    <div ref={ref}>
      {pinned ? (
        <div className="grid h-screen grid-cols-2">
          <div className="relative flex items-center px-[max(2rem,calc((100vw-72rem)/2))]">
            <div className="absolute left-[max(2rem,calc((100vw-72rem)/2))] top-1/2 h-40 w-px -translate-y-1/2 bg-current/15">
              <div data-ch-bar className="h-full w-full origin-top bg-current" />
            </div>
            <div className="relative ml-10 h-72 w-full max-w-md">
              {chapters.map((c, i) => (
                <div key={c.title} data-ch-text className="absolute inset-0 flex flex-col justify-center">
                  {eyebrow && <p className="text-sm font-medium uppercase tracking-[0.2em] opacity-60">{`${eyebrow} · ${String(i + 1).padStart(2, "0")}`}</p>}
                  <h3 className="mt-3 text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">{c.title}</h3>
                  <p className="mt-5 text-lg leading-relaxed opacity-75">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative overflow-hidden">
            {chapters.map((c, i) => (
              <div key={c.src + i} data-ch-photo className="absolute inset-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.src} alt={c.alt} className="size-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ol className="mx-auto grid max-w-6xl gap-16 px-4 py-20 sm:px-6">
          {chapters.map((c, i) => (
            <li key={c.title} className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} alt={c.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
              <div>
                {eyebrow && <p className="text-sm font-medium uppercase tracking-[0.2em] opacity-60">{`${eyebrow} · ${String(i + 1).padStart(2, "0")}`}</p>}
                <h3 className="mt-3 text-3xl font-semibold leading-tight tracking-tight">{c.title}</h3>
                <p className="mt-4 text-lg leading-relaxed opacity-75">{c.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * A row of cards that travels sideways while the section stays in place (wide screens with motion).
 * Elsewhere it is a row you swipe, snapping card by card.
 */
export function HorizontalStrip({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (motionOff(ref.current)) return;
      const mm = gsap.matchMedia();
      mm.add(WIDE, () => {
        const t = track.current!;
        t.style.overflowX = "visible";
        const distance = () => Math.max(0, t.scrollWidth - window.innerWidth);
        gsap.to(t, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: { trigger: ref.current, start: "center center", end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
        });
        return () => {
          t.style.overflowX = "";
        };
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className="overflow-hidden">
      <div ref={track} role="list" aria-label={label} className="flex snap-x snap-mandatory gap-6 overflow-x-auto px-[max(1rem,calc((100vw-72rem)/2))] pb-4 [scrollbar-width:none]">
        {children}
      </div>
    </div>
  );
}

/** A button or link that leans a few pixels toward the pointer (mouse only). */
export function Magnetic({ children, strength = 0.25 }: { children: React.ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      if (motionOff(ref.current)) return;
      const mm = gsap.matchMedia();
      mm.add(`${OK} and (pointer: fine)`, () => {
        const el = ref.current!;
        const x = gsap.quickTo(el, "x", { duration: 0.4, ease: "power3.out" });
        const y = gsap.quickTo(el, "y", { duration: 0.4, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          x(Math.max(-8, Math.min(8, (e.clientX - r.left - r.width / 2) * strength)));
          y(Math.max(-8, Math.min(8, (e.clientY - r.top - r.height / 2) * strength)));
        };
        const leave = () => (x(0), y(0));
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        return () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
        };
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <span ref={ref} className="inline-block">
      {children}
    </span>
  );
}
