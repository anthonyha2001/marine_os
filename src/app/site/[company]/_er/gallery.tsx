"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stepScroll, withLenis } from "../_xm/scroll-bus";

gsap.registerPlugin(ScrollTrigger);

type Item = { src: string; title: string; caption: string | null };

/**
 * The gallery as a full-screen stage: the screen holds while each scroll (a wheel notch, a trackpad flick,
 * a swipe) brings the next photograph up over the last one and settles it; after the last photo the page
 * carries on. Without smooth scroll (reduced motion, no script) it is a plain column of photographs.
 */
export function SnapGallery({ items }: { items: Item[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(0);
  const n = items.length;

  useEffect(() => {
    if (n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // the stage needs the smooth scroll to steer; it exists once the site shell has mounted
    const stop = withLenis(() => {
      setLive(true);
    });
    return () => {
      stop();
      setLive(false);
    };
  }, [n]);

  useEffect(() => {
    const el = root.current;
    if (!live || !el) return;
    const slides = Array.from(el.querySelectorAll<HTMLElement>(".gx__slide"));
    const imgs = slides.map((s) => s.querySelector("img")!);
    const step = () => innerHeight;
    let undoSteps: (() => void) | undefined;
    const ctx = gsap.context(() => {
      gsap.set(slides.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
      gsap.set(imgs.slice(1), { scale: 1.25, yPercent: 6 });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${(n - 1) * step()}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => setNow(Math.round(self.progress * (n - 1))),
        },
      });
      for (let k = 1; k < n; k++) {
        tl.to(slides[k], { clipPath: "inset(0% 0% 0% 0%)", duration: 1 }, k - 1)
          .to(imgs[k], { scale: 1, yPercent: 0, duration: 1 }, k - 1)
          .to(imgs[k - 1], { scale: 0.86, yPercent: -8, filter: "brightness(0.45)", duration: 1 }, k - 1);
      }
      const st = tl.scrollTrigger!;
      undoSteps = withLenis((lenis) => stepScroll(lenis, () => Array.from({ length: n }, (_, i) => st.start + i * step()), { duration: 1.15 }));
    }, el);
    ScrollTrigger.refresh();
    return () => {
      undoSteps?.();
      ctx.revert();
    };
  }, [live, n]);

  if (!n) return null;
  const pad = (v: number) => String(v).padStart(2, "0");
  return (
    <div ref={root} className={`gx${live ? " gx--live" : ""}`}>
      <div className="gx__stage">
        {items.map((g, i) => (
          <figure key={g.src} className="gx__slide" style={{ zIndex: i + 1 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media */}
            <img src={g.src} alt={g.title} loading={i < 2 ? "eager" : "lazy"} />
          </figure>
        ))}
        {live && (
          <div className="gx__hud" aria-hidden="true">
            <span className="gx__count">
              {pad(now + 1)} <small>/ {pad(n)}</small>
            </span>
            <span className="gx__title">{items[now]?.title}</span>
            <span className="gx__bars">
              {items.map((g, i) => (
                <i key={g.src} className={i <= now ? "is-on" : undefined} />
              ))}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
