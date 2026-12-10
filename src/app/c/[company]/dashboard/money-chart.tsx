"use client";

import { useCallback, useRef, useState } from "react";

export type MonthPoint = { label: string; invoiced: number; purchases: number };

// Categorical slots 1–2 (--series-1 / --series-2 in globals.css), each mode validated on its own
// card surface with the dataviz validator: light #2a78d6/#eb6834, dark #338ced/#e76624.
// Literal class names so Tailwind generates them (and keeps the variables).
const COLORS = { invoiced: { fill: "fill-series-1", bg: "bg-series-1" }, purchases: { fill: "fill-series-2", bg: "bg-series-2" } } as const;
type Labels = { invoiced: string; purchases: string; empty: string };
const DEFAULT_LABELS: Labels = { invoiced: "Invoiced", purchases: "Purchases", empty: "No invoices or purchases in the last 6 months" };

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Grouped columns: two money series per month (invoiced vs purchases by default), with hover details and a table view. */
export function MoneyChart({ data, labels = DEFAULT_LABELS, emptyHint = "The chart fills in as you invoice customers and record purchases." }: { data: MonthPoint[]; labels?: Labels; emptyHint?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  // Drawn at the real width of its frame, so axis text stays 11px on a phone instead of shrinking.
  const [W, setW] = useState(640);
  const observer = useRef<ResizeObserver | null>(null);
  const measure = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!el) return;
    observer.current = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    observer.current.observe(el);
  }, []);
  const SERIES = [
    { key: "invoiced", label: labels.invoiced, color: COLORS.invoiced },
    { key: "purchases", label: labels.purchases, color: COLORS.purchases },
  ] as const;

  // Nothing to draw yet: say so instead of plotting an empty, meaningless scale.
  if (data.every((d) => d.invoiced === 0 && d.purchases === 0)) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center">
        <p className="text-sm font-medium text-foreground">{labels.empty}</p>
        <p className="mt-1 text-xs text-muted">{emptyHint}</p>
      </div>
    );
  }

  const H = 240;
  const pad = { top: 16, right: 8, bottom: 28, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...data.flatMap((d) => [d.invoiced, d.purchases]));
  // Clean ticks: a step of 1, 2 or 5 × a power of ten, at most 5 gridlines above zero.
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].map((m) => m * mag).find((t) => t >= raw) ?? raw);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const band = plotW / data.length;
  const barW = Math.max(3, Math.min(24, (band - 10) / 2)); // ≤ 24px thick, the rest of the band is air
  const every = band < 40 ? 2 : 1; // narrow: label every other column so labels never collide
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex gap-4 text-xs text-muted" aria-label="Legend">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${s.color.bg}`} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAsTable((t) => !t)} className="text-xs font-medium text-brand hover:underline">
          {asTable ? "View as chart" : "View as table"}
        </button>
      </div>

      {asTable ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11.5px] text-muted">
              <th className="py-1.5">Month</th>
              <th className="py-1.5 text-right">{labels.invoiced}</th>
              <th className="py-1.5 text-right">{labels.purchases}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((d) => (
              <tr key={d.label}>
                <td className="py-1.5">{d.label}</td>
                <td className="sounding py-1.5 text-right">{money.format(d.invoiced)}</td>
                <td className="sounding py-1.5 text-right">{money.format(d.purchases)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative" ref={measure}>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${labels.invoiced} and ${labels.purchases} per month`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)">
                  {t === 0 ? "0" : `$${compact.format(t)}`}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = pad.left + band * i + band / 2;
              return (
                <g key={d.label}>
                  {hover === i && <rect x={pad.left + band * i + 2} y={pad.top} width={band - 4} height={plotH} rx={6} fill="var(--surface-2)" />}
                  {SERIES.map((s, si) => {
                    const v = d[s.key];
                    const h = (v / top) * plotH;
                    const x = cx + (si === 0 ? -barW - 1 : 1); // 2px surface gap between the pair
                    const r = Math.min(4, h); // 4px rounded data-end, square at the baseline
                    return h > 0 ? (
                      <path
                        key={s.key}
                        d={`M${x},${pad.top + plotH} v${-(h - r)} q0,${-r} ${r},${-r} h${barW - 2 * r} q${r},0 ${r},${r} v${h - r} z`}
                        className={s.color.fill}
                      />
                    ) : null;
                  })}
                  {i % every === 0 && (
                    <text x={cx} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">
                      {d.label}
                    </text>
                  )}
                  {/* Hit target: the whole month band, larger than the bars. */}
                  <rect
                    x={pad.left + band * i}
                    y={pad.top}
                    width={band}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              );
            })}
            <line x1={pad.left} x2={W - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} stroke="var(--border-strong)" strokeWidth={1} />
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-pop"
              style={{ left: `${((pad.left + band * hover + band / 2) / W) * 100}%`, transform: "translateX(-50%)" }}
            >
              <p className="mb-1 font-semibold text-foreground">{data[hover].label}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className={`size-2 rounded-sm ${s.color.bg}`} aria-hidden />
                    {s.label}
                  </span>
                  <span className="tabular font-medium text-foreground">{money.format(data[hover][s.key])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
