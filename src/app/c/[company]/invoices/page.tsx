import { Suspense } from "react";
import { Coins, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { currentLbpRate } from "@/lib/lbp-rate";
import { canSetRate, formatRate } from "@/lib/pos";
import { LbpRateForm } from "./lbp-rate-form";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listJobCards } from "@/lib/data/workshop";
import { companyIdFor, getCatalogue } from "@/lib/data/inventory";
import { getInvoice, listCustomers, listOffers } from "@/lib/data/sales";
import { INVOICE_SORTS, INVOICE_VIEWS, LIST_PAGE_SIZE, invoicePage, invoiceSummary, receiptSummary, type InvoiceSort, type InvoiceView } from "@/lib/data/lists";
import { Pager, pageFrom } from "@/components/pager";
import { withParams } from "@/lib/url";
import { vesselOptions } from "@/lib/data/vessels";
import { VAT_RATE, formatMoney, round2 } from "@/lib/money";
import { InvoiceDialog } from "@/components/document-dialogs";
import { Modal } from "@/components/modal";
import { OpenRow } from "@/components/open-row";
import { RowSelection, SelectAllBox, SelectBox } from "@/components/row-selection";
import { IndexFrame, MetricStrip, PeekButton, SortHeader, ViewTab, table } from "@/components/kit";
import { INVOICE_STATUSES } from "@/lib/offers";
import { InvoiceBulkBar } from "./bulk-bar";
import { COMPANIES, canAccessModule, type CompanySlug } from "@/lib/permissions";
import { PageHeader, ButtonLink, SearchBar, secondaryButton } from "@/components/ui";
import { CustomInvoiceForm } from "./custom-invoice-form";
import { JobInvoicePicker } from "./job-invoice-picker";
import { StandaloneInvoiceForm, type InvoiceCopy } from "./standalone-invoice-form";
import { LinkTabs } from "../finance/finance-ui";
import { InvoiceStatusBadge } from "./status-badge";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const VIEW_LABEL: Record<InvoiceView, string> = { all: "All", unpaid: "Unpaid", overdue: "Overdue", paid: "Paid", cancelled: "Cancelled" };
const daysLate = (due: Date, today: string) => Math.max(0, Math.round((Date.parse(today) - due.getTime()) / 86_400_000));
/** The original invoice as a starting point for a new one (Duplicate). Discounts are folded into the unit price. */
async function invoiceCopy(slug: CompanySlug, id: string, catalogue: { id: string; type: string }[]): Promise<InvoiceCopy | undefined> {
  const inv = await getInvoice(slug, id);
  if (!inv) return undefined;
  const kindOf = new Map(catalogue.map((c) => [c.id, c.type]));
  return {
    number: inv.number,
    customerId: inv.customerId,
    customerName: inv.customerName,
    customerAddress: inv.customerAddress ?? "",
    customerTaxNumber: inv.customerTaxNumber ?? "",
    subject: inv.subject ?? "",
    reference: inv.reference ?? "",
    notes: inv.notes ?? "",
    applyVat: inv.applyVat,
    dueDays: Math.max(0, Math.round((inv.dueDate.getTime() - inv.invoiceDate.getTime()) / 86_400_000)),
    lines: inv.lines.map((l) => ({
      key: l.id,
      // Products no longer in the catalogue come back empty, so the line asks to be picked again.
      productId: l.productId && kindOf.has(l.productId) ? l.productId : null,
      kind: kindOf.get(l.productId ?? "") === "SERVICE" ? ("SERVICE" as const) : ("PART" as const),
      title: l.title,
      quantity: String(l.quantity),
      unitPrice: String(round2(l.unitPrice * (1 - l.discountPercent / 100))),
      billable: true,
    })),
  };
}

type Search = { q?: string; new?: string; copy?: string; rate?: string; rateSaved?: string; view?: string; page?: string; show?: string; sort?: string };

