import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, ReceiptText, ShieldPlus } from "lucide-react";
import { NewWarrantyDialog } from "@/components/create-dialogs";
import { requireModule } from "@/lib/auth";
import { dayFormat } from "@/lib/dates";
import { getCatalogue } from "@/lib/data/inventory";
import { averageCosts } from "@/lib/costing";
import { companyIdFor } from "@/lib/data/inventory";
import { jobProfit } from "@/lib/data/profit";
import { getCompanyProfile, listCustomers } from "@/lib/data/sales";
import { vesselOptions } from "@/lib/data/vessels";
import { JOB_STATUS, JOB_TONE, getJobCard, isActiveJob, listJobCards } from "@/lib/data/workshop";
import { stockOnHand } from "@/lib/data/inventory";
import { partsShortage } from "@/lib/dashboard/compute";
import { businessToday, isoDay } from "@/lib/dates";
import { Card, Facts, MetricStrip, RecordHeader } from "@/components/kit";
import { AlertTriangle, Anchor, Info, Receipt } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { canAccessModule } from "@/lib/permissions";
import { Badge, cardClass, primaryButton, secondaryButton, tdClass, thClass } from "@/components/ui";
import { JobCardForm } from "../job-card-form";
import { JobActions } from "./job-actions";
import { JobInvoiceDialog } from "@/components/job-dialogs";

const KIND = { PART: "Part", LABOR: "Labour", SERVICE: "Service" } as const;

