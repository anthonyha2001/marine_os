import { Suspense } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { ACTION_LABEL, ACTION_TONE, ENTITY_LABEL, byDay, recordHref } from "@/lib/activity";
import { companyIdFor } from "@/lib/data/inventory";
import { businessToday, dayFormat, parseDay, parseDayEnd } from "@/lib/dates";
import { withParams } from "@/lib/url";
import { COMPANIES } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Badge, EmptyState, PageHeader, inputClass, secondaryButton } from "@/components/ui";
import { IndexFrame, ViewTab } from "@/components/kit";
import { PeriodFilter } from "../finance/finance-ui";

// Audit log as a timeline (D-071), after Shopify's store activity log: filter by person, record
// type and dates, each entry opens its record. Read fresh: it is the record of what happened.

type Search = { user?: string; entity?: string; q?: string; from?: string; to?: string; action?: string; more?: string };
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });
const ACTIONS = ["CREATE", "UPDATE", "DELETE", "SEND"] as const;
const PAGE = 200;

async function AuditContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "audit");
  const base = `/c/${slug}/audit`;
  const companyId = await companyIdFor(slug);
  const fromStr = search.from || `${businessToday().slice(0, 4)}-01-01`;
  const toStr = search.to || businessToday();
  const from = parseDay(fromStr);
  const to = parseDayEnd(toStr);
  const q = (search.q ?? "").trim();
  const action = ACTIONS.find((a) => a === search.action);
  const take = search.more ? PAGE * 5 : PAGE;
  const keep = { user: search.user, entity: search.entity, q: search.q, from: search.from, to: search.to };
  // Every condition in AND, so a text search can never drop the company filter.
  const where = {
    AND: [
      { OR: [{ companyId }, { companyId: null }] },
      ...(search.user ? [{ userId: search.user }] : []),
      ...(search.entity ? [{ entity: search.entity }] : []),
      ...(q ? [{ OR: [{ label: { contains: q, mode: "insensitive" as const } }, { details: { contains: q, mode: "insensitive" as const } }] }] : []),
      ...(from || to ? [{ createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }] : []),
    ],
  };
  const [rows, counts, users] = await Promise.all([
    prisma.auditLog.findMany({ where: action ? { AND: [...where.AND, { action }] } : where, orderBy: { createdAt: "desc" }, take }),
    prisma.auditLog.groupBy({ by: ["action"], where, _count: { _all: true } }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const countOf = (a?: string) => (a ? (counts.find((c) => c.action === a)?._count._all ?? 0) : counts.reduce((s, c) => s + c._count._all, 0));
  const days = byDay(rows);

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Audit log"
        description="Who created, changed, sent or deleted what, and when. Written automatically; shared records (products, customers…) appear in both companies."
      />
      <div className="mt-6">
        <PeriodFilter action={base} from={fromStr} to={toStr} keep={{ user: search.user, entity: search.entity, q: search.q, action: search.action }} />
      </div>

      <form action={base} className="mt-3 flex flex-wrap items-center gap-2">
        {search.from && <input type="hidden" name="from" value={search.from} />}
        {search.to && <input type="hidden" name="to" value={search.to} />}
        {action && <input type="hidden" name="action" value={action} />}
        <div className="w-44">
          <select name="user" defaultValue={search.user ?? ""} aria-label="Person" className={`${inputClass} h-9 text-[13px]`}>
            <option value="">Everyone</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-44">
          <select name="entity" defaultValue={search.entity ?? ""} aria-label="Record type" className={`${inputClass} h-9 text-[13px]`}>
            <option value="">All records</option>
            {Object.entries(ENTITY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="w-48">
          <input name="q" defaultValue={q} placeholder="Number or name" aria-label="Number or name" className={`${inputClass} h-9 text-[13px]`} />
        </div>
        <button type="submit" className={`${secondaryButton} h-9`}>
          Filter
        </button>
      </form>
      <div className="mt-4">
        <IndexFrame
          views={
            <>
              <ViewTab href={withParams(base, { ...keep, action: null })} active={!action} label="All" count={countOf()} />
              {ACTIONS.map((a) => (
                <ViewTab key={a} href={withParams(base, { ...keep, action: a })} active={action === a} label={ACTION_LABEL[a]} count={countOf(a)} tone={a === "DELETE" ? "red" : undefined} />
              ))}
            </>
          }
          footer={
            rows.length === take ? (
              search.more ? (
                <p className="text-xs text-muted">Showing the latest {take}. Narrow the dates or filters to see older entries.</p>
              ) : (
                <Link href={withParams(base, { ...keep, action, more: "1" })} scroll={false} className="text-sm font-medium text-brand hover:underline">
                  Show more
                </Link>
              )
            ) : undefined
          }
        >
          {days.length === 0 ? (
            <EmptyState icon={History} title="Nothing recorded for this filter" />
          ) : (
            <div className="divide-y divide-border">
              {days.map((d) => (
                <section key={d.day} aria-label={dayFormat.format(new Date(`${d.day}T00:00:00Z`))}>
                  <h2 className="sticky top-12 z-[1] border-b border-border bg-surface-2 px-4 py-1.5 text-xs font-medium text-muted">{dayFormat.format(new Date(`${d.day}T00:00:00Z`))}</h2>
                  <ol>
                    {d.rows.map((r) => {
                      const href = recordHref(slug, r.entity, r.entityId, r.action);
                      const label = r.label ?? "—";
                      return (
                        <li key={r.id} className="grid grid-cols-[3.25rem_1fr] gap-x-3 px-4 py-2.5 text-[13px] sm:grid-cols-[3.25rem_9rem_1fr]">
                          <span className="sounding pt-0.5 text-xs text-subtle">{time.format(r.createdAt)}</span>
                          <span className="hidden truncate font-medium text-foreground sm:block">{r.userName ?? (r.userId ? "—" : "Customer / system")}</span>
                          <div className="col-start-2 min-w-0 sm:col-start-3">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <Badge tone={ACTION_TONE[r.action] ?? "gray"}>{ACTION_LABEL[r.action] ?? r.action}</Badge>
                              <span className="text-xs text-muted">{ENTITY_LABEL[r.entity] ?? r.entity}</span>
                              {href ? (
                                <Link href={href} className="font-medium text-brand hover:underline">
                                  {label}
                                </Link>
                              ) : (
                                <span className="font-medium text-foreground">{label}</span>
                              )}
                              <span className="text-xs text-subtle sm:hidden">· {r.userName ?? "System"}</span>
                            </p>
                            {r.details && <p className="mt-0.5 break-words text-muted">{r.details}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function AuditPage({ params, searchParams }: PageProps<"/c/[company]/audit">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading the audit log…</p>}>
      <AuditContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
