import { Suspense } from "react";
import { Plus, ScrollText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Modal } from "@/components/modal";
import { ClauseLibrary } from "./clause-library";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { LIST_PAGE_SIZE, OFFER_SORTS, OFFER_VIEWS, offerPage, type OfferSort, type OfferView } from "@/lib/data/lists";
import { listOffers } from "@/lib/data/sales";
import { winRate } from "@/lib/dashboard/compute";
import { businessToday } from "@/lib/dates";
import { Pager, pageFrom } from "@/components/pager";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES, can, canAccessModule, isAdmin } from "@/lib/permissions";
import { PageHeader, ButtonLink, SearchBar, secondaryButton } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, SortHeader, ViewTab, table } from "@/components/kit";
import { deleteOffer } from "@/lib/actions/offers";
import { DeleteButton } from "@/components/delete-button";
import { OfferDialog } from "@/components/document-dialogs";
import { SendButton } from "@/components/send-button";
import { withParams } from "@/lib/url";
import { OpenRow } from "@/components/open-row";
import { StatusSelect } from "./status-select";
import { LOST_REASONS, isLostReason } from "@/lib/offers";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const VIEW_LABEL: Record<OfferView, string> = { all: "All", draft: "Drafts", waiting: "Waiting for an answer", expired: "Expired", accepted: "Accepted", rejected: "Rejected" };
/** Days after sending before an offer is worth a follow-up call, and when it gets urgent. */
const FOLLOW_UP = 7;
const URGENT = 14;
const days = (from: Date, today: string) => Math.round((Date.parse(today) - from.getTime()) / 86_400_000);

type Search = { q?: string; clauses?: string; view?: string; invoice?: string; page?: string; show?: string; sort?: string };

