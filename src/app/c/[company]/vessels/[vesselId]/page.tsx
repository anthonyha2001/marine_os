import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Gauge, Hammer, MessageCircle, Pencil, ShieldCheck } from "lucide-react";
import { NewJobCardDialog } from "@/components/create-dialogs";
import { requireModule } from "@/lib/auth";
import { dayFormat, businessToday } from "@/lib/dates";
import { listCustomers, listInvoices, listOffers } from "@/lib/data/sales";
import { getVessel } from "@/lib/data/vessels";
import { JOB_STATUS, JOB_TONE, listJobCards, listWarranties, warrantyState } from "@/lib/data/workshop";
import { formatMoney } from "@/lib/money";
import { OFFER_STATUSES } from "@/lib/offers";
import { COMPANIES, canAccessModule } from "@/lib/permissions";

const STATE: Record<ServiceState, { tone: "red" | "amber" | "green" | "gray"; label: string }> = {
  due: { tone: "red", label: "Service due" },
  soon: { tone: "amber", label: "Service soon" },
  ok: { tone: "green", label: "Serviced" },
  unknown: { tone: "gray", label: "No service here yet" },
};
import { prisma } from "@/lib/prisma";
import { Modal } from "@/components/modal";
import { Badge, EmptyState, primaryButton, secondaryButton } from "@/components/ui";
import { Card, Facts, MetricStrip, RecordHeader, RecordLayout, table } from "@/components/kit";
import { engineService, lastServices, vesselService, SERVICE_HOURS, type ServiceState } from "@/lib/dashboard/compute";
import { serviceMessage, serviceSummary, whatsappLink } from "@/lib/service-message";
import { HoursForm } from "./hours-form";
import { VesselForm } from "../vessel-form";
import { RecordHistory } from "@/components/record-history";

type Event = { date: Date; kind: "job" | "offer" | "invoice" | "warranty"; label: string; detail: string; href: string; badge?: { tone: "blue" | "amber" | "green" | "gray" | "red"; text: string }; amount?: number };

