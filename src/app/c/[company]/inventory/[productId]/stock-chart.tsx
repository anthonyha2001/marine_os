"use client";

import { useRef, useState } from "react";

// Stock level at the end of each day as a step line (one series, so no legend), the minimum as a dashed
// reference line, and a crosshair with the day's level on hover or touch.

const W = 720;
const H = 180;
const PAD = { top: 12, right: 12, bottom: 22, left: 36 };
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function StockChart({ points, min }: { points: { day: string; level: number }[]; min: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;
  const top = Math.max(1, min, ...points.map((p) => p.level));
  const bottom = Math.min(0, ...points.map((p) => p.level));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * iw;
  const y = (v: number) => PAD.top + ((top - v) / (top - bottom || 1)) * ih;
  let d = `M${x(0)},${y(points[0].level)}`;
  for (let i = 1; i < points.length; i++) d += `H${x(i)}V${y(points[i].level)}`;
  const ticks = [bottom, Math.round((top + bottom) / 2), top].filter((v, i, a) => a.indexOf(v) === i);
  const months = points.map((p, i) => ({ p, i })).filter(({ p }) => p.day.endsWith("-01"));

  const move = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((clientX - box.left) / box.width) * W;
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(((px - PAD.left) / iw) * (points.length - 1)))));
  };
  const h = hover === null ? null : points[hover];

  return (
    // Below about 540px the chart scrolls sideways instead of shrinking its labels.
    <div className="overflow-x-auto">
    <div className="relative min-w-[34rem]">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-none select-none"
        role="img"
        aria-label={`Stock level from ${points[0].day} to ${points[points.length - 1].day}: now ${points[points.length - 1].level}`}
        onPointerMove={(e) => move(e.clientX)}
        onPointerDown={(e) => move(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="fill-subtle text-[11px]">{t}</text>
          </g>
        ))}
        {months.map(({ p, i }) => (
          <text key={p.day} x={x(i)} y={H - 6} textAnchor="middle" className="fill-subtle text-[11px]">{dayFmt.format(new Date(`${p.day}T00:00:00Z`))}</text>
        ))}
        {min > 0 && (
          <g>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(min)} y2={y(min)} className="stroke-warning" strokeWidth={1} strokeDasharray="4 4" />
            <text x={W - PAD.right} y={y(min) - 4} textAnchor="end" className="fill-muted text-[11px]">min {min}</text>
          </g>
        )}
        <path d={d} fill="none" className="stroke-brand" strokeWidth={2} strokeLinejoin="round" />
        {h && hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} className="stroke-subtle" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(h.level)} r={4} className="fill-brand stroke-surface" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-1 rounded-md border border-border bg-surface px-2 py-1 text-xs shadow-card"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: hover > points.length / 2 ? "translateX(calc(-100% - 8px))" : "translateX(8px)" }}
        >
          <span className="text-muted">{dayFmt.format(new Date(`${h.day}T00:00:00Z`))}</span> <span className="font-semibold text-foreground">{h.level} on hand</span>
        </div>
      )}
    </div>
    </div>
  );
}
