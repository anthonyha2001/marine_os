import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listSales, listShifts } from "@/lib/data/pos";
import { formatMoney, round2 } from "@/lib/money";
import { formatLbp, hasPos, shiftDifference } from "@/lib/pos";
import { COMPANIES } from "@/lib/permissions";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";

// Till sessions (Odoo POS sessions, Lightspeed register closures): float, takings,
// the count at closing and any short or over, each with its Z report.

const stamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Beirut" });
const VIEWS = { all: "All", open: "Open now", diff: "Short or over" } as const;
type View = keyof typeof VIEWS;

async function ShiftsContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ v?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "sales");
  if (!hasPos(slug)) notFound();
  const base = `/c/${slug}/pos/shifts`;
  const [allShifts, sales] = await Promise.all([listShifts(slug), listSales(slug)]);
  const shifts = user.role === "CASHIER" ? allShifts.filter((s) => s.cashierId === user.id) : allShifts;
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const test: Record<View, (s: (typeof shifts)[number]) => boolean> = {
    all: () => true,
    open: (s) => s.status === "OPEN",
    diff: (s) => {
      const d = shiftDifference(s);
      return d !== null && d !== 0;
    },
  };
  const shown = shifts.filter(test[view]);
  const month = businessToday().slice(0, 7);
  const thisMonth = shifts.filter((s) => s.closedAt && s.closedAt.toISOString().slice(0, 7) === month);
  const net = round2(thisMonth.reduce((n, s) => n + (shiftDifference(s) ?? 0), 0));
  const off = thisMonth.filter(test.diff).length;

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Point of sale`}
        title="Shifts & reports"
        description="Every till session: opening float, takings, cash counted at closing and any difference. Open one for its Z report."
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Open now", value: String(shifts.filter(test.open).length), hint: "tills being used", href: withParams(base, { v: "open" }) },
            { label: "Closed this month", value: String(thisMonth.length), hint: `${off} short or over` },
            {
              label: "Net difference this month",
              value: net === 0 ? "Balanced" : `${net < 0 ? "Short" : "Over"} ${formatMoney(Math.abs(net))}`,
              hint: "counted cash against expected",
              tone: net < 0 ? "danger" : "default",
              href: withParams(base, { v: "diff" }),
            },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k })} active={view === k} label={VIEWS[k]} count={shifts.filter(test[k]).length} tone={k === "diff" ? "amber" : undefined} />
          ))}
        >
          {shown.length === 0 ? (
            <EmptyState icon={CalendarClock} title={view === "all" ? "No shifts yet" : "No shift here"} description="A shift starts when a cashier opens the till." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[56rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Shift</th>
                    <th scope="col" className={table.th}>Cashier</th>
                    <th scope="col" className={table.th}>Opened</th>
                    <th scope="col" className={table.th}>Closed</th>
                    <th scope="col" className={table.thNum}>Sales</th>
                    <th scope="col" className={table.thNum}>Counted</th>
                    <th scope="col" className={table.thNum}>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => {
                    const own = sales.filter((x) => x.shiftId === s.id);
                    const diff = shiftDifference(s);
                    return (
                      <OpenRow key={s.id} href={`${base}/${s.id}`} className={table.tr}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={`${base}/${s.id}`} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">
                            {s.number}
                          </Link>
                          {s.status === "OPEN" && (
                            <span className="ml-2">
                              <Badge tone="green">Open</Badge>
                            </span>
                          )}
                        </td>
                        <td className={`${table.td} font-medium text-foreground`}>{s.cashierName}</td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>{stamp.format(s.openedAt)}</td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>{s.closedAt ? stamp.format(s.closedAt) : "—"}</td>
                        <td className={table.tdNum}>
                          {formatMoney(round2(own.reduce((n, x) => n + x.totalTTC, 0)))}
                          <span className="block text-xs text-muted">{own.length} sale{own.length === 1 ? "" : "s"}</span>
                        </td>
                        <td className={`${table.tdNum} text-muted`}>
                          {s.countedUsd === null ? "—" : formatMoney(s.countedUsd)}
                          {s.countedLbp !== null && <span className="block text-xs">{formatLbp(s.countedLbp)}</span>}
                        </td>
                        <td className={`${table.tdNum} font-semibold ${diff === null ? "" : diff < 0 ? "text-danger" : diff > 0 ? "text-warning" : "text-success"}`}>
                          {diff === null ? "—" : diff === 0 ? "Balanced" : `${diff < 0 ? "Short" : "Over"} ${formatMoney(Math.abs(diff))}`}
                        </td>
                      </OpenRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function ShiftsPage({ params, searchParams }: PageProps<"/c/[company]/pos/shifts">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading shifts…</p>}>
      <ShiftsContent params={params} searchParams={searchParams as Promise<{ v?: string }>} />
    </Suspense>
  );
}
