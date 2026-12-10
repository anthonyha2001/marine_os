import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, Hammer, List, Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { JOB_STATUS, JOB_TONE, isActiveJob, listJobCards, type JobCardRow } from "@/lib/data/workshop";
import { stockOnHand } from "@/lib/data/inventory";
import { businessToday, dayFormat, isoDay } from "@/lib/dates";
import { partsShortage } from "@/lib/dashboard/compute";
import { formatMoney } from "@/lib/money";
import { COMPANIES, canAccessModule } from "@/lib/permissions";
import { JobCardDialog } from "@/components/job-dialogs";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";
import { Badge, ButtonLink, EmptyState, PageHeader, SearchBar } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, ViewTab, table } from "@/components/kit";
import { JobQuickActions } from "./[jobId]/job-actions";
import { PlanningBoard } from "./planning-board";

// The workshop's list (after DockMaster's service monitor and Business Central's service orders):
// what is in the workshop, what is late, on hold or short of parts, and what is done but not billed.

const VIEWS = ["active", "late", "hold", "parts", "unassigned", "invoice", "done", "cancelled", "all"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = {
  active: "In the workshop",
  late: "Late",
  hold: "On hold",
  parts: "Short of parts",
  unassigned: "No technician",
  invoice: "Ready to invoice",
  done: "Done",
  cancelled: "Cancelled",
  all: "All",
};

type Search = { q?: string; v?: string; status?: string; layout?: string; week?: string; view?: string; invoice?: string };

async function WorkshopContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "workshop");
  const base = `/c/${slug}/workshop`;
  const [all, stock] = await Promise.all([listJobCards(slug), stockOnHand(slug)]);
  const todayIso = businessToday();
  const q = search.q ?? "";
  const layout = search.layout === "plan" ? "plan" : "list";
  // Old links used ?status=DONE / CANCELLED / all.
  const legacy = search.status === "DONE" ? "done" : search.status === "CANCELLED" ? "cancelled" : search.status === "all" ? "all" : undefined;
  const view: View = (VIEWS as readonly string[]).includes(search.v ?? "") ? (search.v as View) : (legacy ?? "active");

  const active = all.filter((j) => isActiveJob(j.status));
  const short = partsShortage(
    active.map((j) => ({
      id: j.id,
      dueDate: j.dueDate,
      openedAt: j.openedAt,
      parts: j.lines.filter((l) => l.kind === "PART" && l.productId).map((l) => ({ productId: l.productId!, title: l.title, quantity: l.quantity })),
    })),
    stock,
  );
  const isLate = (j: JobCardRow) => isActiveJob(j.status) && !!j.dueDate && isoDay(j.dueDate) < todayIso;
  const readyToInvoice = (j: JobCardRow) => j.status === "DONE" && j.toInvoiceHT > 0;
  const inView: Record<View, (j: JobCardRow) => boolean> = {
    active: (j) => isActiveJob(j.status),
    late: isLate,
    hold: (j) => j.status === "ON_HOLD",
    parts: (j) => short.has(j.id),
    unassigned: (j) => isActiveJob(j.status) && !j.technician?.trim(),
    invoice: readyToInvoice,
    done: (j) => j.status === "DONE",
    cancelled: (j) => j.status === "CANCELLED",
    all: () => true,
  };
  const count = (v: View) => all.filter(inView[v]).length;
  const needle = q.trim().toLowerCase();
  const matches = (j: JobCardRow) =>
    !needle || [j.number, j.customerName, j.vessel?.name ?? "", j.complaint, j.technician ?? ""].some((t) => t.toLowerCase().includes(needle));
  const shown = all.filter(inView[view]).filter(matches);
  const toInvoice = all.filter(readyToInvoice);

  // This page as it is now, so a pop-up closes back to it.
  const here = withParams(base, { v: view === "active" ? null : view, q: q || null, layout: layout === "plan" ? "plan" : null, week: search.week ?? null });
  const viewHref = (v: View) => withParams(base, { v: v === "active" ? null : v, q: q || null });

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Workshop"
        description="Every job card on the boats: who is on it, when it is due, what is holding it up, and what is ready to bill."
        action={<ButtonLink icon={Plus} href={`${base}/new`}>New job card</ButtonLink>}
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "In the workshop", value: String(active.length), hint: `${active.filter((j) => j.status === "IN_PROGRESS").length} being worked on`, href: viewHref("active") },
            { label: "Late", value: String(count("late")), hint: "past their due date", tone: count("late") ? "danger" : "default", href: viewHref("late") },
            { label: "On hold", value: String(count("hold")), hint: "waiting for parts or the customer", href: viewHref("hold") },
            { label: "Short of parts", value: String(short.size), hint: "not enough in stock", tone: short.size ? "danger" : "default", href: viewHref("parts") },
            {
              label: "Ready to invoice",
              value: formatMoney(toInvoice.reduce((s, j) => s + j.toInvoiceHT, 0)),
              hint: `${toInvoice.length} done job${toInvoice.length === 1 ? "" : "s"}, excl. VAT`,
              href: viewHref("invoice"),
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Show as" className="inline-flex rounded-md border border-border bg-surface p-0.5">
            {(
              [
                ["list", "List", List],
                ["plan", "Planning", CalendarDays],
              ] as const
            ).map(([key, label, Icon]) => (
              <Link
                key={key}
                href={withParams(base, { layout: key === "plan" ? "plan" : null, v: key === "list" && view !== "active" ? view : null })}
                scroll={false}
                aria-current={layout === key ? "page" : undefined}
                className={`inline-flex h-8 items-center gap-1.5 rounded px-3 text-[13px] font-medium ${layout === key ? "bg-surface-3 text-foreground" : "text-muted hover:text-foreground"}`}
              >
                <Icon className="size-3.5" aria-hidden /> {label}
              </Link>
            ))}
          </div>
          {layout === "plan" ? (
            <p className="text-[12.5px] text-muted">Jobs still in the workshop, by technician and due date. Change either on the job card.</p>
          ) : (
            <div className="w-full sm:w-80">
              <SearchBar action={base} defaultValue={q} placeholder="Number, boat, customer, work, technician" keep={{ v: view === "active" ? undefined : view }} />
            </div>
          )}
        </div>

        {layout === "plan" ? (
          <PlanningBoard slug={slug} jobs={active} short={short} todayIso={todayIso} week={search.week} here={here} />
        ) : (
          <IndexFrame
            views={VIEWS.map((v) => (
              <ViewTab
                key={v}
                href={viewHref(v)}
                active={view === v}
                label={VIEW_LABEL[v]}
                count={count(v)}
                tone={v === "late" || v === "parts" ? "red" : v === "hold" || v === "invoice" || v === "unassigned" ? "amber" : undefined}
              />
            ))}
          >
            {shown.length === 0 ? (
              <EmptyState
                icon={Hammer}
                title={needle ? "No job card matches" : "Nothing here"}
                description={view === "active" ? "Open a job card when a boat comes in for work." : "No job card is in this view right now."}
              />
            ) : (
              <>
                <div className="relative hidden overflow-x-auto md:block">
                  <table className={`${table.table} min-w-[60rem]`}>
                    <thead>
                      <tr>
                        <th scope="col" className={table.th}>Job</th>
                        <th scope="col" className={table.th}>Boat and customer</th>
                        <th scope="col" className={table.th}>Work</th>
                        <th scope="col" className={table.th}>Technician</th>
                        <th scope="col" className={table.th}>Due</th>
                        <th scope="col" className={table.th}>Status</th>
                        <th scope="col" className={table.thNum}>Amount</th>
                        <th scope="col" className={table.th}><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((j) => {
                        const missing = short.get(j.id);
                        const late = isLate(j);
                        return (
                          <OpenRow key={j.id} href={withParams(here, { view: j.id })} className={table.tr}>
                            <td className={`${table.td} whitespace-nowrap`}>
                              <Link href={`${base}/${j.id}`} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">
                                {j.number}
                              </Link>
                              <span className="block text-xs text-muted">opened {dayFormat.format(j.openedAt)}</span>
                            </td>
                            <td className={`${table.td} max-w-56`}>
                              <span className="block truncate font-medium text-foreground">{j.vessel?.name ?? j.customerName}</span>
                              {j.vessel && <span className="block truncate text-xs text-muted">{j.customerName}</span>}
                            </td>
                            <td className={`${table.td} max-w-72`}>
                              <span className="line-clamp-2 text-[12.5px] text-foreground">{j.complaint}</span>
                              {j.offer && <span className="block text-xs text-muted">from offer {j.offer.number}</span>}
                            </td>
                            <td className={`${table.td} whitespace-nowrap`}>
                              {j.technician?.trim() ? j.technician : <span className="text-subtle">Not given</span>}
                            </td>
                            <td className={`${table.td} whitespace-nowrap`}>
                              {j.dueDate ? <span className={late ? "font-medium text-danger" : ""}>{dayFormat.format(j.dueDate)}</span> : <span className="text-subtle">—</span>}
                              {late && <span className="block text-xs text-danger">late</span>}
                            </td>
                            <td className={`${table.td} whitespace-nowrap`}>
                              <Badge tone={JOB_TONE[j.status]}>{JOB_STATUS[j.status]}</Badge>
                              {missing && (
                                <span className="block text-xs text-danger" title={missing.map((m) => `${m.title}: ${m.missing} missing`).join("\n")}>
                                  {missing.length} part{missing.length === 1 ? "" : "s"} short
                                </span>
                              )}
                            </td>
                            <td className={table.tdNum}>
                              {formatMoney(j.totalHT)}
                              {j.invoices.length > 0 ? (
                                <span className="block text-xs font-normal text-success">invoiced</span>
                              ) : (
                                readyToInvoice(j) && <span className="block text-xs font-normal text-warning">to invoice</span>
                              )}
                            </td>
                            <td className={`${table.td} text-right`}>
                              <span className="inline-flex items-center justify-end gap-1">
                                <JobQuickActions companySlug={slug} jobId={j.id} number={j.number} status={j.status} />
                                <PeekButton href={`${base}/${j.id}`} label={j.number} />
                              </span>
                            </td>
                          </OpenRow>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-border md:hidden">
                  {shown.map((j) => (
                    <li key={j.id}>
                      <Link href={withParams(here, { view: j.id })} scroll={false} data-nav-row className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-foreground">
                            <span className="font-mono text-brand">{j.number}</span> · {j.vessel?.name ?? j.customerName}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {j.technician?.trim() || "No technician"}
                            {j.dueDate ? ` · due ${dayFormat.format(j.dueDate)}` : ""}
                            {short.has(j.id) ? " · parts short" : ""}
                          </span>
                        </span>
                        <Badge tone={JOB_TONE[j.status]}>{JOB_STATUS[j.status]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </IndexFrame>
        )}
      </div>
      {search.view && (
        <JobCardDialog
          slug={slug}
          id={search.view}
          closeHref={here}
          selfHref={withParams(here, { view: search.view })}
          canInvoice={canAccessModule(user, slug, "invoices")}
          invoicing={!!search.invoice}
        />
      )}
    </>
  );
}

export default function WorkshopPage({ params, searchParams }: PageProps<"/c/[company]/workshop">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading the workshop…</p>}>
      <WorkshopContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
