import { Suspense } from "react";
import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday, dayFormat } from "@/lib/dates";
import { listStockCounts } from "@/lib/data/stock-ops";
import { stockFacts } from "@/lib/data/stock";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { withParams } from "@/lib/url";
import { Modal } from "@/components/modal";
import { OpenRow } from "@/components/open-row";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { NewCountForm } from "./count-forms";

// Stock counts (Odoo physical inventory, Business Central physical inventory journal). Differences are
// valued at average purchase cost, as an inventory adjustment is (not at the selling price).

const VIEWS = { all: "All", draft: "In progress", posted: "Posted" } as const;
type View = keyof typeof VIEWS;

async function CountsContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ new?: string; v?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "inventory");
  const base = `/c/${slug}/inventory/counts`;
  const [counts, facts] = await Promise.all([listStockCounts(slug), stockFacts(slug)]);
  const rows = counts.map((c) => {
    const done = c.lines.filter((l) => l.counted !== null);
    const diffs = done.filter((l) => l.counted !== l.expected);
    const value = round2(done.reduce((s, l) => s + ((l.counted ?? 0) - l.expected) * (facts.avgCost[l.productId] ?? 0), 0));
    return { ...c, done: done.length, diffs: diffs.length, value };
  });
  type Row = (typeof rows)[number];
  const test: Record<View, (r: Row) => boolean> = { all: () => true, draft: (r) => r.status === "DRAFT", posted: (r) => r.status === "POSTED" };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const shown = rows.filter(test[view]);
  const year = businessToday().slice(0, 4);
  const postedThisYear = rows.filter((r) => r.status === "POSTED" && r.countDate.toISOString().startsWith(year));
  const net = round2(postedThisYear.reduce((s, r) => s + r.value, 0));

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Stock`}
        title="Stock counts"
        description="Count what is really on the shelves, then post: the system stock is corrected to the counted quantities."
        action={<ButtonLink icon={Plus} href={withParams(base, { new: "1" })}>New count</ButtonLink>}
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "In progress", value: String(rows.filter(test.draft).length), hint: "not posted yet", href: withParams(base, { v: "draft" }) },
            { label: `Posted in ${year}`, value: String(postedThisYear.length), hint: `${postedThisYear.reduce((n, r) => n + r.diffs, 0)} line(s) corrected` },
            { label: `Net difference ${year}`, value: `${net > 0 ? "+" : ""}${formatMoney(net)}`, hint: "at average cost; minus = missing stock", tone: net < 0 ? "danger" : "default" },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k })} active={view === k} label={VIEWS[k]} count={rows.filter(test[k]).length} tone={k === "draft" ? "amber" : undefined} />
          ))}
        >
          {shown.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title={rows.length === 0 ? "No stock counts yet" : "No count here"} description="Start one for the whole stock or a part of it (a supplier, a shelf)." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[50rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Count</th>
                    <th scope="col" className={table.th}>Date</th>
                    <th scope="col" className={table.th}>Note</th>
                    <th scope="col" className={table.thNum}>Counted</th>
                    <th scope="col" className={table.thNum}>Differences</th>
                    <th scope="col" className={table.thNum}>Value at cost</th>
                    <th scope="col" className={table.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <OpenRow key={c.id} href={`${base}/${c.id}`} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`${base}/${c.id}`} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">{c.number}</Link>
                      </td>
                      <td className={`${table.td} whitespace-nowrap text-muted`}>{dayFormat.format(c.countDate)} · {c.createdByName}</td>
                      <td className={`${table.td} text-muted`}>{c.notes ?? "—"}</td>
                      <td className={table.tdNum}>{c.done} / {c.lines.length}</td>
                      <td className={table.tdNum}>{c.diffs || "—"}</td>
                      <td className={`${table.tdNum} font-semibold ${c.value < 0 ? "text-danger" : ""}`}>{c.value ? `${c.value > 0 ? "+" : ""}${formatMoney(c.value)}` : "—"}</td>
                      <td className={table.td}>
                        <Badge tone={c.status === "POSTED" ? "green" : "amber"}>{c.status === "POSTED" ? "Posted" : "In progress"}</Badge>
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
      {search.new && (
        <Modal title="New stock count" closeHref={base} size="md">
          <NewCountForm key={crypto.randomUUID()} companySlug={slug} />
        </Modal>
      )}
    </>
  );
}

export default function CountsPage({ params, searchParams }: PageProps<"/c/[company]/inventory/counts">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading counts…</p>}>
      <CountsContent params={params} searchParams={searchParams as Promise<{ new?: string; v?: string }>} />
    </Suspense>
  );
}
