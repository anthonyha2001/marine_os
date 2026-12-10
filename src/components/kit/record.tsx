// Record-page kit (details layout, after Polaris; docs/next/DESIGN_SYSTEM.md):
// a header with the way back, the name, status badges and actions; then a main column
// (figures, tabs, the record's lists) beside a narrow column of facts about the record.
// Server-safe.

import Link from "next/link";
import { ChevronLeft, type LucideIcon } from "lucide-react";

/** Top of a record page: back link, title, badges, one line of facts, actions. */
export function RecordHeader({
  back,
  title,
  badges,
  meta,
  actions,
}: {
  back: { href: string; label: string };
  title: string;
  badges?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="pb-5">
      <Link href={back.href} className="-ml-1 inline-flex items-center gap-0.5 rounded px-1 text-[12.5px] font-medium text-muted hover:text-foreground">
        <ChevronLeft className="size-3.5" aria-hidden />
        {back.label}
      </Link>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-navy">{title}</h1>
            {badges}
          </div>
          {meta && <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] leading-5 text-muted">{meta}</p>}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
      </div>
    </header>
  );
}

/** Main column and a 320px side column; the side column drops below on narrow screens. */
export function RecordLayout({ aside, children }: { aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
      <aside className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1">{aside}</aside>
    </div>
  );
}

/** A titled card. `flush` drops the body padding for lists and tables. */
export function Card({
  title,
  icon: Icon,
  count,
  action,
  footer,
  flush = false,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  count?: number;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      <header className="flex h-11 items-center justify-between gap-2 border-b border-border px-4">
        <h2 className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-foreground">
          {Icon && <Icon className="size-4 shrink-0 text-subtle" aria-hidden />}
          <span className="truncate">{title}</span>
          {count !== undefined && <span className="sounding font-normal text-subtle">{count}</span>}
        </h2>
        {action && <div className="flex shrink-0 items-center gap-1 text-xs">{action}</div>}
      </header>
      <div className={flush ? "" : "p-4"}>{children}</div>
      {footer && <div className="border-t border-border px-4 py-2.5 text-xs">{footer}</div>}
    </section>
  );
}

/** Small text link used in card headers and footers. */
export function CardLink({ href, children, scroll }: { href: string; children: React.ReactNode; scroll?: boolean }) {
  return (
    <Link href={href} scroll={scroll} className="rounded font-medium text-brand hover:underline">
      {children}
    </Link>
  );
}

/** Label / value pairs, stacked. Empty values are left out. */
export function Facts({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  const shown = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="grid gap-3">
      {shown.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-[11.5px] text-subtle">{i.label}</dt>
          <dd className="mt-0.5 break-words text-[13px] text-foreground">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Tab bar for the sections of a record (Overview, Invoices …). Uses ViewTab links. */
export function RecordTabs({ children }: { children: React.ReactNode }) {
  return (
    <nav aria-label="Sections" className="-mb-px flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
      {children}
    </nav>
  );
}
