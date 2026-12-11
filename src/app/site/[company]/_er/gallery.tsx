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

type Pair = { id: string; before: string; after: string; title: string; caption: string | null };

/**
 * Before and after (D-093): the finished job over the one before it, split by a handle you drag, or move with
 * the arrow keys (it is a real range input). On first sight the handle eases from the middle to show the trick
 * once; with reduced motion it stays in the middle.
 */
export function BeforeAfter({ pairs }: { pairs: Pair[] }) {
  if (!pairs.length) return null;
  return (
    <div className="ba-grid" data-stagger="">
      {pairs.map((p) => (
        <Compare key={p.id} pair={p} />
      ))}
    </div>
  );
}

function Compare({ pair }: { pair: Pair }) {
  const box = useRef<HTMLElement>(null);
  const [at, setAt] = useState(50);
  const touched = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        const v = { x: 50 };
        gsap.timeline({ onUpdate: () => !touched.current && setAt(v.x) }).to(v, { x: 28, duration: 0.9, ease: "power2.inOut" }).to(v, { x: 50, duration: 1.1, ease: "power3.out" });
      },
      { threshold: 0.6 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <figure ref={box} className="ba" style={{ ["--ba" as string]: `${at}%` }}>
      <div className="ba__frame">
        {/* eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media */}
        <img src={pair.after} alt={`${pair.title}, after`} loading="lazy" className="ba__img" />
        {/* eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media */}
        <img src={pair.before} alt={`${pair.title}, before`} loading="lazy" className="ba__img ba__before" />
        <span className="ba__tag ba__tag--before" aria-hidden="true">Before</span>
        <span className="ba__tag ba__tag--after" aria-hidden="true">After</span>
        <span className="ba__handle" aria-hidden="true">
          <i />
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(at)}
          onChange={(e) => {
            touched.current = true;
            setAt(Number(e.currentTarget.value));
          }}
          aria-label={`${pair.title}: slide to compare before and after`}
          className="ba__range"
        />
      </div>
      <figcaption className="ba__title">{pair.title}</figcaption>
    </figure>
  );
}
