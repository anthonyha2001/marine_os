"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

/** A number that counts up when it scrolls into view. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || el.closest('[data-motion="off"]')) {
      setShown(value);
      return;
    }
    let frame = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 1800);
        setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

/** Gallery photos that open full screen, with arrows and Esc. */
export function Lightbox({ items }: { items: { src: string; title: string; caption: string | null }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % items.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items.length]);
  const current = open === null ? null : items[open];
  return (
    <>
      <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 [&>*]:mb-5">
        {items.map((g, i) => (
          <button
            key={g.src}
            type="button"
            onClick={() => setOpen(i)}
            className="er-reveal group relative block w-full overflow-hidden rounded-[var(--er-radius)] text-left"
            style={{ "--er-delay": `${(i % 3) * 90}ms` } as React.CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media */}
            <img src={g.src} alt={g.title} loading="lazy" className="w-full transition duration-500 group-hover:opacity-90" />
            <span className="absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/75 to-transparent p-4 pt-12 opacity-0 transition duration-500 group-hover:translate-y-0 group-hover:opacity-100">
              <span className="block font-[family-name:var(--er-heading)] text-lg text-white">{g.title}</span>
              {g.caption && <span className="block text-sm text-white/75">{g.caption}</span>}
            </span>
          </button>
        ))}
      </div>
      {current && (
        <div role="dialog" aria-label={current.title} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur" onClick={() => setOpen(null)}>
          <button type="button" aria-label="Close" className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" onClick={() => setOpen(null)}>
            <X className="size-6" />
          </button>
          <button type="button" aria-label="Previous" className="absolute left-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:left-6" onClick={(e) => (e.stopPropagation(), setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length)))}>
            <ChevronLeft className="size-7" />
          </button>
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.src} alt={current.title} className="max-h-[80vh] w-auto rounded-xl" />
            <figcaption className="mt-3 text-center text-white">
              <span className="font-[family-name:var(--er-heading)] text-xl">{current.title}</span>
              {current.caption && <span className="block text-sm text-white/70">{current.caption}</span>}
            </figcaption>
          </figure>
          <button type="button" aria-label="Next" className="absolute right-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:right-6" onClick={(e) => (e.stopPropagation(), setOpen((i) => (i === null ? i : (i + 1) % items.length)))}>
            <ChevronRight className="size-7" />
          </button>
        </div>
      )}
    </>
  );
}
