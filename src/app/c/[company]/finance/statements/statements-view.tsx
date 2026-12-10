import { SendButton } from "@/components/send-button";
import Link from "next/link";
import { FileDown, ScrollText } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { dayFormat } from "@/lib/dates";
import { loadStatements, type PartnerType } from "@/lib/data/statements";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { EmptyState, PageHeader, cardClass, inputClass, primaryButton, secondaryButton, tdClass, thClass } from "@/components/ui";
import { IndexFrame, MetricStrip, table } from "@/components/kit";
import { invoicesWithBalance } from "@/lib/data/ledger";
import { AGEING, ageing } from "@/lib/dashboard/compute";
import { businessToday } from "@/lib/dates";
import { Amount, PeriodFilter, SOURCE_LABELS, periodFrom, sourceHref, type PeriodParams } from "../finance-ui";

export type Search = PeriodParams & { type?: string; party?: string };

/** Statements for one kind of partner: customers (Customers → Statements) or suppliers (Purchasing → Statements). */
export async function StatementsContent({
  params,
  searchParams,
  kind,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Search>;
  kind: PartnerType;
}) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "accounting");
  const type = kind;
  // The PDF is served from the finance folder for both kinds.
  const pdfBase = `/c/${slug}/finance/statements`;
  const base = type === "SUPPLIER" ? `/c/${slug}/suppliers/statements` : pdfBase;
  const typeParam = type === "SUPPLIER" ? "supplier" : "customer";
  const { fromStr, toStr, period } = periodFrom(search);
  const { balances, options, partner, result } = await loadStatements(slug, type, search.party, period);
  const customer = type === "CUSTOMER";
  const open = balances.filter((b) => Math.abs(b.balance) >= 0.005);
  const total = round2(open.reduce((s, b) => s + b.balance, 0));
  // Customers: what is owed split by lateness, from the open invoices (Odoo's aged receivable).
  const today = businessToday();
  const openInvoices = customer && !partner ? (await invoicesWithBalance(slug)).filter((i) => i.balance > 0.004) : [];
  const ageOf = (b: { id: string | null; name: string }) =>
    ageing(openInvoices.filter((i) => (b.id ? i.customerId === b.id : !i.customerId && i.customerName.trim().toLowerCase() === b.name.trim().toLowerCase())), today);
  const allAges = ageing(openInvoices, today);
  const overdue = round2(allAges.slice(1).reduce((t, a) => t + a.amount, 0));
  const qs = (party: string) => `type=${typeParam}&party=${encodeURIComponent(party)}&from=${fromStr}&to=${toStr}`;

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · ${customer ? "Customers" : "Purchasing"}`}
        title={customer ? "Customer statements" : "Supplier statements"}
        description={customer ? "Every invoice, payment and credit note for one customer, with the running balance. Export as PDF to send it." : "Every bill and payment for one supplier, with the running balance. Export as PDF to send it."}
        action={
          partner && (
            <>
              {partner.type === "CUSTOMER" && partner.id && <SendButton companySlug={slug} kind="statement" id={partner.id} />}
              <a href={`${pdfBase}/pdf?${qs(search.party!)}`} target="_blank" rel="noopener" className={primaryButton}>
                <FileDown className="size-4" aria-hidden /> Open PDF
              </a>
              <a href={`${pdfBase}/pdf?${qs(search.party!)}&download=1`} className={secondaryButton}>
                Download PDF
              </a>
            </>
          )
        }
      />


      <div className="mt-6">
        <PeriodFilter action={base} from={fromStr} to={toStr} keep={{ type: typeParam }}>
          <label className="text-xs font-medium text-muted">
            {customer ? "Customer" : "Supplier"}
            <select name="party" defaultValue={search.party ?? ""} className={`${inputClass} mt-1 h-9 w-72`}>
              <option value="">All — balances overview</option>
              {options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        </PeriodFilter>
      </div>

      {partner && result ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            {(
              [
                ["Opening balance", result.opening],
                [customer ? "Charged" : "Paid", result.debit],
                [customer ? "Paid & credited" : "Billed", result.credit],
                [customer ? "Balance due" : "Balance owed", result.closing],
              ] as [string, number][]
            ).map(([label, value], i) => (
              <div key={label} className={`${cardClass} p-4 ${i === 3 ? "bg-surface-2" : ""}`}>
                <p className="text-sm text-muted">{label}</p>
                <p className={`tabular mt-1 text-xl font-semibold ${i === 3 && value > 0 ? "text-navy" : "text-slate-700"}`}>{formatMoney(value)}</p>
              </div>
            ))}
          </div>
          <div className={`${cardClass} mt-4 overflow-x-auto`}>
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Entry</th>
                  <th className={thClass}>Description</th>
                  <th className={`${thClass} text-right`}>{customer ? "Debit" : "Debit (paid)"}</th>
                  <th className={`${thClass} text-right`}>{customer ? "Credit" : "Credit (billed)"}</th>
                  <th className={`${thClass} text-right`}>Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr className="bg-surface-2/50">
                  <td className={tdClass} colSpan={5}>
                    <span className="font-medium text-navy">Opening balance {fromStr && `at ${dayFormat.format(new Date(`${fromStr}T00:00:00Z`))}`}</span>
                  </td>
                  <td className={`${tdClass} text-right`}>
                    <Amount value={result.opening} strong />
                  </td>
                </tr>
                {result.moves.map((m, i) => {
                  const href = sourceHref(slug, m.sourceType, m.sourceId);
                  return (
                    <tr key={`${m.entryId}-${i}`} className="hover:bg-surface-2/60">
                      <td className={`${tdClass} whitespace-nowrap`}>{dayFormat.format(m.date)}</td>
                      <td className={tdClass}>
                        <span className="block font-mono text-xs text-navy">{m.number}</span>
                        <span className="text-xs text-muted">{SOURCE_LABELS[m.sourceType] ?? m.sourceType}</span>
                      </td>
                      <td className={tdClass}>
                        {href ? (
                          <Link href={href} className="text-navy hover:text-brand hover:underline">
                            {m.description ?? m.memo}
                          </Link>
                        ) : (
                          (m.description ?? m.memo)
                        )}
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <Amount value={m.debit} blankZero />
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <Amount value={m.credit} blankZero />
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <Amount value={m.balance} strong />
                      </td>
                    </tr>
                  );
                })}
                {result.moves.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted">
                      No movements in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-5">
            {customer && (
              <MetricStrip
                metrics={[
                  { label: "Customers owe", value: formatMoney(total), hint: `${open.length} customer${open.length === 1 ? "" : "s"} with a balance` },
                  { label: "Overdue", value: formatMoney(overdue), hint: "past the due date", tone: overdue > 0 ? "danger" : "default" },
                  { label: "Over 60 days late", value: formatMoney(round2(allAges[3].amount + allAges[4].amount)), hint: "the hardest to collect" },
                ]}
              />
            )}
            <IndexFrame
              views={<h2 className="flex h-11 items-center px-1 text-[13px] font-semibold text-foreground">{customer ? "What customers owe" : "What we owe suppliers"}</h2>}
              toolbar={
                <p className="text-[13px] text-muted">
                  Total <span className="sounding font-semibold text-foreground">{formatMoney(total)}</span>
                </p>
              }
            >
              {open.length === 0 ? (
                <EmptyState icon={ScrollText} title="All accounts are settled" description={`No ${customer ? "customer" : "supplier"} has an open balance.`} />
              ) : (
                <div className="relative overflow-x-auto">
                  <table className={table.table}>
                    <thead>
                      <tr>
                        <th scope="col" className={table.th}>{customer ? "Customer" : "Supplier"}</th>
                        {customer ? (
                          AGEING.map((l) => (
                            <th key={l} scope="col" className={`${table.thNum} max-lg:hidden`}>
                              {l === "Not due" ? "Not due" : `${l.replace(" days", "")} late`}
                            </th>
                          ))
                        ) : (
                          <>
                            <th scope="col" className={table.thNum}>Paid</th>
                            <th scope="col" className={table.thNum}>Billed</th>
                          </>
                        )}
                        <th scope="col" className={table.thNum}>Balance</th>
                        <th scope="col" className={`${table.th} w-28`}>
                          <span className="sr-only">Statement</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {open.map((b) => {
                        const ages = customer ? ageOf(b) : [];
                        return (
                          <tr key={b.key} className="border-b border-border last:border-b-0 hover:bg-surface-2">
                            <td className={table.td}>
                              <span className="text-foreground">{b.name}</span>
                              {!b.id && customer && <span className="ml-1 text-xs text-muted">(not saved)</span>}
                            </td>
                            {customer ? (
                              ages.map((g, k) => (
                                <td key={g.label} className={`${table.tdNum} max-lg:hidden ${g.amount > 0 && k >= 3 ? "text-danger" : g.amount > 0 ? "text-foreground" : "text-subtle"}`}>
                                  {g.amount > 0 ? formatMoney(g.amount) : "—"}
                                </td>
                              ))
                            ) : (
                              <>
                                <td className={table.tdNum}>
                                  <Amount value={b.debit} />
                                </td>
                                <td className={table.tdNum}>
                                  <Amount value={b.credit} />
                                </td>
                              </>
                            )}
                            <td className={`${table.tdNum} font-semibold text-foreground`}>
                              <Amount value={b.balance} strong />
                            </td>
                            <td className={`${table.td} text-right`}>
                              <Link href={`${base}?${qs(b.key)}`} className="text-[13px] text-brand hover:underline">
                                Statement
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </IndexFrame>
            {customer && <p className="text-xs text-muted">Lateness comes from the open invoices; the balance comes from the books (it also counts opening balances and payments not matched to an invoice).</p>}
          </div>
        </>
      )}
    </>
  );
}

