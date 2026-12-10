import { Suspense } from "react";
import { SendButton } from "@/components/send-button";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Hammer } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { JobCardDialog, OfferJobsDialog } from "@/components/job-dialogs";
import { ShareOfferButton } from "@/components/share-link";
import { listJobCards } from "@/lib/data/workshop";
import { getOffer, sentLog } from "@/lib/data/sales";
import { LOST_REASONS, OFFER_STATUSES, isLostReason } from "@/lib/offers";
import { COMPANIES, can, canAccessModule, isAdmin } from "@/lib/permissions";
import { deleteOffer } from "@/lib/actions/offers";
import { DeleteButton } from "@/components/delete-button";
import { Modal } from "@/components/modal";
import { round2 } from "@/lib/money";
import { CustomInvoiceForm } from "../../invoices/custom-invoice-form";
import { OfferInvoiceDialog } from "@/components/document-dialogs";
import { Badge, secondaryButton, type Tone } from "@/components/ui";
import { MetricStrip, RecordHeader, type Metric } from "@/components/kit";
import { averageCosts } from "@/lib/costing";
import { companyIdFor } from "@/lib/data/inventory";
import { businessToday } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { OfferEditor } from "../offer-editor";
import { offerEditorData } from "../editor-data";
import { InvoicingPanel } from "./invoicing-panel";
import { OfferToolbar } from "./offer-toolbar";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const STATUS_TONE: Record<string, Tone> = { DRAFT: "gray", SENT: "blue", ACCEPTED: "green", REJECTED: "red" };
/** Days after sending before an offer is worth a follow-up (same as the offers list). */
const FOLLOW_UP = 7;

type Search = { saved?: string; invoiced?: string; invoice?: string; related?: string; job?: string };

