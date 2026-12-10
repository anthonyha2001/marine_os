// List-page kit (resource index layout, after Polaris and Carbon; docs/next/DESIGN_SYSTEM.md):
// one column, page actions at the top, a metric strip, then one index frame holding the views,
// search and sorting above the rows. Server-safe; the peek button is the only client piece.

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
export { PeekButton } from "./peek-button";
export { RecordHeader, RecordLayout, RecordTabs, Card, CardLink, Facts } from "./record";

// ---------------------------------------------------------------- metric strip

export type Metric = { label: string; value: string; hint?: string; tone?: "default" | "danger" | "success"; href?: string };

/** A row of key figures in one frame, divided by hairlines (not a row of separate cards). */
export function MetricStrip({ metrics }: { metrics: Metric[] }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-surface shadow-card sm:flex sm:divide-x sm:divide-border">
      {metrics.map((m, i) => {
        // A <dl> may only hold dt/dd or div groups: the link sits on the label and stretches over the
        // whole figure, so the group stays a div (WCAG 1.3.1; axe "definition-list").
        const body = (
          <>
            <dt className="text-[12px] text-muted">
              {m.href ? (
                <Link href={m.href} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand">
                  {m.label}
                </Link>
              ) : (
                m.label
              )}
            </dt>
            <dd className={`sounding mt-1 text-[19px] font-semibold leading-6 ${m.tone === "danger" ? "text-danger" : m.tone === "success" ? "text-success" : "text-foreground"}`}>{m.value}</dd>
            {m.hint && <dd className="mt-0.5 text-[11.5px] text-subtle sm:truncate">{m.hint}</dd>}
          </>
        );
        const cls = `min-w-0 flex-1 px-4 py-3 ${i % 2 === 1 ? "border-l border-border sm:border-l-0" : ""} ${i > 1 ? "border-t border-border sm:border-t-0" : ""}`;
        return (
          <div key={m.label} className={m.href ? `${cls} relative transition-colors hover:bg-surface-2` : cls}>
            {body}
          </div>
        );
      })}
    </dl>
  );
}

// ---------------------------------------------------------------- index frame

/** The frame around a list: optional view tabs, a toolbar (search, sort, filters), then the rows. */
export function IndexFrame({ views, toolbar, children, footer }: { views?: React.ReactNode; toolbar?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      {(views || toolbar) && (
        <div className="flex flex-col gap-2 border-b border-border px-3 pt-2 sm:flex-row sm:items-end sm:justify-between">
          {views && <div className="-mb-px flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]">{views}</div>}
          {toolbar && <div className="flex items-center gap-2 pb-2 sm:pb-1.5">{toolbar}</div>}
        </div>
      )}
      {children}
      {footer && <div className="border-t border-border px-4 py-2.5">{footer}</div>}
    </section>
  );
}

/** One saved view of a list (All, Owing, Overdue …), as a tab with its count. */
export function ViewTab({ href, active, label, count, tone }: { href: string; active: boolean; label: string; count?: number; tone?: "red" | "amber" }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors ${
        active ? "border-brand text-foreground" : "border-transparent text-muted hover:text-foreground"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`sounding rounded px-1 text-[11px] leading-4 ${tone === "red" && count > 0 ? "bg-red-50 text-red-700" : tone === "amber" && count > 0 ? "bg-amber-50 text-amber-700" : "bg-surface-3 text-muted"}`}>
          {count}
        </span>
      )}
    </Link>
  );
}

// ---------------------------------------------------------------- table

export const table = {
  table: "w-full border-collapse text-[13px]",
  th: "h-8 border-b border-border bg-surface-2 px-3 text-left text-[11.5px] font-medium normal-case tracking-normal text-muted first:pl-4 last:pr-4",
  thNum: "h-8 border-b border-border bg-surface-2 px-3 text-right text-[11.5px] font-medium normal-case tracking-normal text-muted first:pl-4 last:pr-4",
  tr: "group/row border-b border-border last:border-b-0 hover:bg-surface-2 cursor-pointer",
  td: "h-11 px-3 align-middle first:pl-4 last:pr-4",
  tdNum: "sounding h-11 px-3 text-right align-middle first:pl-4 last:pr-4",
};

/** A sortable column title: a link that sets ?sort=, with aria-sort for screen readers. */
export function SortHeader({ label, href, active, dir = "asc", numeric = false }: { label: string; href: string; active: boolean; dir?: "asc" | "desc"; numeric?: boolean }) {
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"} className={numeric ? table.thNum : table.th}>
      <Link href={href} scroll={false} className={`inline-flex items-center gap-1 rounded hover:text-foreground ${active ? "text-foreground" : ""}`}>
        {label}
        <Icon className={`size-3 ${active ? "" : "opacity-40"}`} aria-hidden />
      </Link>
    </th>
  );
}