async function VesselDetail({ params, searchParams }: { params: Promise<{ company: string; vesselId: string }>; searchParams: Promise<{ edit?: string; saved?: string; create?: string }> }) {
  const [{ company, vesselId }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "customers");
  const vessel = await getVessel(vesselId);
  if (!vessel) notFound();
  const base = `/c/${slug}/vessels/${vessel.id}`;
  const can = (m: Parameters<typeof canAccessModule>[2]) => canAccessModule(user, slug, m);

  // History in this company: job cards, offers, invoices and warranties for this boat.
  const [jobs, offers, invoices, warranties, linkIds, customers] = await Promise.all([
    listJobCards(slug), // also for the service status, which every user of this page sees
    can("offers") ? listOffers(slug) : [],
    can("invoices") ? listInvoices(slug) : [],
    can("workshop") ? listWarranties(slug) : [],
    Promise.all([
      prisma.offer.findMany({ where: { vesselId: vessel.id }, select: { id: true } }),
      prisma.invoice.findMany({ where: { vesselId: vessel.id }, select: { id: true } }),
    ]),
    listCustomers(),
  ]);
  const offerIds = new Set(linkIds[0].map((o) => o.id));
  const invoiceIds = new Set(linkIds[1].map((i) => i.id));
  const todayIso = businessToday();
  const events: Event[] = [
    ...jobs
      .filter((j) => can("workshop") && j.vessel?.id === vessel.id)
      .map((j) => ({
        date: j.openedAt,
        kind: "job" as const,
        label: j.number,
        detail: `${j.complaint}${j.engineHours !== null ? ` · ${j.engineHours} h` : ""}${j.technician ? ` · ${j.technician}` : ""}`,
        href: `/c/${slug}/workshop/${j.id}`,
        badge: { tone: JOB_TONE[j.status], text: JOB_STATUS[j.status] },
        amount: j.totalHT,
      })),
    ...offers
      .filter((o) => offerIds.has(o.id))
      .map((o) => ({ date: o.offerDate, kind: "offer" as const, label: o.number, detail: o.subject ?? "Offer", href: `/c/${slug}/offers/${o.id}`, badge: { tone: "blue" as const, text: OFFER_STATUSES[o.status] }, amount: o.totalTTC })),
    ...invoices
      .filter((i) => invoiceIds.has(i.id) && i.status !== "CANCELLED")
      .map((i) => ({ date: i.invoiceDate, kind: "invoice" as const, label: i.number, detail: "Invoice", href: `/c/${slug}/invoices/${i.id}`, amount: i.totalTTC })),
    ...warranties
      .filter((w) => w.vessel?.id === vessel.id)
      .map((w) => {
        const st = warrantyState(w, todayIso);
        return {
          date: w.startDate,
          kind: "warranty" as const,
          label: w.number,
          detail: `${w.item}${w.serialNumber ? ` · S/N ${w.serialNumber}` : ""} · until ${dayFormat.format(w.endDate)}`,
          href: `/c/${slug}/warranties?q=${encodeURIComponent(w.number)}`,
          badge: { tone: st === "ACTIVE" ? ("green" as const) : st === "EXPIRING" ? ("amber" as const) : ("gray" as const), text: st === "ACTIVE" ? "Covered" : st === "EXPIRING" ? "Expiring" : st === "VOID" ? "Void" : "Expired" },
        };
      }),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  const ICON = { job: Hammer, offer: FileText, invoice: FileText, warranty: ShieldCheck };

  // Service: 100 engine hours or 12 months since the last finished job card, per engine.
  const last = lastServices(jobs).get(vessel.id) ?? null;
  const service = vesselService(vessel.engines, last, todayIso);
  const owner = vessel.customer ? customers.find((c) => c.id === vessel.customer!.id) : undefined;
  const wa = (service.state === "due" || service.state === "soon") && owner ? whatsappLink(owner.phone, serviceMessage(owner.contactName ?? owner.name, vessel.name, service, COMPANIES[slug].name)) : null;
  const readings = vessel.engines.filter((e) => e.hoursAt).sort((a, b) => b.hoursAt!.getTime() - a.hoursAt!.getTime());
  const spent = invoices.filter((i) => invoiceIds.has(i.id) && i.status !== "CANCELLED").reduce((t, i) => t + i.totalTTC, 0);

  return (
    <>
      <RecordHeader
        back={{ href: `/c/${slug}/vessels`, label: "Vessels" }}
        title={vessel.name}
        badges={
          <>
            <Badge tone={STATE[service.state].tone}>{STATE[service.state].label}</Badge>
            {!vessel.active && <Badge tone="gray">Inactive</Badge>}
          </>
        }
        meta={
          <>
            {vessel.customer ? (
              <Link href={`/c/${slug}/customers/${vessel.customer.id}`} className="text-brand hover:underline">
                {vessel.customer.name}
              </Link>
            ) : (
              <span>No owner</span>
            )}
            {[vessel.type, [vessel.make, vessel.model].filter(Boolean).join(" "), vessel.homePort].filter(Boolean).map((t) => (
              <span key={t} className="contents">
                <span aria-hidden>·</span>
                <span>{t}</span>
              </span>
            ))}
          </>
        }
        actions={
          <>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className={secondaryButton}>
                <MessageCircle className="size-4" aria-hidden /> Remind the owner
              </a>
            )}
            <Link href={`${base}?edit=1`} scroll={false} className={secondaryButton}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
            {can("workshop") && (
              <Link href={`${base}?create=job`} scroll={false} className={primaryButton}>
                <Hammer className="size-4" aria-hidden /> New job card
              </Link>
            )}
          </>
        }
      />
      {search.saved && (
        <p role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Vessel saved.
        </p>
      )}

      <div className="mb-5">
        <MetricStrip
          metrics={[
            { label: "Service", value: STATE[service.state].label, hint: serviceSummary(service), tone: service.state === "due" ? "danger" : "default" },
            {
              label: "Last service",
              value: last ? dayFormat.format(new Date(`${last.date}T00:00:00Z`)) : "—",
              hint: last ? `${last.number}${last.hours !== null ? ` · ${last.hours} h on the job card` : " · no hours noted"}` : "no finished job card here",
            },
            {
              label: "Latest hour reading",
              value: readings[0] ? dayFormat.format(readings[0].hoursAt!) : "—",
              hint: readings[0] ? `by ${readings[0].hoursBy ?? "unknown"}` : vessel.engines.length ? "update the hours below" : "no engines recorded",
            },
            { label: "Invoiced for this boat", value: formatMoney(spent), hint: `in ${COMPANIES[slug].name}` },
          ]}
        />
      </div>

      <RecordLayout
        aside={
          <>
            <Card title="Details">
              <Facts
                items={[
                  { label: "Owner", value: vessel.customer?.name },
                  { label: "Type", value: vessel.type },
                  { label: "Make and model", value: [vessel.make, vessel.model].filter(Boolean).join(" ") },
                  { label: "Length", value: vessel.lengthM ? `${vessel.lengthM} m` : null },
                  { label: "Year built", value: vessel.year?.toString() },
                  { label: "Home port", value: vessel.homePort },
                  { label: "Registration", value: vessel.registration },
                  { label: "Hull ID (HIN)", value: vessel.hullNumber },
                ]}
              />
            </Card>
            {vessel.engines.length > 0 && (
              <Card title="Update engine hours" icon={Gauge}>
                <HoursForm companySlug={slug} vesselId={vessel.id} engines={vessel.engines.map((e) => ({ id: e.id, position: e.position, hours: e.hours }))} />
              </Card>
            )}
            {vessel.notes && (
              <Card title="Notes">
                <p className="whitespace-pre-line text-[13px] text-muted">{vessel.notes}</p>
              </Card>
            )}
            <RecordHistory slug={slug} entity="Vessel" id={vesselId} />
          </>
        }
      >
        <Card title="Engines" icon={Gauge} count={vessel.engines.length} flush>
          {vessel.engines.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-muted">No engines recorded. Add them with Edit to follow their service.</p>
          ) : (
            <div className="relative overflow-x-auto">
              <table className={table.table}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Engine</th>
                    <th scope="col" className={table.thNum}>Hours</th>
                    <th scope="col" className={table.thNum}>Since service</th>
                    <th scope="col" className={table.th}>Service</th>
                  </tr>
                </thead>
                <tbody>
                  {vessel.engines.map((e) => {
                    const es = engineService(e.hours, last, todayIso);
                    return (
                      <tr key={e.id} className="border-b border-border last:border-b-0">
                        <td className={table.td}>
                          <span className="block text-foreground">
                            {e.position} · {[e.make, e.model].filter(Boolean).join(" ") || "—"}
                          </span>
                          <span className="block text-xs text-muted">{[e.serialNumber && `S/N ${e.serialNumber}`, e.year].filter(Boolean).join(" · ") || "No serial number"}</span>
                        </td>
                        <td className={table.tdNum}>
                          {e.hours !== null ? `${e.hours} h` : <span className="text-subtle">—</span>}
                          <span className="block text-xs font-normal text-muted">{e.hoursAt ? `read ${dayFormat.format(e.hoursAt)}` : "date unknown"}</span>
                        </td>
                        <td className={table.tdNum}>
                          {es.hoursSince !== null ? (
                            <span className={es.hoursSince >= SERVICE_HOURS ? "font-medium text-danger" : ""}>{es.hoursSince} h</span>
                          ) : (
                            <span className="text-subtle">—</span>
                          )}
                        </td>
                        <td className={`${table.td} whitespace-nowrap`}>
                          {es.state === "unknown" ? (
                            <span className="text-[12.5px] text-subtle">No service here yet</span>
                          ) : (
                            <>
                              <Badge tone={STATE[es.state].tone}>{es.state === "ok" ? "OK" : es.state === "soon" ? "Soon" : "Due"}</Badge>
                              <span className="block text-xs text-muted">{serviceSummary(es)}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-border px-4 py-2.5 text-xs text-muted">
            Service falls due at {SERVICE_HOURS} hours or 12 months after the last finished job card, whichever comes first (Yamaha and Mercury guidance). Hours since service compare each engine with the hours noted on that job card.
          </p>
        </Card>

        <Card title="Service history" icon={Hammer} count={events.length} flush>
          {events.length === 0 ? (
            <EmptyState icon={Hammer} title="No history yet" description="Job cards, offers, invoices and warranties for this boat appear here." />
          ) : (
            <ol className="divide-y divide-border">
              {events.map((e) => {
                const Icon = ICON[e.kind];
                return (
                  <li key={`${e.kind}-${e.label}`} className="flex gap-3 px-4 py-3 hover:bg-surface-2">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[13px]">
                        <Link href={e.href} className="font-medium text-foreground hover:underline">
                          {e.label}
                        </Link>
                        <span className="text-xs text-muted">{dayFormat.format(e.date)}</span>
                        {e.badge && <Badge tone={e.badge.tone}>{e.badge.text}</Badge>}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-muted">{e.detail}</p>
                    </div>
                    {e.amount !== undefined && <span className="sounding shrink-0 text-[13px] font-medium text-foreground">{formatMoney(e.amount)}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </RecordLayout>

      {search.edit && (
        <Modal title={`Edit ${vessel.name}`} closeHref={base} size="xl">
          <VesselForm key={crypto.randomUUID()} companySlug={slug} vessel={vessel} customers={customers.map((c) => ({ id: c.id, name: c.name }))} />
        </Modal>
      )}
      {search.create === "job" && can("workshop") && <NewJobCardDialog slug={slug} closeHref={base} vesselId={vessel.id} customerId={vessel.customer?.id} />}
    </>
  );
}

export default function VesselPage({ params, searchParams }: PageProps<"/c/[company]/vessels/[vesselId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <VesselDetail params={params} searchParams={searchParams as Promise<{ edit?: string; saved?: string; create?: string }>} />
    </Suspense>
  );
}
