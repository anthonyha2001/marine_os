import { Suspense } from "react";
import { REMINDER_LABEL, reminderStage } from "@/lib/dashboard/compute";
import { SendButton } from "@/components/send-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BellRing, CheckCircle2 } from "lucide-react";
import { CreditNoteDialog } from "@/components/create-dialogs";
import { requireModule } from "@/lib/auth";
import { PAYMENT_METHODS } from "@/lib/accounting";
import { listCreditNotes, listReceipts } from "@/lib/data/ledger";
import { getInvoice, sentLog } from "@/lib/data/sales";
import { businessToday } from "@/lib/dates";
import { formatMoney, round2, VAT_RATE } from "@/lib/money";
import { can, canAccessModule } from "@/lib/permissions";
import { Badge } from "@/components/ui";
import { Card, Facts, RecordHeader, RecordLayout, table } from "@/components/kit";
import { InvoiceStatusBadge } from "../status-badge";
import { InvoiceActions } from "./invoice-actions";
import { CancelButton, CancelledNote } from "@/components/cancel-button";
import { cancelReceipt } from "@/lib/actions/cancel";
import { RecordHistory } from "@/components/record-history";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const money = formatMoney;

async function InvoiceDetail({ params, searchParams }: { params: Promise<{ company: string; invoiceId: string }>; searchParams: Promise<{ create?: string }> }) {
  const [{ company, invoiceId }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "invoices");
  const mayCancel = can(user, "cancelEntries");
  const canReceive = canAccessModule(user, slug, "accounting");
  // Only finds invoices of this company, so another company's invoice can't be opened by URL.
  const invoice = await getInvoice(slug, invoiceId);
  if (!invoice) notFound();
  const [allReceipts, allNotes, reminders] = await Promise.all([listReceipts(slug), listCreditNotes(slug), sentLog(slug, "Invoice", invoice.id)]);
  const receipts = allReceipts.filter((r) => r.invoice?.id === invoice.id);
  const notes = allNotes.filter((c) => c.invoice?.id === invoice.id);
  const paid = round2(receipts.filter((r) => r.status === "POSTED").reduce((s, r) => s + r.amount, 0));
  const credited = round2(notes.filter((c) => c.status === "ISSUED").reduce((s, c) => s + c.totalTTC, 0));
  const balance = invoice.status === "CANCELLED" ? 0 : Math.max(0, round2(invoice.totalTTC - paid - credited));
  const today = businessToday();
  const late = invoice.status === "ISSUED" ? Math.max(0, Math.round((Date.parse(today) - invoice.dueDate.getTime()) / 86_400_000)) : 0;
  const settledPct = invoice.totalTTC > 0 ? Math.min(100, ((paid + credited) / invoice.totalTTC) * 100) : 100;
  const c = `/c/${slug}`;
  const customer = invoice.customerId ? (
    <Link href={`${c}/customers/${invoice.customerId}`} className="text-brand hover:underline">
      {invoice.customerName}
    </Link>
  ) : (
    invoice.customerName
  );

  return (
    <>
      <RecordHeader
        back={{ href: `${c}/invoices`, label: "Invoices" }}
        title={invoice.number}
        badges={<InvoiceStatusBadge status={invoice.status} dueDate={invoice.dueDate} partial={paid + credited > 0} />}
        meta={
          <>
            <span>{customer}</span>
            <span aria-hidden>·</span>
            <span>Issued {dateFormat.format(invoice.invoiceDate)}</span>
            <span aria-hidden>·</span>
            <span className={late > 0 ? "font-medium text-danger" : ""}>
              {invoice.status === "PAID" && invoice.paidAt ? `Paid ${dateFormat.format(invoice.paidAt)}` : late > 0 ? `${late} days late` : `Due ${dateFormat.format(invoice.dueDate)}`}
            </span>
          </>
        }
        actions={
          <>
            {invoice.status !== "CANCELLED" && <SendButton companySlug={slug} kind="invoice" id={invoice.id} />}
            <InvoiceActions
              companySlug={slug}
              invoiceId={invoice.id}
              status={invoice.status}
              balance={balance}
              canReceive={canReceive}
              creditable={round2(invoice.totalTTC - credited)}
              hasSettlements={receipts.length > 0 || notes.some((n) => n.status === "ISSUED")}
            />
          </>
        }
      />

      <RecordLayout
        aside={
          <>
            {invoice.status !== "CANCELLED" && (
              <Card title="Balance">
                <p className={`sounding text-[22px] font-semibold leading-7 ${balance > 0 && late > 0 ? "text-danger" : "text-foreground"}`}>{money(balance)}</p>
                <p className="text-[12px] text-muted">{balance > 0 ? `still to collect of ${money(invoice.totalTTC)}` : "Fully settled"}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(settledPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Settled">
                  <div className="h-full bg-success" style={{ width: `${settledPct}%` }} />
                </div>
                <dl className="mt-3 grid gap-1 text-[12.5px]">
                  <div className="flex justify-between">
                    <dt className="text-muted">Received</dt>
                    <dd className="sounding text-foreground">{money(paid)}</dd>
                  </div>
                  {credited > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Credit notes</dt>
                      <dd className="sounding text-foreground">{money(credited)}</dd>
                    </div>
                  )}
                </dl>
              </Card>
            )}

            {balance > 0 && invoice.customerId && (
              <Card title={REMINDER_LABEL[reminderStage(late)]} icon={BellRing}>
                <p className="mb-3 text-[12.5px] leading-5 text-muted">
                  {
                    {
                      upcoming: `Due ${dateFormat.format(invoice.dueDate)}. A courtesy note before the due date, with a private link to the invoice.`,
                      first: `${late} days past the due date. A friendly reminder with what is still due and a private link to the invoice.`,
                      second: `${late} days past the due date. A firmer second reminder that asks when the payment will come.`,
                      final: `${late} days past the due date. A final notice that asks for payment or a call to agree a date.`,
                    }[reminderStage(late)]
                  }
                </p>
                <SendButton companySlug={slug} kind="reminder" id={invoice.id} label="Send a reminder" />
                {reminders.length > 0 && <ReminderHistory rows={reminders} />}
              </Card>
            )}
            {!(balance > 0 && invoice.customerId) && reminders.length > 0 && (
              <Card title="Reminders sent" icon={BellRing} count={reminders.length}>
                <ReminderHistory rows={reminders} />
              </Card>
            )}

            <Card title="Details">
              <Facts
                items={[
                  { label: "Customer", value: customer },
                  { label: "Attention", value: invoice.customerAttention },
                  { label: "Invoice date", value: dateFormat.format(invoice.invoiceDate) },
                  { label: "Due date", value: dateFormat.format(invoice.dueDate) },
                  {
                    label: "From offer",
                    value: invoice.offer && (
                      <Link href={`${c}/offers/${invoice.offer.id}`} className="text-brand hover:underline">
                        {invoice.offer.number}
                      </Link>
                    ),
                  },
                  {
                    label: "From job card",
                    value: invoice.jobCardId && (
                      <Link href={`${c}/workshop/${invoice.jobCardId}`} className="text-brand hover:underline">
                        Open the job card
                      </Link>
                    ),
                  },
                  { label: "Customer reference", value: invoice.reference },
                  { label: "VAT number", value: invoice.customerTaxNumber },
                  { label: "Prepared by", value: invoice.createdByName },
                ]}
              />
            </Card>
            <RecordHistory slug={slug} entity="Invoice" id={invoiceId} />
          </>
        }
      >
        <Card title={invoice.subject || "Lines"} flush>
          <div className="relative overflow-x-auto">
            <table className={table.table}>
              <thead>
                <tr>
                  <th scope="col" className={table.th}>Description</th>
                  <th scope="col" className={table.thNum}>Qty</th>
                  <th scope="col" className={table.thNum}>Unit price</th>
                  <th scope="col" className={table.thNum}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((l) => (
                  <tr key={l.id} className="border-b border-border last:border-b-0">
                    <td className={`${table.td} py-2.5`}>
                      <span className="block font-medium text-foreground">{l.title}</span>
                      {l.description && <span className="block whitespace-pre-line text-xs text-muted">{l.description}</span>}
                    </td>
                    <td className={table.tdNum}>{l.quantity}</td>
                    <td className={`${table.tdNum} whitespace-nowrap`}>
                      {money(l.unitPrice)}
                      {l.discountPercent > 0 && <span className="block text-xs text-muted">−{l.discountPercent}%</span>}
                    </td>
                    <td className={`${table.tdNum} whitespace-nowrap font-medium text-foreground`}>{money(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ml-auto grid max-w-xs gap-1.5 border-t border-border px-4 py-3 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-muted">Total excl. VAT</dt>
              <dd className="sounding text-foreground">{money(invoice.totalHT)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{invoice.applyVat ? `VAT ${VAT_RATE * 100}%` : "VAT"}</dt>
              <dd className="sounding text-foreground">{invoice.applyVat ? money(invoice.vatAmount) : "Exempt"}</dd>
            </div>
            {invoice.applyVat && invoice.lbpRate ? (
              <div className="flex justify-between text-xs">
                <dt className="text-subtle">VAT in LBP</dt>
                <dd className="sounding text-subtle">{Math.round(invoice.vatAmount * invoice.lbpRate).toLocaleString("en-US")} LBP</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-border pt-1.5 text-[14px] font-semibold text-foreground">
              <dt>Total</dt>
              <dd className="sounding">{money(invoice.totalTTC)}</dd>
            </div>
          </dl>
        </Card>

        {invoice.status !== "CANCELLED" && (
          <Card title="Payments and credit notes" count={receipts.length + notes.length} flush>
            {receipts.length + notes.length === 0 ? (
              <p className="px-4 py-5 text-[13px] text-muted">{canReceive ? "Nothing received yet. Use Receive payment when the customer pays." : "Nothing received yet."}</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className={table.table}>
                  <thead>
                    <tr>
                      <th scope="col" className={table.th}>Document</th>
                      <th scope="col" className={table.th}>Date</th>
                      <th scope="col" className={table.th}>Details</th>
                      <th scope="col" className={table.thNum}>Amount</th>
                      <th scope="col" className={`${table.th} w-10`}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((r) => (
                      <tr key={r.id} className={`border-b border-border last:border-b-0 ${r.status === "CANCELLED" ? "text-muted" : ""}`}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <span className="font-medium text-foreground">{r.number}</span>
                          {r.status === "CANCELLED" && <CancelledNote by={r.cancelledByName} reason={r.cancelReason} />}
                        </td>
                        <td className={`${table.td} whitespace-nowrap`}>{dateFormat.format(r.receivedAt)}</td>
                        <td className={`${table.td} text-muted`}>
                          {PAYMENT_METHODS[r.method as keyof typeof PAYMENT_METHODS] ?? r.method} · {r.moneyAccount}
                          {r.reference && ` · ${r.reference}`}
                        </td>
                        <td className={`${table.tdNum} ${r.status === "CANCELLED" ? "line-through" : "font-medium text-success"}`}>{money(r.amount)}</td>
                        <td className={`${table.td} text-right`}>
                          {r.status === "POSTED" && mayCancel && (
                            <CancelButton
                              action={cancelReceipt.bind(null, slug, r.id)}
                              title="Cancel receipt"
                              message={`Receipt ${r.number} of ${money(r.amount)} stays on record as cancelled, a reversing entry is posted today, and the invoice balance goes back up.`}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                    {notes.map((n) => (
                      <tr key={n.id} className="border-b border-border last:border-b-0">
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={`${c}/finance/credit-notes/${n.id}`} className="font-medium text-brand hover:underline">
                            {n.number}
                          </Link>
                        </td>
                        <td className={`${table.td} whitespace-nowrap`}>{dateFormat.format(n.date)}</td>
                        <td className={`${table.td} text-muted`}>
                          Credit note · {n.reason} {n.status === "CANCELLED" && <Badge tone="gray">Cancelled</Badge>}
                        </td>
                        <td className={`${table.tdNum} ${n.status === "CANCELLED" ? "text-muted line-through" : "font-medium text-foreground"}`}>{money(n.totalTTC)}</td>
                        <td />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {balance === 0 && paid + credited > 0 && (
              <p className="flex items-center gap-2 border-t border-border px-4 py-2.5 text-[12.5px] text-success">
                <CheckCircle2 className="size-4" aria-hidden /> Fully settled{invoice.paidAt ? ` on ${dateFormat.format(invoice.paidAt)}` : ""}.
              </p>
            )}
          </Card>
        )}
      </RecordLayout>

      {search.create === "credit" && <CreditNoteDialog slug={slug} closeHref={`${c}/invoices/${invoiceId}`} invoiceId={invoiceId} />}
    </>
  );
}

function RecordSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading invoice" className="animate-pulse">
      <div className="h-3 w-20 rounded bg-surface-3" />
      <div className="mt-3 h-7 w-56 rounded bg-surface-3" />
      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-96 rounded-lg bg-surface-3" />
        <div className="h-64 rounded-lg bg-surface-3" />
      </div>
    </div>
  );
}

export default function InvoicePage({ params, searchParams }: PageProps<"/c/[company]/invoices/[invoiceId]">) {
  return (
    <Suspense fallback={<RecordSkeleton />}>
      <InvoiceDetail params={params} searchParams={searchParams as Promise<{ create?: string }>} />
    </Suspense>
  );
}

/** Reminders recorded on this invoice: when, which stage, by which channel, by whom. */
function ReminderHistory({ rows }: { rows: { id: string; createdAt: Date; userName: string | null; details: string | null }[] }) {
  const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });
  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="text-[11.5px] font-medium text-muted">Already opened to send · {rows.length}</p>
      <ul className="mt-1.5 grid gap-1.5 text-[12.5px]">
        {rows.map((r) => (
          <li key={r.id} className="flex justify-between gap-3">
            <span className="min-w-0 truncate text-foreground">{r.details}</span>
            <span className="shrink-0 text-muted">
              {when.format(r.createdAt)}
              {r.userName ? ` · ${r.userName}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

