import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeftRight, Send } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday, dayFormat } from "@/lib/dates";
import { listProductsWithStock } from "@/lib/data/inventory";
import { listTransfers } from "@/lib/data/stock-ops";
import { formatMoney, round2 } from "@/lib/money";
import { withParams } from "@/lib/url";
import { OpenRow } from "@/components/open-row";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { COMPANIES, COMPANY_SLUGS } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { SendTransferForm, TransferActions } from "./transfer-forms";

type Search = { new?: string; t?: string; sent?: string; v?: string };
const VIEWS = { all: "All", in: "To receive", out: "On the way", received: "Received", cancelled: "Cancelled" } as const;
type View = keyof typeof VIEWS;
const STATUS = { SENT: ["amber", "On the way"], RECEIVED: ["green", "Received"], CANCELLED: ["gray", "Cancelled"] } as const;

async function TransfersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "inventory");
  const base = `/c/${slug}/inventory/transfers`;
  const other = COMPANY_SLUGS.find((s) => s !== slug)!;
  const [transfers, products] = await Promise.all([listTransfers(slug), search.new ? listProductsWithStock(slug) : []]);
  const incoming = transfers.filter((t) => t.to.slug === slug && t.status === "SENT");
  const open = search.t ? transfers.find((t) => t.id === search.t) : undefined;
  type T = (typeof transfers)[number];
  const test: Record<View, (t: T) => boolean> = {
    all: () => true,
    in: (t) => t.to.slug === slug && t.status === "SENT",
    out: (t) => t.from.slug === slug && t.status === "SENT",
    received: (t) => t.status === "RECEIVED",
    cancelled: (t) => t.status === "CANCELLED",
  };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const shown = transfers.filter(test[view]);
  const year = businessToday().slice(0, 4);
  const inYear = (t: T) => t.sentDate.toISOString().startsWith(year) && t.status !== "CANCELLED";
  const sentThisYear = transfers.filter((t) => inYear(t) && t.from.slug === slug);
  const receivedThisYear = transfers.filter((t) => inYear(t) && t.to.slug === slug && t.status === "RECEIVED");

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Stock`}
        title="Transfers"
        description={`Goods moved between ${COMPANIES[slug].name} and ${COMPANIES[other].name}. Stock and accounts are updated on both sides; the balance between the two companies is in account 458.`}
        action={<ButtonLink icon={Send} href={`${base}?new=1`}>Send to {COMPANIES[other].name}</ButtonLink>}
      />
      {search.sent && (
        <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Goods sent. {COMPANIES[other].name} receives them from their Transfers page.
        </p>
      )}
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "To receive", value: String(incoming.length), hint: `sent by ${COMPANIES[other].name}`, tone: incoming.length ? "danger" : "default", href: withParams(base, { v: "in" }) },
            { label: "On the way", value: String(transfers.filter(test.out).length), hint: "sent by us, not received yet", href: withParams(base, { v: "out" }) },
            { label: `Sent in ${year}`, value: formatMoney(round2(sentThisYear.reduce((n, t) => n + t.totalCost, 0))), hint: `at cost · ${sentThisYear.length} transfer(s)` },
            { label: `Received in ${year}`, value: formatMoney(round2(receivedThisYear.reduce((n, t) => n + t.totalCost, 0))), hint: `at cost · ${receivedThisYear.length} transfer(s)` },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k })} active={view === k} label={VIEWS[k]} count={transfers.filter(test[k]).length} tone={k === "in" ? "red" : undefined} />
          ))}
        >
          {shown.length === 0 ? (
            <EmptyState icon={ArrowLeftRight} title={transfers.length === 0 ? "No transfers yet" : "No transfer here"} description={`Send products to ${COMPANIES[other].name} when they need stock you have.`} />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[56rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Transfer</th>
                    <th scope="col" className={table.th}>Direction</th>
                    <th scope="col" className={table.th}>Sent</th>
                    <th scope="col" className={table.thNum}>Items</th>
                    <th scope="col" className={table.thNum}>Value at cost</th>
                    <th scope="col" className={table.th}>Status</th>
                    <th scope="col" className={table.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t) => {
                    const out = t.from.slug === slug;
                    return (
                      <OpenRow key={t.id} href={withParams(base, { v: view === "all" ? null : view, t: t.id })} className={table.tr}>
                        <td className={table.td}>
                          <Link href={withParams(base, { v: view === "all" ? null : view, t: t.id })} scroll={false} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">
                            {t.number}
                          </Link>
                        </td>
                        <td className={table.td}>{out ? `To ${t.to.name}` : `From ${t.from.name}`}</td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>
                          {dayFormat.format(t.sentDate)} · {t.createdByName}
                        </td>
                        <td className={table.tdNum}>{t.lines.reduce((n, l) => n + l.quantity, 0)}</td>
                        <td className={`${table.tdNum} font-semibold`}>{formatMoney(t.totalCost)}</td>
                        <td className={table.td}>
                          <Badge tone={STATUS[t.status][0]}>{STATUS[t.status][1]}</Badge>
                        </td>
                        <td className={`${table.td} text-right`}>{t.status === "SENT" && <TransferActions companySlug={slug} transferId={t.id} number={t.number} side={out ? "OUT" : "IN"} />}</td>
                      </OpenRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>

      {search.new && (
        <Modal title={`Send goods to ${COMPANIES[other].name}`} closeHref={base} size="lg">
          <SendTransferForm
            key={crypto.randomUUID()}
            companySlug={slug}
            toCompany={{ slug: other, name: COMPANIES[other].name }}
            products={products.filter((p) => p.stock > 0).map((p) => ({ id: p.id, code: p.code, name: p.name, stock: p.stock, barcodes: p.barcodes }))}
          />
        </Modal>
      )}
      {open && (
        <Modal title={`${open.number} · ${open.from.name} → ${open.to.name}`} closeHref={withParams(base, { v: view === "all" ? null : view })} size="lg">
          <p className="text-sm text-muted">
            Sent {dayFormat.format(open.sentDate)} by {open.createdByName}
            {open.receivedDate && ` · received ${dayFormat.format(open.receivedDate)} by ${open.receivedByName}`}
            {open.notes && ` · ${open.notes}`}
          </p>
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2">Product</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit cost</th>
                <th className="py-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {open.lines.map((l) => (
                <tr key={l.id}>
                  <td className="py-2">
                    <span className="font-mono text-xs text-muted">{l.code}</span> {l.name}
                  </td>
                  <td className="tabular py-2 text-right">{l.quantity}</td>
                  <td className="tabular py-2 text-right">{formatMoney(l.unitCost)}</td>
                  <td className="tabular py-2 text-right font-medium">{formatMoney(l.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </>
  );
}

export default function TransfersPage({ params, searchParams }: PageProps<"/c/[company]/inventory/transfers">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading transfers…</p>}>
      <TransfersContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
