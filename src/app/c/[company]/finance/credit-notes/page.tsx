import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday, dayFormat } from "@/lib/dates";
import { listCreditNotes } from "@/lib/data/ledger";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { Badge, ButtonLink, PageHeader, SearchBar } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, ViewTab, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";

const VIEWS = ["all", "issued", "cancelled"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { all: "All", issued: "Issued", cancelled: "Cancelled" };

type Search = { q?: string; show?: string };

async function CreditNotesContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, { q = "", show: showParam }] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "invoices");
  const base = `/c/${slug}/finance/credit-notes`;
  const show: View = VIEWS.includes(showParam as View) ? (showParam as View) : "all";
  const notes = await listCreditNotes(slug);
  const needle = q.trim().toLowerCase();
  const matching = notes.filter(
    (c) => !needle || [c.number, c.customerName, c.reason, c.invoice?.number ?? ""].some((t) => t.toLowerCase().includes(needle)),
  );
  const inView = (c: (typeof notes)[number], v: View) => v === "all" || (v === "issued" ? c.status === "ISSUED" : c.status === "CANCELLED");
  const shown = matching.filter((c) => inView(c, show));
  const counts = Object.fromEntries(VIEWS.map((v) => [v, matching.filter((c) => inView(c, v)).length])) as Record<View, number>;

  const today = businessToday();
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  const issued = notes.filter((c) => c.status === "ISSUED");
  const sum = (list: typeof notes) => formatMoney(round2(list.reduce((s, c) => s + c.totalTTC, 0)));
  const inYear = issued.filter((c) => c.date.toISOString().startsWith(year));
  const inMonth = issued.filter((c) => c.date.toISOString().startsWith(month));
  const cancelled = notes.length - issued.length;

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Sales`}
        title="Credit notes"
        description="Credits issued to customers against invoices. Each one reverses the sale and VAT and lowers the invoice balance."
        action={<ButtonLink icon={Plus} href={`${base}/new`}>New credit note</ButtonLink>}
      />

      <div className="flex flex-col gap-5">
        <MetricStrip
          metrics={[
            { label: `Credited in ${year}`, value: sum(inYear), hint: `${inYear.length} credit note${inYear.length === 1 ? "" : "s"}` },
            { label: "This month", value: sum(inMonth), hint: inMonth.length ? `${inMonth.length} issued` : "none issued yet" },
            { label: "Cancelled", value: String(cancelled), hint: cancelled ? "kept for the audit trail" : "none", href: cancelled ? withParams(base, { show: "cancelled" }) : undefined },
          ]}
        />

        <IndexFrame
          views={VIEWS.map((v) => (
            <ViewTab key={v} href={withParams(base, { q: q || null, show: v === "all" ? null : v })} active={show === v} label={VIEW_LABEL[v]} count={counts[v]} />
          ))}
          toolbar={<SearchBar action={base} defaultValue={q} placeholder="Number, customer, invoice or reason" keep={{ show: show === "all" ? undefined : show }} />}
        >
          {shown.length === 0 ? (
            <p className="px-4 py-12 text-center text-[13px] text-muted">
              {q ? `No credit notes match "${q}" here.` : show === "all" ? "No credit notes yet. Issue one from an invoice, or with New credit note." : `No ${VIEW_LABEL[show].toLowerCase()} credit notes.`}
            </p>
          ) : (
            <>
              <table className={`${table.table} max-md:hidden`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Credit note</th>
                    <th scope="col" className={table.th}>Customer</th>
                    <th scope="col" className={table.th}>Invoice</th>
                    <th scope="col" className={`${table.th} max-xl:hidden`}>Reason</th>
                    <th scope="col" className={table.th}>Status</th>
                    <th scope="col" className={table.thNum}>Amount</th>
                    <th scope="col" className={`${table.th} w-12`}>
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <OpenRow key={c.id} href={`${base}/${c.id}`} className={`${table.tr} ${c.status === "CANCELLED" ? "text-muted" : ""}`}>
                      <td className={`${table.td} whitespace-nowrap`}>
                        <Link href={`${base}/${c.id}`} className="font-medium text-foreground hover:underline">
                          {c.number}
                        </Link>
                        <span className="block text-xs text-muted">{dayFormat.format(c.date)}</span>
                      </td>
                      <td className={`${table.td} max-w-[260px]`}>
                        <span className="block truncate text-foreground">{c.customerName}</span>
                      </td>
                      <td className={`${table.td} whitespace-nowrap`}>
                        {c.invoice ? (
                          <Link href={`/c/${slug}/invoices/${c.invoice.id}`} className="text-brand hover:underline">
                            {c.invoice.number}
                          </Link>
                        ) : (
                          <span className="text-subtle">—</span>
                        )}
                      </td>
                      <td className={`${table.td} max-w-[320px] max-xl:hidden`}>
                        <span className="block truncate text-muted">{c.reason}</span>
                      </td>
                      <td className={table.td}>
                        <Badge tone={c.status === "ISSUED" ? "blue" : "gray"}>{c.status === "ISSUED" ? "Issued" : "Cancelled"}</Badge>
                      </td>
                      <td className={`${table.tdNum} font-medium ${c.status === "CANCELLED" ? "text-muted line-through" : "text-foreground"}`}>{formatMoney(c.totalTTC)}</td>
                      <td className={`${table.td} text-right`}>
                        <PeekButton href={`${base}/${c.id}`} label={c.number} />
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>

              <ul className="divide-y divide-border md:hidden">
                {shown.map((c) => (
                  <li key={c.id}>
                    <Link href={`${base}/${c.id}`} data-nav-row className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-foreground">{c.customerName}</span>
                        <span className="block truncate text-xs text-muted">
                          {c.number}
                          {c.invoice ? ` · ${c.invoice.number}` : ""}
                          {c.status === "CANCELLED" ? " · cancelled" : ""}
                        </span>
                      </span>
                      <span className={`sounding shrink-0 text-[13px] font-medium ${c.status === "CANCELLED" ? "text-muted line-through" : "text-foreground"}`}>{formatMoney(c.totalTTC)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function CreditNotesPage({ params, searchParams }: PageProps<"/c/[company]/finance/credit-notes">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading credit notes…</p>}>
      <CreditNotesContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
