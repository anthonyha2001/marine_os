import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { LiveSearch } from "@/components/live-search";

// ── Shared look: inputs, buttons, cards, headers, badges, tables ──

export const inputClass =
  "mt-1.5 block h-9 w-full rounded-md border border-border-strong/70 bg-surface px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-subtle hover:border-border-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus-visible:outline-none disabled:bg-surface-2 disabled:text-muted [&:is(textarea)]:h-auto [&:is(textarea)]:py-2";

export const labelClass = "block text-[13px] font-medium text-foreground/85";

const buttonBase =
  "inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px focus:outline-none focus-visible:ring-3 focus-visible:ring-brand/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

export const primaryButton = `${buttonBase} bg-navy text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-navy/90`;
export const secondaryButton = `${buttonBase} border border-border-strong/70 bg-surface text-foreground hover:border-border-strong hover:bg-surface-2`;
export const secondaryButtonSm = `${buttonBase} h-7 rounded-md border border-border-strong/70 bg-surface px-2.5 text-xs text-foreground hover:bg-surface-2`;
export const dangerButton = `${buttonBase} border border-red-200 bg-surface text-danger hover:border-red-300 hover:bg-red-50`;

export const cardClass = "rounded-lg border border-border bg-surface shadow-card";

/** Table cells: grey header row, roomy rows, figures aligned. */
export const thClass = "bg-surface-2 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-muted";
export const tdClass = "px-4 py-2.5 align-middle";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pb-5">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-medium text-brand">{eyebrow}</p>}
        <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-navy">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[13px] leading-5 text-muted">{description}</p>}
      </div>
      {action && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:shrink-0">{action}</div>}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  icon: Icon,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  icon?: LucideIcon;
}) {
  return (
    <Link href={href} className={variant === "primary" ? primaryButton : secondaryButton}>
      {Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </Link>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-danger">
        {error}
      </p>
    );
  if (success) return <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-[13px] text-success">{success}</p>;
  return null;
}

// Status pills with a coloured dot.
const TONES = {
  green: "bg-green-50 text-green-700 ring-green-600/20",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  blue: "bg-blue-50 text-blue-700 ring-blue-600/20",
  gray: "bg-slate-100 text-slate-600 ring-slate-500/20",
} as const;
const DOTS = { green: "bg-green-500", amber: "bg-amber-500", red: "bg-red-500", blue: "bg-blue-500", gray: "bg-slate-400" } as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-1.5 text-[11.5px] font-medium ring-1 ring-inset ${TONES[tone]}`}>
      <span className={`size-1.5 rounded-full ${DOTS[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

const STOCK = { out: ["red", "Out of stock"], low: ["amber", "Low"], ok: ["green", "In stock"] } as const;

export function StockBadge({ status }: { status: keyof typeof STOCK }) {
  const [tone, label] = STOCK[status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function SavedNotice({ code, label = "Product" }: { code: string; label?: string }) {
  return (
    <p role="status" className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-[13px] text-success">
      {label} #{code} saved.
    </p>
  );
}

/** Keyboard key hint, e.g. <Kbd>F2</Kbd>. */
export function Kbd({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-border-strong/80 bg-surface px-1 font-mono text-[10.5px] font-medium leading-none text-muted shadow-[0_1px_0_var(--border-strong)] ${className}`}>
      {children}
    </kbd>
  );
}

/** KPI tile: label, big figure, optional hint and icon. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "danger" | "success";
  href?: string;
}) {
  const valueColor = { default: "text-navy", danger: "text-danger", success: "text-success" }[tone];
  const body = (
    <>
      <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
        {Icon && <Icon className="size-3.5 text-subtle" aria-hidden />}
        {label}
      </p>
      <p className={`sounding mt-2 text-[22px] font-semibold leading-7 ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = `${cardClass} block px-4 py-3.5`;
  return href ? (
    <Link href={href} className={`${cls} transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-pop`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Friendly placeholder for empty lists. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-3 text-[15px] font-semibold text-navy">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-5 text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Search box for list pages: filters while you type (?q=). "/" focuses it (data-shortcut-search). */
export function SearchBar(props: { action: string; defaultValue?: string; placeholder: string; keep?: Record<string, string | undefined> }) {
  return <LiveSearch {...props} />;
}

/**
 * Bar stuck to the bottom of the screen on long forms: a summary (e.g. the total) on the
 * left, the main actions on the right, always visible while scrolling.
 */
export function StickyActions({ summary, children }: { summary?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-border bg-surface px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm text-muted">{summary}</div>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

/** Paid / invoiced progress: a thin bar plus the percentage. Green when complete. */
export function ProgressBar({ value, label, className = "" }: { value: number; label?: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const done = pct >= 0.9999;
  return (
    <div className={`flex items-center gap-2 ${className}`} title={label ?? `${Math.round(pct * 100)}%`}>
      <div
        className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
        aria-label={label}
      >
        <div className={`h-full rounded-full ${done ? "bg-success" : "bg-brand"}`} style={{ width: `${pct * 100}%` }} />
      </div>
      <span className={`tabular w-9 text-right text-xs ${done ? "font-medium text-success" : "text-muted"}`}>{Math.round(pct * 100)}%</span>
    </div>
  );
}