async function JobDetail({ params, searchParams }: { params: Promise<{ company: string; jobId: string }>; searchParams: Promise<{ saved?: string; invoice?: string; create?: string }> }) {
  const [{ company, jobId }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "workshop");
  const job = await getJobCard(slug, jobId);
  if (!job) notFound();
  const base = `/c/${slug}/workshop/${job.id}`;
  const editable = isActiveJob(job.status);
  const todayIso = businessToday();
  const late = editable && !!job.dueDate && isoDay(job.dueDate) < todayIso;
  // Parts on this job that the shelf can't cover, once jobs due earlier have taken theirs.
  const [allJobs, stock] = editable ? await Promise.all([listJobCards(slug), stockOnHand(slug)]) : [[], {}];
  const missing = editable
    ? (partsShortage(
        allJobs
          .filter((j) => isActiveJob(j.status))
          .map((j) => ({ id: j.id, dueDate: j.dueDate, openedAt: j.openedAt, parts: j.lines.filter((l) => l.kind === "PART" && l.productId).map((l) => ({ productId: l.productId!, title: l.title, quantity: l.quantity })) })),
        stock,
      ).get(job.id) ?? [])
    : [];
  const hours = job.lines.filter((l) => l.kind === "LABOR").reduce((n, l) => n + l.quantity, 0);
  const partsTotal = job.lines.filter((l) => l.kind === "PART").reduce((n, l) => n + l.lineTotal, 0);
  const canInvoice = canAccessModule(user, slug, "invoices");
  const [vessels, customers, catalogue] = editable ? await Promise.all([vesselOptions(), listCustomers(), getCatalogue()]) : [[], [], []];
  // Profit is for managers and accountants, not the workshop.
  const showProfit = canAccessModule(user, slug, "accounting");
  const profit = showProfit
    ? jobProfit(job, await averageCosts(await companyIdFor(slug)), (await getCompanyProfile(slug)).labourCostPerHour)
    : null;

  return (
    <>
      <RecordHeader
        back={{ href: `/c/${slug}/workshop`, label: "Workshop" }}
        title={job.number}
        badges={
          <>
            <Badge tone={JOB_TONE[job.status]}>{JOB_STATUS[job.status]}</Badge>
            {late && <Badge tone="red">Late</Badge>}
            {missing.length > 0 && <Badge tone="red">Parts short</Badge>}
          </>
        }
        meta={
          <>
            <span>{job.vessel?.name ? `${job.vessel.name} · ` : ""}{job.customerName}</span>
            <span aria-hidden>·</span>
            <span>opened {dayFormat.format(job.openedAt)}</span>
            {job.technician && (
              <>
                <span aria-hidden>·</span>
                <span>{job.technician}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <a href={`${base}/pdf`} target="_blank" rel="noopener" className={secondaryButton}>
              <FileText className="size-4" aria-hidden /> Job card PDF
            </a>
            {canInvoice && job.status !== "CANCELLED" && job.toInvoiceHT > 0 && (
              <Link href={`${base}?invoice=1`} scroll={false} className={job.status === "DONE" ? primaryButton : secondaryButton}>
                <ReceiptText className="size-4" aria-hidden /> Create invoice
              </Link>
            )}
            <Link href={`${base}?create=warranty`} scroll={false} className={secondaryButton}>
              <ShieldPlus className="size-4" aria-hidden /> Add warranty
            </Link>
            <JobActions companySlug={slug} jobId={job.id} number={job.number} status={job.status} hasInvoices={job.invoices.length > 0} />
          </>
        }
      />
      {search.saved && (
        <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Job card saved.
        </p>
      )}
      <MetricStrip
        metrics={[
          { label: "Total excl. VAT", value: formatMoney(job.totalHT), hint: `${job.lines.length} line${job.lines.length === 1 ? "" : "s"}` },
          { label: "Still to invoice", value: formatMoney(job.toInvoiceHT), hint: job.invoices.length ? `${job.invoices.length} invoice${job.invoices.length === 1 ? "" : "s"} issued` : job.offer ? "extra work only" : "nothing invoiced yet" },
          { label: "Labour", value: `${hours} h`, hint: "hours on labour lines" },
          { label: "Parts", value: formatMoney(partsTotal), hint: missing.length ? `${missing.length} short in stock` : "at selling price", tone: missing.length ? "danger" : "default" },
          {
            label: job.status === "DONE" ? "Completed" : "Due",
            value: job.status === "DONE" && job.completedAt ? dayFormat.format(job.completedAt) : job.dueDate ? dayFormat.format(job.dueDate) : "—",
            hint: late ? "late" : job.status === "DONE" ? undefined : job.dueDate ? undefined : "no due date",
            tone: late ? "danger" : "default",
          },
        ]}
      />

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Details" icon={Info}>
          <Facts
            items={[
              { label: "Technician", value: job.technician || "Not given" },
              { label: "Engine hours at the visit", value: job.engineHours !== null ? `${job.engineHours} h` : null },
              { label: "Opened by", value: job.createdByName },
            ]}
          />
        </Card>
        <Card title="Boat" icon={Anchor}>
          {job.vessel ? (
            <p className="text-[13px]">
              <Link href={`/c/${slug}/vessels/${job.vessel.id}`} className="font-medium text-brand hover:underline">
                {job.vessel.name}
              </Link>
              <span className="block text-muted">{job.customerName}</span>
              <span className="mt-2 block text-[12.5px] text-muted">Its engines, hours and service history are on the boat&apos;s page.</span>
            </p>
          ) : (
            <p className="text-[13px] text-muted">No boat on this job card.</p>
          )}
        </Card>
        <Card title="Billing" icon={Receipt}>
          <div className="space-y-2 text-[13px]">
            {job.offer && (
              <p className="text-muted">
                From offer{" "}
                <Link href={`/c/${slug}/offers/${job.offer.id}`} className="font-mono text-brand hover:underline">
                  {job.offer.number}
                </Link>
                : the offer is billed through its payment plan; only extra work is invoiced here.
              </p>
            )}
            {job.invoices.map((i) => (
              <p key={i.id}>
                <Link href={`/c/${slug}/invoices/${i.id}`} className="font-mono text-brand hover:underline">
                  {i.number}
                </Link>{" "}
                <span className="sounding text-muted">{formatMoney(i.totalTTC)}</span>
              </p>
            ))}
            {!job.offer && job.invoices.length === 0 && <p className="text-muted">Not invoiced yet.</p>}
          </div>
        </Card>
      </div>

      {missing.length > 0 && (
        <section className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-[13px] text-red-900">
          <h2 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4" aria-hidden /> Not enough in stock for this job
          </h2>
          <p className="mt-1 text-red-800">Jobs due earlier get the parts first. Order what is missing, or put the job on hold until it arrives.</p>
          <ul className="mt-2 space-y-0.5">
            {missing.map((m) => (
              <li key={m.productId}>
                {m.title}: needs {m.quantity}, {m.onHand} free on the shelf, <span className="font-semibold">{m.missing} missing</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profit && (
        <section className="mt-4" aria-label="Profit on this job">
          <p className="mb-1.5 text-[12px] text-muted">Profit on this job, at cost (seen by managers and accountants only)</p>
          <MetricStrip
            metrics={[
              { label: "Work billed (excl. VAT)", value: formatMoney(profit.revenue) },
              { label: "Parts at cost", value: formatMoney(profit.parts) },
              { label: `Labour ${profit.hours} h at cost`, value: formatMoney(profit.labour) },
              { label: "Profit", value: formatMoney(profit.profit), tone: profit.profit < 0 ? "danger" : "default" },
              { label: "Margin", value: profit.margin === null ? "—" : `${profit.margin}%` },
            ]}
          />
        </section>
      )}

      <div className="mt-6">
        {editable ? (
          <JobCardForm
            key={job.lines.map((l) => l.id).join()}
            companySlug={slug}
            job={job}
            vessels={vessels}
            customers={customers.map((c) => ({ id: c.id, name: c.name }))}
            catalogue={catalogue.filter((c) => c.active).map((c) => ({ id: c.id, code: c.code, name: c.name, type: c.type, priceHT: c.priceHT }))}
          />
        ) : (
          <div className="space-y-6">
            <section className={`${cardClass} grid gap-4 p-5 sm:grid-cols-2`}>
              <div>
                <p className="text-xs uppercase tracking-wider text-muted">Work requested</p>
                <p className="mt-1 whitespace-pre-line text-sm text-navy">{job.complaint}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-muted">Work done</p>
                <p className="mt-1 whitespace-pre-line text-sm text-navy">{job.workDone || "—"}</p>
              </div>
              <p className="text-sm text-muted">Engine hours: {job.engineHours ?? "—"}</p>
              <p className="text-sm text-muted">Completed: {job.completedAt ? dayFormat.format(job.completedAt) : "—"}</p>
            </section>
            <div className={`${cardClass} overflow-x-auto`}>
              <table className="w-full min-w-[44rem] text-sm">
                <thead>
                  <tr>
                    <th className={thClass}>Type</th>
                    <th className={thClass}>Description</th>
                    <th className={`${thClass} text-right`}>Qty</th>
                    <th className={`${thClass} text-right`}>Unit price</th>
                    <th className={`${thClass} text-right`}>Amount</th>
                    <th className={thClass}>Billing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {job.lines.map((l) => (
                    <tr key={l.id}>
                      <td className={`${tdClass} text-muted`}>{KIND[l.kind]}</td>
                      <td className={`${tdClass} font-medium text-navy`}>{l.title}</td>
                      <td className={`${tdClass} tabular text-right`}>{l.quantity}</td>
                      <td className={`${tdClass} tabular text-right`}>{formatMoney(l.unitPrice)}</td>
                      <td className={`${tdClass} tabular text-right font-medium`}>{formatMoney(l.lineTotal)}</td>
                      <td className={`${tdClass} text-xs text-muted`}>{l.invoice ? l.invoice.number : l.billable ? "to invoice" : "covered by offer"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {search.invoice && canInvoice && job.toInvoiceHT > 0 && (
        <JobInvoiceDialog slug={slug} job={job} closeHref={base} />
      )}
      {search.create === "warranty" && <NewWarrantyDialog slug={slug} closeHref={base} jobId={job.id} />}
    </>
  );
}

export default function JobCardPage({ params, searchParams }: PageProps<"/c/[company]/workshop/[jobId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <JobDetail params={params} searchParams={searchParams as Promise<{ saved?: string; invoice?: string; create?: string }>} />
    </Suspense>
  );
}
