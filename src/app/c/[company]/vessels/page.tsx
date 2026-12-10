import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { listVessels } from "@/lib/data/vessels";
import { listCustomers } from "@/lib/data/sales";
import { listJobCards } from "@/lib/data/workshop";
import { businessToday } from "@/lib/dates";
import {
  lastServices,
  vesselService,
  SERVICE_HOURS,
  SERVICE_MONTHS,
  type ServiceState,
} from "@/lib/dashboard/compute";
import {
  serviceMessage,
  serviceSummary,
  whatsappLink,
} from "@/lib/service-message";
import { COMPANIES } from "@/lib/permissions";
import { withParams } from "@/lib/url";
import { Modal } from "@/components/modal";
import { OpenRow } from "@/components/open-row";
import { Badge, ButtonLink, PageHeader, SearchBar } from "@/components/ui";
import {
  IndexFrame,
  MetricStrip,
  PeekButton,
  ViewTab,
  table,
} from "@/components/kit";
import { VesselForm } from "./vessel-form";

const VIEWS = ["all", "service", "never", "inactive"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = {
  all: "All",
  service: "Service due",
  never: "No service here yet",
  inactive: "Inactive",
};
const STATE_BADGE: Record<
  ServiceState,
  { tone: "red" | "amber" | "green" | "gray"; label: string }
> = {
  due: { tone: "red", label: "Due" },
  soon: { tone: "amber", label: "Soon" },
  ok: { tone: "green", label: "OK" },
  unknown: { tone: "gray", label: "—" },
};
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

type Search = { q?: string; new?: string; customer?: string; show?: string };

async function VesselsContent({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "customers");
  const base = `/c/${slug}/vessels`;
  const show: View = VIEWS.includes(search.show as View)
    ? (search.show as View)
    : "all";
  const q = search.q ?? "";
  const today = businessToday();
  const [vessels, customers, jobs] = await Promise.all([
    listVessels(),
    listCustomers(),
    listJobCards(slug),
  ]);
  const people = new Map(customers.map((c) => [c.id, c]));
  const last = lastServices(jobs);

  // Service state per boat: 100 engine hours or 12 months since its last job card here.
  const rows = vessels.map((v) => ({
    ...v,
    service: vesselService(v.engines, last.get(v.id) ?? null, today),
  }));
  const needle = q.trim().toLowerCase();
  const matching = rows.filter(
    (v) =>
      !needle ||
      [
        v.name,
        v.customer?.name ?? "",
        v.make ?? "",
        v.model ?? "",
        v.registration ?? "",
        v.hullNumber ?? "",
        v.homePort ?? "",
        ...v.engines.map((e) => e.serialNumber ?? ""),
      ].some((t) => t.toLowerCase().includes(needle)),
  );
  const inView = (v: (typeof rows)[number], view: View) =>
    view === "inactive"
      ? !v.active
      : !v.active
        ? false
        : view === "service"
          ? v.service.state === "due" || v.service.state === "soon"
          : view === "never"
            ? v.service.state === "unknown"
            : true;
  const counts = Object.fromEntries(
    VIEWS.map((view) => [view, matching.filter((v) => inView(v, view)).length]),
  ) as Record<View, number>;
  const order: Record<ServiceState, number> = {
    due: 0,
    soon: 1,
    ok: 2,
    unknown: 3,
  };
  const shown = matching
    .filter((v) => inView(v, show))
    .sort((a, b) =>
      show === "service"
        ? order[a.service.state] - order[b.service.state] ||
          (a.service.daysLeft ?? 0) - (b.service.daysLeft ?? 0)
        : 0,
    );

  const active = rows.filter((v) => v.active);
  const due = active.filter((v) => v.service.state === "due").length;
  const soon = active.filter((v) => v.service.state === "soon").length;
  const engines = active.reduce((t, v) => t + v.engines.length, 0);
  const staleHours = active
    .flatMap((v) => v.engines)
    .filter(
      (e) =>
        e.hours === null ||
        !e.hoursAt ||
        (Date.parse(today) - e.hoursAt.getTime()) / 86_400_000 > 180,
    ).length;

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Vessels"
        description={`Customers' boats and engines. Service falls due at ${SERVICE_HOURS} engine hours or ${SERVICE_MONTHS} months after the last job card, whichever comes first.`}
        action={
          <ButtonLink icon={Plus} href={`${base}?new=1`}>
            New vessel
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-5">
        <MetricStrip
          metrics={[
            {
              label: "Boats",
              value: String(active.length),
              hint: `${engines} engine${engines === 1 ? "" : "s"}`,
            },
            {
              label: "Service due",
              value: String(due),
              hint: soon
                ? `${soon} more within 30 days or 10 h`
                : "none coming up",
              tone: due ? "danger" : "default",
              href: withParams(base, { show: "service" }),
            },
            {
              label: "No service here yet",
              value: String(counts.never),
              hint: "no finished job card to count from",
              href: withParams(base, { show: "never" }),
            },
            {
              label: "Engine hours to update",
              value: String(staleHours),
              hint: "missing or older than 6 months",
            },
          ]}
        />

        <IndexFrame
          views={VIEWS.map((v) => (
            <ViewTab
              key={v}
              href={withParams(base, {
                q: q || null,
                show: v === "all" ? null : v,
              })}
              active={show === v}
              label={VIEW_LABEL[v]}
              count={counts[v]}
              tone={v === "service" ? "amber" : undefined}
            />
          ))}
          toolbar={
            <SearchBar
              action={base}
              defaultValue={q}
              placeholder="Name, owner, model, registration or serial"
              keep={{ show: show === "all" ? undefined : show }}
            />
          }
        >
          {shown.length === 0 ? (
            <p className="px-4 py-12 text-center text-[13px] text-muted">
              {needle
                ? `No vessel matches "${q}" here.`
                : show === "service"
                  ? "No boat is due for service."
                  : show === "all"
                    ? "No vessels yet. Add your customers' boats to keep their service history in one place."
                    : `No boats in "${VIEW_LABEL[show]}".`}
            </p>
          ) : (
            <>
              <div className="relative overflow-x-auto max-md:hidden">
                <table className={table.table}>
                  <thead>
                    <tr>
                      <th scope="col" className={table.th}>
                        Vessel
                      </th>
                      <th scope="col" className={table.th}>
                        Owner
                      </th>
                      <th scope="col" className={`${table.th} max-xl:hidden`}>
                        Engines
                      </th>
                      <th scope="col" className={table.th}>
                        Last service
                      </th>
                      <th scope="col" className={table.th}>
                        Service
                      </th>
                      <th scope="col" className={`${table.th} w-36`}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((v) => {
                      const owner = v.customer
                        ? people.get(v.customer.id)
                        : undefined;
                      const badge = STATE_BADGE[v.service.state];
                      const wa =
                        (v.service.state === "due" ||
                          v.service.state === "soon") &&
                        owner
                          ? whatsappLink(
                              owner.phone,
                              serviceMessage(
                                owner.contactName ?? owner.name,
                                v.name,
                                v.service,
                                COMPANIES[slug].name,
                              ),
                            )
                          : null;
                      return (
                        <OpenRow
                          key={v.id}
                          href={`${base}/${v.id}`}
                          className={`${table.tr} ${v.active ? "" : "text-muted"}`}
                        >
                          <td className={`${table.td} max-w-[240px]`}>
                            <Link
                              href={`${base}/${v.id}`}
                              className="font-medium text-foreground hover:underline"
                            >
                              {v.name}
                            </Link>
                            <span className="block truncate text-xs text-muted">
                              {[
                                v.type,
                                [v.make, v.model].filter(Boolean).join(" "),
                                v.lengthM ? `${v.lengthM} m` : null,
                                v.year,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </td>
                          <td className={`${table.td} max-w-[220px]`}>
                            <span className="block truncate text-foreground">
                              {v.customer?.name ?? "—"}
                            </span>
                            {v.homePort && (
                              <span className="block truncate text-xs text-muted">
                                {v.homePort}
                              </span>
                            )}
                          </td>
                          <td
                            className={`${table.td} max-w-[300px] max-xl:hidden`}
                          >
                            {v.engines.length === 0 ? (
                              <span className="text-subtle">—</span>
                            ) : (
                              v.engines.map((e) => (
                                <span
                                  key={e.id}
                                  className="block truncate text-[12.5px] text-foreground"
                                >
                                  {e.position}:{" "}
                                  {[e.make, e.model]
                                    .filter(Boolean)
                                    .join(" ") || "—"}
                                  <span className="sounding text-muted">
                                    {e.hours !== null
                                      ? ` · ${e.hours} h`
                                      : " · hours not known"}
                                  </span>
                                </span>
                              ))
                            )}
                          </td>
                          <td className={`${table.td} whitespace-nowrap`}>
                            {v.service.last ? (
                              <>
                                <span className="text-foreground">
                                  {day.format(
                                    new Date(
                                      `${v.service.last.date}T00:00:00Z`,
                                    ),
                                  )}
                                </span>
                                <span className="block text-xs text-muted">
                                  {v.service.last.number}
                                  {v.service.last.hours !== null
                                    ? ` · ${v.service.last.hours} h`
                                    : ""}
                                </span>
                              </>
                            ) : (
                              <span className="text-subtle">—</span>
                            )}
                          </td>
                          <td className={`${table.td} whitespace-nowrap`}>
                            {v.service.state === "unknown" ? (
                              <span className="text-[12.5px] text-subtle">
                                No service here yet
                              </span>
                            ) : (
                              <>
                                <Badge tone={badge.tone}>{badge.label}</Badge>
                                <span className="block text-xs text-muted">
                                  {serviceSummary(v.service)}
                                </span>
                              </>
                            )}
                          </td>
                          <td className={`${table.td} text-right`}>
                            <span className="inline-flex items-center justify-end gap-1">
                              {wa && (
                                <a
                                  href={wa}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-md border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-surface-2"
                                  aria-label={`Message ${v.customer?.name} on WhatsApp about the service`}
                                >
                                  WhatsApp
                                </a>
                              )}
                              <PeekButton
                                href={`${base}/${v.id}`}
                                label={v.name}
                              />
                            </span>
                          </td>
                        </OpenRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-border md:hidden">
                {shown.map((v) => (
                  <li key={v.id}>
                    <Link
                      href={`${base}/${v.id}`}
                      data-nav-row
                      className="flex items-center gap-3 px-4 py-3 active:bg-surface-2"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-foreground">
                          {v.name}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {v.customer?.name ?? "No owner"} ·{" "}
                          {serviceSummary(v.service)}
                        </span>
                      </span>
                      {v.service.state !== "unknown" && (
                        <Badge tone={STATE_BADGE[v.service.state].tone}>
                          {STATE_BADGE[v.service.state].label}
                        </Badge>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </IndexFrame>
      </div>

      {search.new && (
        <Modal title="New vessel" closeHref={base} size="xl">
          <VesselForm
            key={crypto.randomUUID()}
            companySlug={slug}
            customers={customers.map((c) => ({ id: c.id, name: c.name }))}
            defaultCustomerId={search.customer}
          />
        </Modal>
      )}
    </>
  );
}

export default function VesselsPage({
  params,
  searchParams,
}: PageProps<"/c/[company]/vessels">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading vessels…</p>}>
      <VesselsContent
        params={params}
        searchParams={searchParams as Promise<Search>}
      />
    </Suspense>
  );
}
