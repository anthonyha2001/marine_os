import { Suspense } from "react";
import Link from "next/link";
import { FileText, Plus, ShieldCheck } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday, dayFormat } from "@/lib/dates";
import { listCustomers } from "@/lib/data/sales";
import { vesselOptions } from "@/lib/data/vessels";
import { getJobCard, listJobCards, listWarranties, warrantyState } from "@/lib/data/workshop";
import { COMPANIES } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { Badge, ButtonLink, EmptyState, PageHeader, SearchBar, secondaryButtonSm } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";
import { ClaimForm, ClaimStatusSelect, NewWarrantyForm, VoidButton, type WarrantyPrefill } from "./warranty-forms";

type Search = { q?: string; new?: string; job?: string; w?: string; saved?: string; show?: string };
const STATE = { ACTIVE: ["green", "Covered"], EXPIRING: ["amber", "Expires within 30 days"], EXPIRED: ["gray", "Expired"], VOID: ["red", "Void"] } as const;

async function WarrantiesContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "workshop");
  const base = `/c/${slug}/warranties`;
  const todayIso = businessToday();
  const all = (await listWarranties(slug)).map((w) => ({ ...w, state: warrantyState(w, todayIso) }));
  const needle = (search.q ?? "").trim().toLowerCase();
  // Views after DockMaster and Business Central: what is covered, what runs out soon, open claims.
  const VIEWS = {
    active: ["Covered", (w: (typeof all)[number]) => w.state === "ACTIVE" || w.state === "EXPIRING"],
    expiring: ["Expiring soon", (w: (typeof all)[number]) => w.state === "EXPIRING"],
    claims: ["Open claims", (w: (typeof all)[number]) => w.claims.some((c) => c.status === "OPEN")],
    expired: ["Expired & void", (w: (typeof all)[number]) => w.state === "EXPIRED" || w.state === "VOID"],
    all: ["All", () => true],
  } as const;
  type Show = keyof typeof VIEWS;
  const show: Show = search.show && search.show in VIEWS ? (search.show as Show) : "active";
  const shown = all
    .filter(VIEWS[show][1])
    .filter((w) => !needle || [w.number, w.item, w.serialNumber ?? "", w.customerName, w.vessel?.name ?? "", w.sourceLabel ?? ""].some((t) => t.toLowerCase().includes(needle)));
  const open = search.w ? all.find((w) => w.id === search.w) : undefined;
  const here = withParams(base, { show: show === "active" ? null : show, q: search.q || null });
  const openClaims = all.reduce((n, w) => n + w.claims.filter((c) => c.status === "OPEN").length, 0);

  // "Add warranty" from a job card: prefill customer, vessel and its parts.
  let prefill: WarrantyPrefill | undefined;
  if (search.new && search.job) {
    const job = await getJobCard(slug, search.job);
    if (job)
      prefill = {
        customerId: job.customerId,
        customerName: job.customerName,
        vesselId: job.vessel?.id ?? null,
        sourceType: "JOB_CARD",
        sourceId: job.id,
        sourceLabel: job.number,
        items: job.lines.filter((l) => l.kind !== "LABOR").map((l) => ({ title: l.title, productId: l.productId })),
      };
  }
  const [customers, vessels, jobs] = await Promise.all([
    search.new ? listCustomers() : [],
    search.new ? vesselOptions() : [],
    open ? listJobCards(slug) : [],
  ]);

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Warranties"
        description="What is covered, for whom, until when. Search by serial number when a customer calls; record claims and print the certificate."
        action={<ButtonLink icon={Plus} href={`${base}?new=1`}>New warranty</ButtonLink>}
      />
      {search.saved && (
        <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Warranty saved.
        </p>
      )}
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Covered now", value: String(all.filter(VIEWS.active[1]).length), hint: "warranties still running", href: base },
            { label: "Expiring within 30 days", value: String(all.filter(VIEWS.expiring[1]).length), hint: "a chance to offer a service", href: withParams(base, { show: "expiring" }) },
            { label: "Open claims", value: String(openClaims), hint: "waiting for an answer", tone: openClaims ? "danger" : "default", href: withParams(base, { show: "claims" }) },
            { label: "Expired or void", value: String(all.filter(VIEWS.expired[1]).length), href: withParams(base, { show: "expired" }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as Show[]).map((k) => (
            <ViewTab
              key={k}
              href={withParams(base, { show: k === "active" ? null : k, q: search.q || null })}
              active={show === k}
              label={VIEWS[k][0]}
              count={all.filter(VIEWS[k][1]).length}
              tone={k === "claims" ? "red" : k === "expiring" ? "amber" : undefined}
            />
          ))}
          toolbar={
            <div className="w-full sm:w-72">
              <SearchBar action={base} defaultValue={search.q} placeholder="Serial number, item, customer, boat" keep={{ show: show === "active" ? undefined : show }} />
            </div>
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No warranties here" description="Add one from a job card, or with New warranty." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[56rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Warranty</th>
                    <th scope="col" className={table.th}>Item and serial</th>
                    <th scope="col" className={table.th}>Customer and boat</th>
                    <th scope="col" className={table.th}>Until</th>
                    <th scope="col" className={table.th}>Status</th>
                    <th scope="col" className={table.th}><span className="sr-only">Certificate</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((w) => {
                    const claimsOpen = w.claims.filter((c) => c.status === "OPEN").length;
                    return (
                      <OpenRow key={w.id} href={withParams(here, { w: w.id })} className={table.tr}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={withParams(here, { w: w.id })} scroll={false} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">
                            {w.number}
                          </Link>
                          {w.sourceLabel && <span className="block text-xs text-muted">from {w.sourceLabel}</span>}
                        </td>
                        <td className={`${table.td} max-w-72`}>
                          <span className="block truncate font-medium text-foreground">{w.item}</span>
                          {w.serialNumber && <span className="block font-mono text-xs text-muted">S/N {w.serialNumber}</span>}
                        </td>
                        <td className={`${table.td} max-w-56`}>
                          <span className="block truncate">{w.customerName}</span>
                          {w.vessel && <span className="block truncate text-xs text-muted">{w.vessel.name}</span>}
                        </td>
                        <td className={`${table.td} whitespace-nowrap`}>{dayFormat.format(w.endDate)}</td>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Badge tone={STATE[w.state][0]}>{STATE[w.state][1]}</Badge>
                          {w.claims.length > 0 && (
                            <span className={`block text-xs ${claimsOpen ? "text-danger" : "text-muted"}`}>
                              {w.claims.length} claim{w.claims.length === 1 ? "" : "s"}
                              {claimsOpen ? `, ${claimsOpen} open` : ""}
                            </span>
                          )}
                        </td>
                        <td className={`${table.td} text-right`}>
                          <a href={`${base}/${w.id}/pdf`} target="_blank" rel="noopener" title="Warranty certificate" aria-label={`${w.number} certificate`} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground">
                            <FileText className="size-4" aria-hidden />
                          </a>
                        </td>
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
        <Modal title="New warranty" closeHref={base} size="lg">
          <NewWarrantyForm key={crypto.randomUUID()} companySlug={slug} customers={customers.map((c) => ({ id: c.id, name: c.name }))} vessels={vessels} prefill={prefill} />
        </Modal>
      )}
      {open && (
        <Modal title={`${open.number} · ${open.item}`} closeHref={here} size="lg">
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                <Badge tone={STATE[open.state][0]}>{STATE[open.state][1]}</Badge>{" "}
                <span className="text-muted">
                  {dayFormat.format(open.startDate)} → {dayFormat.format(open.endDate)} · {open.customerName}
                  {open.vessel ? ` · ${open.vessel.name}` : ""}
                  {open.serialNumber ? ` · S/N ${open.serialNumber}` : ""}
                </span>
              </p>
              <div className="flex gap-2">
                <a href={`${base}/${open.id}/pdf`} target="_blank" rel="noopener" className={secondaryButtonSm}>
                  <FileText className="size-3.5" aria-hidden /> Certificate
                </a>
                <VoidButton companySlug={slug} warrantyId={open.id} voided={open.status === "VOID"} />
              </div>
            </div>
            {open.claims.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {open.claims.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted">
                        {dayFormat.format(c.date)}
                        {c.jobCard && (
                          <>
                            {" · "}
                            <Link href={`/c/${slug}/workshop/${c.jobCard.id}`} className="font-mono text-brand hover:underline">
                              {c.jobCard.number}
                            </Link>
                          </>
                        )}
                      </p>
                      <p className="text-navy">{c.description}</p>
                      {c.resolution && <p className="text-muted">→ {c.resolution}</p>}
                    </div>
                    <ClaimStatusSelect companySlug={slug} claimId={c.id} status={c.status} />
                  </li>
                ))}
              </ul>
            )}
            <ClaimForm key={crypto.randomUUID()} companySlug={slug} warrantyId={open.id} jobCards={jobs.filter((j) => !open.vessel || j.vessel?.id === open.vessel.id).map((j) => ({ id: j.id, number: j.number }))} />
          </div>
        </Modal>
      )}
    </>
  );
}

export default function WarrantiesPage({ params, searchParams }: PageProps<"/c/[company]/warranties">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading warranties…</p>}>
      <WarrantiesContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