async function InvoicesContent({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ company }, { q = "", new: creating, copy, rate: editingRate, rateSaved, view, page: pageParam, show: showParam, sort: sortParam }] = await Promise.all([params, searchParams]);
  // ?show= picks the saved view (?view= already opens an invoice in a pop-up).
  const show: InvoiceView = INVOICE_VIEWS.includes(showParam as InvoiceView) ? (showParam as InvoiceView) : "all";
  const sort: InvoiceSort = INVOICE_SORTS.includes(sortParam as InvoiceSort) ? (sortParam as InvoiceSort) : "date";
  const { user, slug } = await requireModule(company, "invoices");
  const lbpRate = await currentLbpRate(prisma, await companyIdFor(slug));
  const mayRate = canSetRate(user.role);
  const page = pageFrom(pageParam);
  const today = businessToday();
  const custom = creating === "custom";
  const fromJob = creating === "job";
  const [list, summary, received, offers, customers, vessels, catalogue, jobs] = await Promise.all([
    invoicePage(slug, q, page, show, sort, today),
    invoiceSummary(slug, today),
    receiptSummary(slug, today.slice(0, 7)),
    creating && !custom && !fromJob ? listOffers(slug) : [],
    custom ? listCustomers() : [],
    custom ? vesselOptions() : [],
    custom ? getCatalogue() : [],
    fromJob ? listJobCards(slug) : [],
  ]);
  const invoices = list.rows;
  const base = `/c/${slug}/invoices`;
  // This list's address (search, view, sort and page), kept when a row's pop-up opens and closes.
  const listParams = { q: q || null, show: show === "all" ? null : show, sort: sort === "date" ? null : sort };
  const here = withParams(base, { ...listParams, page: page > 1 ? String(page) : null });
  const sortHref = (k: InvoiceSort) => withParams(base, { ...listParams, sort: k === "date" ? null : k });
  const canMoney = canAccessModule(user, slug, "accounting");

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Invoices"
        description={`${summary.issued} issued · from an offer, a job card, or with any lines. Tick invoices to print, send, remind or export several at once.`}
        action={
          <>
            {mayRate ? (
              <Link href={`${base}?rate=1`} scroll={false} className={secondaryButton} title="Rate used to print the VAT in LBP on new invoices">
                <Coins className="size-4" aria-hidden /> {lbpRate ? formatRate(lbpRate) : "Set LBP rate"}
              </Link>
            ) : (
              lbpRate && (
                <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted">
                  <Coins className="size-4" aria-hidden /> {formatRate(lbpRate)}
                </span>
              )
            )}
            <ButtonLink icon={Plus} href={`${base}?new=1`}>New invoice</ButtonLink>
          </>
        }
      />
      {rateSaved && lbpRate && (
        <p role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[13px] text-success">
          Rate saved: {formatRate(lbpRate)}. New invoices print their VAT in LBP at this rate.
        </p>
      )}
      {!lbpRate && (
        <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          No LBP rate yet: invoices can&apos;t show their VAT in Lebanese pounds. {mayRate ? "Set it with the rate button above." : "Ask a manager or the accountant to set it."}
        </p>
      )}
      {editingRate && mayRate && (
        <Modal title="LBP exchange rate" closeHref={base} size="md">
          <LbpRateForm key={crypto.randomUUID()} companySlug={slug} current={lbpRate} />
        </Modal>
      )}

      {creating && (
        <Modal title={custom && copy ? "Duplicate invoice" : "New invoice"} closeHref={base} size={custom ? "xl" : "md"}>
          <div className="mb-4">
            <LinkTabs
              active={custom ? "custom" : fromJob ? "job" : "offer"}
              tabs={[
                { key: "offer", label: "From an offer", href: `${base}?new=offer` },
                { key: "job", label: "From a job card", href: `${base}?new=job` },
                { key: "custom", label: "Custom invoice", href: `${base}?new=custom` },
              ]}
            />
          </div>
          {custom ? (
            <StandaloneInvoiceForm
              key={crypto.randomUUID()}
              companySlug={slug}
              customers={customers.map((c) => ({ id: c.id, name: c.name }))}
              vessels={vessels}
              catalogue={catalogue.filter((c) => c.active).map((c) => ({ id: c.id, code: c.code, name: c.name, type: c.type, priceHT: c.priceHT }))}
              initial={copy ? await invoiceCopy(slug, copy, catalogue.filter((c) => c.active)) : undefined}
            />
          ) : fromJob ? (
            <JobInvoicePicker
              companySlug={slug}
              jobs={jobs
                .filter((j) => j.status !== "CANCELLED" && j.toInvoiceHT > 0)
                .map((j) => ({
                  id: j.id,
                  number: j.number,
                  customerName: j.customerName,
                  amount: `${formatMoney(j.toInvoiceHT)} excl. VAT · ${formatMoney(round2(j.toInvoiceHT * (j.applyVat ? 1 + VAT_RATE : 1)))} to pay`,
                }))}
            />
          ) : (
          <CustomInvoiceForm
            key={crypto.randomUUID()}
            companySlug={slug}
            returnTo="invoice"
            offers={offers
              .filter((o) => o.status !== "REJECTED" && round2(o.totalTTC - o.invoicedTTC) > 0)
              .map((o) => ({
                id: o.id,
                number: o.number,
                customerName: o.customerName,
                subject: o.subject,
                totalHT: o.totalHT,
                totalTTC: o.totalTTC,
                remaining: round2(o.totalTTC - o.invoicedTTC),
              }))}
          />
          )}
        </Modal>
      )}

      {view && <InvoiceDialog slug={slug} id={view} closeHref={here} canReceive={canAccessModule(user, slug, "accounting")} canOpen />}

      <div className="flex flex-col gap-5">
        <MetricStrip
          metrics={[
            { label: "Still to collect", value: formatMoney(summary.openSum), hint: `${summary.openCount} unpaid invoice${summary.openCount === 1 ? "" : "s"}`, href: withParams(base, { show: "unpaid" }) },
            {
              label: "Overdue",
              value: formatMoney(summary.overdueSum),
              hint: summary.overdueCount ? `${summary.overdueCount} past the due date` : "nothing overdue",
              tone: summary.overdueCount ? "danger" : "default",
              href: withParams(base, { show: "overdue", sort: "due" }),
            },
            { label: "Collected this month", value: formatMoney(received.thisMonth), hint: "posted receipts", href: canMoney ? `/c/${slug}/finance/receipts` : undefined },
          ]}
        />

        <RowSelection ids={invoices.map((i) => i.id)}>
          <IndexFrame
            views={INVOICE_VIEWS.map((v) => (
              <ViewTab
                key={v}
                href={withParams(base, { q: q || null, show: v === "all" ? null : v, sort: v === "overdue" ? "due" : sort === "date" ? null : sort })}
                active={show === v}
                label={VIEW_LABEL[v]}
                count={list.viewCounts[v]}
                tone={v === "overdue" ? "red" : v === "unpaid" ? "amber" : undefined}
              />
            ))}
            toolbar={<SearchBar action={base} defaultValue={q} placeholder="Number, customer or offer" keep={{ show: listParams.show ?? undefined, sort: listParams.sort ?? undefined }} />}
            footer={list.total > LIST_PAGE_SIZE ? <Pager href={here} page={page} pageSize={LIST_PAGE_SIZE} total={list.total} /> : undefined}
          >
            {invoices.length === 0 ? (
              <p className="px-4 py-12 text-center text-[13px] text-muted">
                {q
                  ? `No ${show === "all" ? "" : VIEW_LABEL[show].toLowerCase() + " "}invoices match "${q}".`
                  : show === "overdue"
                    ? "Nothing overdue. Every unpaid invoice is still within its terms."
                    : show === "all"
                      ? "No invoices yet. Create one from an offer, a job card, or with any lines."
                      : `No ${VIEW_LABEL[show].toLowerCase()} invoices.`}
              </p>
            ) : (
              <>
                <table className={`${table.table} max-md:hidden`}>
                  <thead>
                    <tr>
                      <th scope="col" className={`${table.th} w-10`}>
                        <SelectAllBox label="Select all invoices on this page" />
                      </th>
                      <SortHeader label="Invoice" href={sortHref("date")} active={sort === "date"} dir="desc" />
                      <SortHeader label="Customer" href={sortHref("customer")} active={sort === "customer"} />
                      <SortHeader label="Due" href={sortHref("due")} active={sort === "due"} />
                      <th scope="col" className={table.th}>Status</th>
                      <th scope="col" className={`${table.th} max-xl:hidden`}>Offer</th>
                      <SortHeader label="Total" href={sortHref("amount")} active={sort === "amount"} dir="desc" numeric />
                      <th scope="col" className={table.thNum}>Still to pay</th>
                      <th scope="col" className={`${table.th} w-10`}>
                        <span className="sr-only">Preview</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((i) => {
                      const late = i.status === "ISSUED" ? daysLate(i.dueDate, today) : 0;
                      return (
                        <OpenRow key={i.id} selectId={i.id} href={withParams(here, { view: i.id })} className={`${table.tr} ${i.status === "CANCELLED" ? "text-muted" : ""}`}>
                          <td className={table.td}>
                            <SelectBox id={i.id} label={i.number} />
                          </td>
                          <td className={`${table.td} whitespace-nowrap`}>
                            <Link href={`${base}/${i.id}`} className="font-medium text-foreground hover:underline">
                              {i.number}
                            </Link>
                            <span className="block text-xs text-muted">{dateFormat.format(i.invoiceDate)}</span>
                          </td>
                          <td className={`${table.td} max-w-[260px]`}>
                            <span className="block truncate text-foreground">{i.customerName}</span>
                          </td>
                          <td className={`${table.td} whitespace-nowrap`}>
                            <span className={late > 0 ? "text-danger" : "text-muted"}>{dateFormat.format(i.dueDate)}</span>
                            {late > 0 && <span className="block text-xs font-medium text-danger">{late} days late</span>}
                          </td>
                          <td className={table.td}>
                            <InvoiceStatusBadge status={i.status} dueDate={i.dueDate} partial={i.settled > 0} />
                          </td>
                          <td className={`${table.td} max-xl:hidden`}>
                            {i.offer ? (
                              <Link href={`/c/${slug}/offers/${i.offer.id}`} className="text-xs text-muted hover:underline">
                                {i.offer.number}
                              </Link>
                            ) : (
                              <span className="text-subtle">—</span>
                            )}
                          </td>
                          <td className={table.tdNum}>{formatMoney(i.totalTTC)}</td>
                          <td className={`${table.tdNum} ${i.balance > 0 ? (late > 0 ? "font-medium text-danger" : "font-medium text-foreground") : "text-subtle"}`}>
                            {i.status === "CANCELLED" || i.balance <= 0 ? "—" : formatMoney(i.balance)}
                            {i.status !== "CANCELLED" && i.settled > 0 && i.balance > 0 && (
                              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                                <span className="block h-full bg-success" style={{ width: `${Math.min(100, (i.settled / i.totalTTC) * 100)}%` }} />
                              </span>
                            )}
                          </td>
                          <td className={table.td}>
                            <PeekButton href={`${base}/${i.id}`} label={i.number} />
                          </td>
                        </OpenRow>
                      );
                    })}
                  </tbody>
                </table>

                <ul className="divide-y divide-border md:hidden">
                  {invoices.map((i) => {
                    const late = i.status === "ISSUED" ? daysLate(i.dueDate, today) : 0;
                    return (
                      <li key={i.id}>
                        <Link href={`${base}/${i.id}`} data-nav-row className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-foreground">{i.customerName}</span>
                            <span className="block text-xs text-muted">
                              {i.number} · {late > 0 ? <span className="text-danger">{late} days late</span> : `due ${dateFormat.format(i.dueDate)}`}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span className="sounding text-[13px] font-medium text-foreground">{formatMoney(i.balance > 0 ? i.balance : i.totalTTC)}</span>
                            <InvoiceStatusBadge status={i.status} dueDate={i.dueDate} partial={i.settled > 0} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </IndexFrame>
          <InvoiceBulkBar
            companySlug={slug}
            invoices={invoices.map((i) => ({
              id: i.id,
              number: i.number,
              customerName: i.customerName,
              invoiceDate: i.invoiceDate.toISOString().slice(0, 10),
              dueDate: i.dueDate.toISOString().slice(0, 10),
              status: INVOICE_STATUSES[i.status],
              totalTTC: i.totalTTC,
              balance: i.status === "CANCELLED" ? 0 : i.balance,
              daysLate: i.status === "ISSUED" ? daysLate(i.dueDate, today) : 0,
            }))}
          />
        </RowSelection>
      </div>
    </>
  );
}

export default function InvoicesPage({ params, searchParams }: PageProps<"/c/[company]/invoices">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading invoices…</p>}>
      <InvoicesContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