async function OffersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, { q = "", clauses, view, invoice, page: pageParam, show: showParam, sort: sortParam }] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "offers");
  const mayDelete = (status: string) => isAdmin(user) || (status === "DRAFT" && can(user, "deleteDrafts"));
  const page = pageFrom(pageParam);
  const today = businessToday();
  // ?show= picks the saved view (?view= already opens an offer in a pop-up).
  const show: OfferView = OFFER_VIEWS.includes(showParam as OfferView) ? (showParam as OfferView) : "all";
  const sort: OfferSort = OFFER_SORTS.includes(sortParam as OfferSort) ? (sortParam as OfferSort) : "date";
  const [list, all] = await Promise.all([offerPage(slug, q, page, show, sort, today), listOffers(slug)]);
  const offers = list.rows;
  const base = `/c/${slug}/offers`;
  const listParams = { q: q || null, show: show === "all" ? null : show, sort: sort === "date" ? null : sort };
  const here = withParams(base, { ...listParams, page: page > 1 ? String(page) : null });
  const sortHref = (k: OfferSort) => withParams(base, { ...listParams, sort: k === "date" ? null : k });

  // Figures over all the company's offers.
  const waiting = all.filter((o) => o.status === "SENT" && o.validUntil.toISOString().slice(0, 10) >= today);
  const needFollowUp = waiting.filter((o) => days(o.offerDate, today) >= FOLLOW_UP).length;
  const year = today.slice(0, 4);
  const wonYear = all.filter((o) => o.status === "ACCEPTED" && o.offerDate.toISOString().startsWith(year));
  const win = winRate(all, today);
  const drafts = all.filter((o) => o.status === "DRAFT");
  // Why offers were lost in the last 12 months (Odoo-style lost reasons), biggest first.
  const yearAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 365 * 86_400_000);
  const lost = all.filter((o) => o.status === "REJECTED" && o.offerDate >= yearAgo);
  const byReason = [...Object.keys(LOST_REASONS), ""]
    .map((r) => {
      const rows = lost.filter((o) => (isLostReason(o.lostReason) ? o.lostReason : "") === r);
      return { reason: r ? LOST_REASONS[r as keyof typeof LOST_REASONS] : "No reason recorded", count: rows.length, value: round2(rows.reduce((t, o) => t + o.totalTTC, 0)) };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.value - a.value);
  const maxLost = Math.max(1, ...byReason.map((r) => r.value));

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Offers"
        description="Quotations to customers. Offers sent more than a week ago without an answer are flagged for a follow-up."
        action={
          <>
            <Link href={`${base}?clauses=1`} scroll={false} className={secondaryButton}>
              <ScrollText className="size-4" aria-hidden /> Standard clauses
            </Link>
            <ButtonLink icon={Plus} href={`${base}/new`}>
              New offer
            </ButtonLink>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <MetricStrip
          metrics={[
            {
              label: "Waiting for an answer",
              value: formatMoney(round2(waiting.reduce((s, o) => s + o.totalTTC, 0))),
              hint: `${waiting.length} offer${waiting.length === 1 ? "" : "s"}${needFollowUp ? ` · ${needFollowUp} to follow up` : ""}`,
              href: withParams(base, { show: "waiting", sort: "valid" }),
            },
            { label: `Won in ${year}`, value: formatMoney(round2(wonYear.reduce((s, o) => s + o.totalTTC, 0))), hint: `${wonYear.length} accepted`, href: withParams(base, { show: "accepted" }) },
            { label: "Win rate", value: win ? `${win.rate}%` : "—", hint: win ? `of ${win.decided} decided in 90 days` : "no answers in 90 days" },
            { label: "Drafts", value: String(drafts.length), hint: drafts.length ? "not sent yet" : "nothing waiting to send", href: withParams(base, { show: "draft" }) },
          ]}
        />

        {show === "rejected" && lost.length > 0 && (
          <section className="rounded-lg border border-border bg-surface p-4 shadow-card" aria-labelledby="lost-title">
            <h2 id="lost-title" className="text-[13px] font-semibold text-foreground">
              Why offers were lost <span className="font-normal text-muted">· last 12 months · {lost.length} offer{lost.length === 1 ? "" : "s"}, {formatMoney(round2(lost.reduce((t, o) => t + o.totalTTC, 0)))}</span>
            </h2>
            <ul className="mt-3 grid gap-2">
              {byReason.map((r) => (
                <li key={r.reason} className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-3 text-[12.5px]">
                  <span className="truncate text-foreground">{r.reason}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                    <span className="block h-full rounded-full bg-series-1" style={{ width: `${(r.value / maxLost) * 100}%` }} />
                  </span>
                  <span className="sounding whitespace-nowrap text-muted">
                    {r.count} · {formatMoney(r.value)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <IndexFrame
          views={OFFER_VIEWS.map((v) => (
            <ViewTab
              key={v}
              href={withParams(base, { q: q || null, show: v === "all" ? null : v, sort: v === "waiting" ? "valid" : sort === "date" ? null : sort })}
              active={show === v}
              label={VIEW_LABEL[v]}
              count={list.viewCounts[v]}
              tone={v === "waiting" ? "amber" : v === "expired" ? "red" : undefined}
            />
          ))}
          toolbar={<SearchBar action={base} defaultValue={q} placeholder="Number, customer or subject" keep={{ show: listParams.show ?? undefined, sort: listParams.sort ?? undefined }} />}
          footer={list.total > LIST_PAGE_SIZE ? <Pager href={here} page={page} pageSize={LIST_PAGE_SIZE} total={list.total} /> : undefined}
        >
          {offers.length === 0 ? (
            <p className="px-4 py-12 text-center text-[13px] text-muted">
              {q
                ? `No offers match "${q}" here.`
                : show === "waiting"
                  ? "No offer is waiting for an answer."
                  : show === "expired"
                    ? "No expired offers: every sent offer got an answer or is still valid."
                    : show === "all"
                      ? "No offers yet. Use New offer to write the first one."
                      : `No ${VIEW_LABEL[show].toLowerCase()} offers.`}
            </p>
          ) : (
            <>
              <table className={`${table.table} max-md:hidden`}>
                <thead>
                  <tr>
                    <SortHeader label="Offer" href={sortHref("date")} active={sort === "date"} dir="desc" />
                    <SortHeader label="Customer" href={sortHref("customer")} active={sort === "customer"} />
                    <th scope="col" className={table.th}>Status</th>
                    <SortHeader label="Answer" href={sortHref("valid")} active={sort === "valid"} />
                    <SortHeader label="Total" href={sortHref("amount")} active={sort === "amount"} dir="desc" numeric />
                    <th scope="col" className={`${table.th} w-44`}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {offers.map((o) => {
                    const valid = o.validUntil.toISOString().slice(0, 10);
                    const waitingDays = days(o.offerDate, today);
                    const expired = o.status === "SENT" && valid < today;
                    const left = days(new Date(`${today}T00:00:00Z`), valid);
                    const followUp = o.status === "SENT" && !expired && waitingDays >= FOLLOW_UP;
                    const invoicedPct = o.totalTTC > 0 ? Math.min(100, Math.round((o.invoicedTTC / o.totalTTC) * 100)) : 0;
                    return (
                      <OpenRow key={o.id} href={withParams(here, { view: o.id })} className={table.tr}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={`${base}/${o.id}`} className="font-medium text-foreground hover:underline">
                            {o.number}
                          </Link>
                          <span className="block text-xs text-muted">{dateFormat.format(o.offerDate)}</span>
                        </td>
                        <td className={`${table.td} max-w-[300px]`}>
                          <span className="block truncate text-foreground">{o.customerName}</span>
                          {o.subject && <span className="block truncate text-xs text-muted">{o.subject}</span>}
                        </td>
                        <td className={table.td}>
                          <StatusSelect companySlug={slug} offerId={o.id} status={o.status} />
                        </td>
                        <td className={`${table.td} whitespace-nowrap text-[12.5px]`}>
                          {o.status === "SENT" ? (
                            expired ? (
                              <span className="font-medium text-danger">Expired {dateFormat.format(o.validUntil)}</span>
                            ) : (
                              <>
                                <span className={waitingDays >= URGENT ? "font-medium text-danger" : followUp ? "font-medium text-amber-700" : "text-foreground"}>
                                  Waiting {waitingDays} day{waitingDays === 1 ? "" : "s"}
                                </span>
                                <span className="block text-xs text-muted">{left === 0 ? "expires today" : `valid ${left} more day${left === 1 ? "" : "s"}`}</span>
                              </>
                            )
                          ) : o.status === "ACCEPTED" ? (
                            <>
                              <span className="text-foreground">{invoicedPct >= 100 ? "Fully invoiced" : invoicedPct > 0 ? `${invoicedPct}% invoiced` : "Not invoiced yet"}</span>
                              <span className="mt-1 block h-1 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                                <span className="block h-full bg-success" style={{ width: `${invoicedPct}%` }} />
                              </span>
                            </>
                          ) : o.status === "REJECTED" ? (
                            <span className="text-muted">{isLostReason(o.lostReason) ? LOST_REASONS[o.lostReason] : "No reason recorded"}</span>
                          ) : o.status === "DRAFT" ? (
                            <span className="text-muted">Not sent</span>
                          ) : (
                            <span className="text-subtle">—</span>
                          )}
                        </td>
                        <td className={`${table.tdNum} font-medium text-foreground`}>{formatMoney(o.totalTTC)}</td>
                        <td className={`${table.td} text-right`}>
                          <span className="inline-flex items-center justify-end gap-1">
                            {(followUp || expired) && <SendButton companySlug={slug} kind="followup" id={o.id} label="Follow up" small />}
                            {/* Offers with invoices (even cancelled ones) can't be deleted. */}
                            {!followUp && !expired && o.invoiceCount === 0 && mayDelete(o.status) && (
                              <DeleteButton
                                action={deleteOffer.bind(null, slug, o.id)}
                                confirmText={`Delete offer ${o.number} for ${o.customerName}? It goes to the recycle bin and can be restored.`}
                                title="Delete offer"
                              />
                            )}
                            <PeekButton href={`${base}/${o.id}`} label={o.number} />
                          </span>
                        </td>
                      </OpenRow>
                    );
                  })}
                </tbody>
              </table>

              <ul className="divide-y divide-border md:hidden">
                {offers.map((o) => {
                  const expired = o.status === "SENT" && o.validUntil.toISOString().slice(0, 10) < today;
                  const waitingDays = days(o.offerDate, today);
                  return (
                    <li key={o.id}>
                      <Link href={`${base}/${o.id}`} data-nav-row className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-foreground">{o.customerName}</span>
                          <span className="block truncate text-xs text-muted">
                            {o.number}
                            {o.status === "SENT" && (expired ? <span className="text-danger"> · expired</span> : ` · waiting ${waitingDays} days`)}
                          </span>
                        </span>
                        <span className="sounding shrink-0 text-[13px] font-medium text-foreground">{formatMoney(o.totalTTC)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </IndexFrame>
      </div>

      {view && (
        <OfferDialog slug={slug} id={view} closeHref={here} selfHref={withParams(here, { view })} invoicing={invoice === "1"} canInvoice={canAccessModule(user, slug, "invoices")} />
      )}

      {clauses && (
        <Modal title="Standard clauses" closeHref={base} size="lg">
          <ClauseLibrary
            companySlug={slug}
            clauses={await prisma.offerClause.findMany({ where: { company: { slug } }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, text: true } })}
          />
        </Modal>
      )}
    </>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading offers" className="animate-pulse">
      <div className="h-7 w-40 rounded bg-surface-3" />
      <div className="mt-6 h-[78px] rounded-lg bg-surface-3" />
      <div className="mt-5 h-96 rounded-lg bg-surface-3" />
    </div>
  );
}

export default function OffersPage({ params, searchParams }: PageProps<"/c/[company]/offers">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <OffersContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