async function OfferPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; offerId: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ company, offerId }, { saved, invoiced, invoice, related, job }] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "offers");
  const canWorkshop = canAccessModule(user, slug, "workshop");
  const [offer, data, jobs, costs, followUps] = await Promise.all([getOffer(slug, offerId), offerEditorData(slug), canWorkshop ? listJobCards(slug) : [], companyIdFor(slug).then((id) => averageCosts(id)), sentLog(slug, "Offer", offerId)]);
  if (!offer) notFound();
  const today = businessToday();
  const waitingDays = Math.round((Date.parse(today) - offer.offerDate.getTime()) / 86_400_000);
  const expired = offer.status === "SENT" && iso(offer.validUntil) < today;
  const followUp = offer.status === "SENT" && (expired || waitingDays >= FOLLOW_UP);

  // Estimated profit: parts at their average purchase cost. Labour and services have no recorded
  // cost, so they are shown apart instead of being guessed. An offer-wide discount is spread
  // over the lines in proportion (totalHT / sum of line totals).
  const items = offer.lines.filter((l) => l.kind === "ITEM");
  const linesSum = items.reduce((t, l) => t + l.lineTotal, 0);
  const scale = linesSum > 0 ? offer.totalHT / linesSum : 1;
  const costed = items.filter((l) => l.productId && costs.has(l.productId));
  const partsRevenue = round2(costed.reduce((t, l) => t + l.lineTotal, 0) * scale);
  const partsCost = round2(costed.reduce((t, l) => t + l.quantity * (costs.get(l.productId!) ?? 0), 0));
  const otherRevenue = round2(offer.totalHT - partsRevenue);
  const profit = round2(offer.totalHT - partsCost);
  const margin = offer.totalHT > 0 ? Math.round((profit / offer.totalHT) * 100) : null;
  const invoicedPct = offer.totalTTC > 0 ? Math.min(100, Math.round((offer.invoicedTTC / offer.totalTTC) * 100)) : 0;

  const metrics: Metric[] = [
    { label: "Total", value: formatMoney(offer.totalTTC), hint: `${formatMoney(offer.totalHT)} excl. VAT` },
    {
      label: "Estimated profit",
      value: costed.length ? formatMoney(profit) : "—",
      hint: costed.length
        ? `${margin}% margin · parts cost ${formatMoney(partsCost)}${otherRevenue > 0 ? ` · ${formatMoney(otherRevenue)} labour and services` : ""}`
        : "no purchase cost recorded for these lines yet",
      tone: costed.length && profit < 0 ? "danger" : "default",
    },
    offer.status === "ACCEPTED"
      ? { label: "Invoiced", value: `${invoicedPct}%`, hint: `${formatMoney(offer.invoicedTTC)} of ${formatMoney(offer.totalTTC)}`, href: "#invoicing" }
      : offer.status === "SENT"
        ? {
            label: expired ? "Expired" : "Waiting for an answer",
            value: expired ? dateFormat.format(offer.validUntil) : `${waitingDays} day${waitingDays === 1 ? "" : "s"}`,
            hint: [
              expired ? "worth a call to renew it" : `valid until ${dateFormat.format(offer.validUntil)}`,
              followUps.length ? `followed up ${followUps.length}×, last ${dateFormat.format(followUps[0].createdAt)}` : null,
            ]
              .filter(Boolean)
              .join(" · "),
            tone: expired || waitingDays >= 14 ? "danger" : "default",
          }
        : offer.status === "DRAFT"
          ? { label: "Not sent yet", value: "Draft", hint: `valid until ${dateFormat.format(offer.validUntil)} once sent` }
          : { label: "Declined", value: offer.respondedAt ? dateFormat.format(offer.respondedAt) : "—", hint: [isLostReason(offer.lostReason) ? LOST_REASONS[offer.lostReason] : null, offer.customerNote].filter(Boolean).join(" · ") || "no reason recorded" },
  ];
  const offerJobs = jobs.filter((j) => j.offer?.id === offer.id);
  const here = `/c/${slug}/offers/${offer.id}`;
  const jobsHref = `${here}?related=jobs`;

  return (
    <>
      <RecordHeader
        back={{ href: `/c/${slug}/offers`, label: "Offers" }}
        title={offer.number}
        badges={
          <>
            <Badge tone={STATUS_TONE[offer.status] ?? "gray"}>{OFFER_STATUSES[offer.status]}</Badge>
            {expired && <Badge tone="red">Expired</Badge>}
            {offer.locked && <Badge tone="gray">Locked: invoiced</Badge>}
          </>
        }
        meta={
          <>
            {offer.customerId ? (
              <Link href={`/c/${slug}/customers/${offer.customerId}`} className="text-brand hover:underline">
                {offer.customerName}
              </Link>
            ) : (
              <span>{offer.customerName}</span>
            )}
            {offer.subject && (
              <>
                <span aria-hidden>·</span>
                <span>{offer.subject}</span>
              </>
            )}
            <span aria-hidden>·</span>
            <span>{dateFormat.format(offer.offerDate)}</span>
          </>
        }
        actions={
          <>
            {canWorkshop && (offerJobs.length > 0 || offer.status === "ACCEPTED") && (
              <Link href={jobsHref} scroll={false} className={secondaryButton}>
                <Hammer className="size-4" aria-hidden /> Job cards
                <span className={`rounded px-1.5 text-xs font-semibold ${offerJobs.length ? "bg-brand text-[#fff]" : "bg-surface-2 text-muted"}`}>{offerJobs.length}</span>
              </Link>
            )}
            {offer.status !== "REJECTED" && <ShareOfferButton companySlug={slug} offerId={offer.id} />}
            {followUp ? (
              <SendButton companySlug={slug} kind="followup" id={offer.id} label="Follow up" />
            ) : (
              offer.status !== "REJECTED" && <SendButton companySlug={slug} kind="offer" id={offer.id} />
            )}
            {offer.invoiceCount === 0 && (isAdmin(user) || (offer.status === "DRAFT" && can(user, "deleteDrafts"))) && (
              <DeleteButton
                bordered
                action={deleteOffer.bind(null, slug, offer.id)}
                confirmText={`Delete offer ${offer.number}? It goes to the recycle bin and can be restored.`}
                title="Delete offer"
              />
            )}
            <OfferToolbar companySlug={slug} offerId={offer.id} />
          </>
        }
      />
      <div className="mb-5">
        <MetricStrip metrics={metrics} />
      </div>
      {offer.respondedAt && (
        <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${offer.status === "ACCEPTED" ? "bg-green-50 text-success" : "bg-surface-2 text-navy"}`}>
          {offer.status === "ACCEPTED" ? "Accepted" : "Declined"} online by {offer.respondedName} on {offer.respondedAt.toLocaleDateString("en-GB")}
          {offer.customerNote && <span className="block text-muted">“{offer.customerNote}”</span>}
        </p>
      )}
      {canWorkshop && related === "jobs" && !job && (
        <OfferJobsDialog slug={slug} offer={offer} jobs={offerJobs} closeHref={here} selfHref={jobsHref} />
      )}
      {canWorkshop && related === "jobs" && job && (
        <JobCardDialog
          slug={slug}
          id={job}
          closeHref={jobsHref}
          selfHref={`${jobsHref}&job=${job}`}
          canInvoice={canAccessModule(user, slug, "invoices")}
          invoicing={invoice === "1"}
        />
      )}
      {invoiced && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">
          {invoiced === "1" ? "Invoice created." : `${invoiced} invoices created.`} The offer is now marked as accepted.
        </p>
      )}
      {saved && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">
          {saved === "copy" ? "Copy created as a new draft. Edit and save it." : "Offer saved."}
        </p>
      )}
      {canAccessModule(user, slug, "invoices") && (
        <>
          <div id="invoicing" className="scroll-mt-4">
            <InvoicingPanel companySlug={slug} offer={offer} />
          </div>
          {invoice === "lines" && offer.status !== "REJECTED" && <OfferInvoiceDialog slug={slug} offer={offer} closeHref={`/c/${slug}/offers/${offer.id}`} />}
          {invoice === "custom" && (
            <Modal title={`Custom invoice for ${offer.number}`} closeHref={`/c/${slug}/offers/${offer.id}`} size="md">
              <CustomInvoiceForm
                key={crypto.randomUUID()}
                companySlug={slug}
                returnTo="offer"
                offers={[
                  {
                    id: offer.id,
                    number: offer.number,
                    customerName: offer.customerName,
                    subject: offer.subject,
                    totalHT: offer.totalHT,
                    totalTTC: offer.totalTTC,
                    remaining: round2(offer.totalTTC - offer.invoicedTTC),
                  },
                ]}
              />
            </Modal>
          )}
        </>
      )}
      {/* New key per render so the editor always shows what was just saved. */}
      <OfferEditor
        key={crypto.randomUUID()}
        companySlug={slug}
        companyName={data.company.legalName || COMPANIES[slug].name}
        catalogue={data.catalogue}
        customers={data.customers}
        vessels={data.vessels}
        clauses={data.clauses}
        defaultIntro={data.defaultIntro}
        defaultTerms={data.defaultTerms}
        offer={{
          ...offer,
          offerDate: iso(offer.offerDate),
          validUntil: iso(offer.validUntil),
        }}
        costs={Object.fromEntries(costs)}
      />
    </>
  );
}

export default function OfferDetailPage({ params, searchParams }: PageProps<"/c/[company]/offers/[offerId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <OfferPage params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
