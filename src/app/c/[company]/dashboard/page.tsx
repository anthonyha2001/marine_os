import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FilePlus2,
  FileText,
  Hammer,
  MessageCircle,
  Package,
  Receipt,
  ScanBarcode,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { requireCompany } from "@/lib/auth";
import { todayData, type TodayData } from "@/lib/data/today";
import type { AgendaKind } from "@/lib/dashboard/compute";
import { formatMoney } from "@/lib/money";
import { hasPos } from "@/lib/pos";
import { COMPANIES, type CompanySlug } from "@/lib/permissions";
import { Badge, primaryButton, secondaryButton } from "@/components/ui";
import { Card, CardLink, MetricStrip, table, type Metric } from "@/components/kit";
import { MoneyChart } from "./money-chart";

const money = formatMoney;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const dayLong = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dayShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const AGENDA_ICON: Record<AgendaKind, { icon: LucideIcon; tone: string }> = {
  visit: { icon: CalendarDays, tone: "bg-blue-50 text-blue-700" },
  job: { icon: Hammer, tone: "bg-amber-50 text-amber-700" },
  offer: { icon: FileText, tone: "bg-surface-3 text-muted" },
  "cheque-in": { icon: ArrowDownLeft, tone: "bg-green-50 text-green-700" },
  "cheque-out": { icon: ArrowUpRight, tone: "bg-red-50 text-red-700" },
  bill: { icon: Receipt, tone: "bg-red-50 text-red-700" },
};

function change(c: number | null) {
  if (c === null) return null;
  return `${c >= 0 ? "▲" : "▼"} ${Math.abs(c)}%`;
}

/** Lebanese numbers as WhatsApp wants them: digits only, country code first. */
function whatsapp(phone: string | null, text: string) {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "").replace(/^0+/, "");
  if (digits.length < 7) return null;
  return `https://wa.me/${digits.startsWith("961") || digits.length > 10 ? digits : `961${digits}`}?text=${encodeURIComponent(text)}`;
}

/** One sentence under the greeting: the day in a line, only the parts that apply. */
function daySummary(d: TodayData) {
  const parts: string[] = [];
  const visits = d.agendaCounts.visits;
  if (d.may.workshop) parts.push(visits ? `${plural(visits, "visit")} today` : "no visits booked today");
  if (d.may.invoices && d.pulse.overdue > 0) parts.push(`${money(d.pulse.overdue)} overdue`);
  if (d.may.workshop && d.pulse.workshop.late > 0) parts.push(`${plural(d.pulse.workshop.late, "job")} past due`);
  const red = d.notices.filter((n) => n.tone === "red").length;
  if (red > 0 && parts.length < 3) parts.push(`${red} urgent ${red === 1 ? "item" : "items"}`);
  return parts.join(" · ");
}

async function Today({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { user, slug } = await requireCompany(company);
  const d = await todayData(user, slug as CompanySlug);
  const c = `/c/${slug}`;
  const { pulse, may } = d;

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Beirut" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const summary = daySummary(d);

  const metrics: Metric[] = [];
  if (may.invoices) {
    metrics.push({
      label: "Sales this month",
      value: money(pulse.sales.now),
      hint: pulse.sales.change === null ? "nothing last month to compare" : `${change(pulse.sales.change)} vs same days last month`,
      href: `${c}/invoices`,
    });
    metrics.push({ label: "Collected this month", value: money(pulse.collected.now), hint: `${money(pulse.collected.before)} by this day last month`, href: `${c}/finance/receipts` });
    metrics.push({
      label: "Customers owe",
      value: money(pulse.owed),
      hint: pulse.overdue > 0 ? `${money(pulse.overdue)} overdue` : "nothing overdue",
      tone: pulse.overdue > 0 ? "danger" : "default",
      href: `${c}/customers?view=overdue`,
    });
  }
  if (may.offers) {
    metrics.push({
      label: "Offers waiting",
      value: money(pulse.pipeline.total),
      hint: [plural(pulse.pipeline.count, "offer"), pulse.pipeline.expired ? `${pulse.pipeline.expired} expired` : null, pulse.pipeline.win ? `${pulse.pipeline.win.rate}% won lately` : null].filter(Boolean).join(" · "),
      href: `${c}/offers?show=waiting&sort=valid`,
    });
  }
  if (may.workshop) {
    metrics.push({
      label: "In the workshop",
      value: String(pulse.workshop.open),
      hint: [pulse.workshop.late ? `${pulse.workshop.late} past due` : null, pulse.workshop.cycleDays !== null ? `jobs take ~${pulse.workshop.cycleDays} days` : null].filter(Boolean).join(" · ") || "job cards open",
      tone: pulse.workshop.late ? "danger" : "default",
      href: `${c}/workshop`,
    });
  }

  const outIn = d.outlook ? d.outlook.reduce((s, w) => s + w.in, 0) : 0;
  const outOut = d.outlook ? d.outlook.reduce((s, w) => s + w.out, 0) : 0;
  const ageTotal = d.ageing ? d.ageing.reduce((s, a) => s + a.amount, 0) : 0;
  const AGE_TONE = ["bg-blue-500", "bg-amber-400", "bg-amber-600", "bg-red-500", "bg-red-700"];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pb-5">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium text-brand">
            {COMPANIES[slug].name}
          </p>
          <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-navy">
            {greeting}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {dayLong.format(new Date(`${d.today}T00:00:00Z`))}
            {summary && <> · {summary}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {may.invoices && hasPos(slug) && (
            <Link href={`${c}/pos`} className={secondaryButton}>
              <ScanBarcode className="size-4" aria-hidden /> Open the till
            </Link>
          )}
          {may.workshop && (
            <Link href={`${c}/workshop/new`} className={secondaryButton}>
              <Hammer className="size-4" aria-hidden /> Job card
            </Link>
          )}
          {may.offers && (
            <Link href={`${c}/offers/new`} className={primaryButton}>
              <FilePlus2 className="size-4" aria-hidden /> New offer
            </Link>
          )}
        </div>
      </header>

      {metrics.length > 0 && <MetricStrip metrics={metrics} />}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* ---------------------------------------------------------------- agenda */}
          <Card title="Next 7 days" icon={CalendarDays} flush action={may.workshop ? <CardLink href={`${c}/appointments`}>Calendar</CardLink> : undefined}>
            {d.agenda.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted">Nothing scheduled this week: no visits, job deadlines, cheques or bills due.</p>
            ) : (
              <div className="divide-y divide-border">
                {d.agenda.map((g) => (
                  <section key={g.day} className="px-4 py-2.5">
                    <h3 className={`mb-1 text-[12px] font-medium ${g.label === "Today" ? "text-brand" : "text-muted"}`}>{g.label}</h3>
                    <ul>
                      {g.items.map((it) => {
                        const k = AGENDA_ICON[it.kind];
                        return (
                          <li key={it.key}>
                            <Link href={it.href} data-nav-row className="-mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
                              <span className="sounding w-11 shrink-0 text-[12px] text-subtle">{it.time ?? ""}</span>
                              <span className={`flex size-6 shrink-0 items-center justify-center rounded-md ${k.tone}`}>
                                <k.icon className="size-3.5" aria-hidden />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-medium text-foreground">{it.title}</span>
                                <span className="block truncate text-xs text-muted">{it.detail}</span>
                              </span>
                              {it.amount !== undefined && <span className="sounding shrink-0 text-[13px] text-foreground">{money(it.amount)}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </Card>

          {/* ---------------------------------------------------------------- cash outlook */}
          {d.outlook && (
            <Card title="Cash outlook · next 8 weeks" action={may.accounting ? <CardLink href={`${c}/finance/cash`}>Cash & bank</CardLink> : undefined}>
              <p className="mb-3 text-[12.5px] text-muted">
                From what is already on the books: invoices and cheques due to us, supplier bills and our cheques due out. Late amounts count in this week.
                <span className="mt-1 block text-foreground">
                  Expected in <span className="sounding font-semibold">{money(outIn)}</span> · out <span className="sounding font-semibold">{money(outOut)}</span> · net{" "}
                  <span className={`sounding font-semibold ${outIn - outOut < 0 ? "text-danger" : "text-success"}`}>{money(outIn - outOut)}</span>
                </span>
              </p>
              <MoneyChart
                data={d.outlook.map((w) => ({ label: w.label, invoiced: w.in, purchases: w.out }))}
                labels={{ invoiced: "Expected in", purchases: "Expected out", empty: "Nothing due in or out in the next 8 weeks" }}
                emptyHint="The outlook fills in as invoices, bills and cheques with due dates are recorded."
              />
            </Card>
          )}

          {/* ---------------------------------------------------------------- workshop floor */}
          {may.workshop && (
            <Card title="In the workshop" icon={Wrench} count={d.floorTotal} flush action={<CardLink href={`${c}/workshop`}>All job cards</CardLink>}>
              {d.floor.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-muted">No job cards open. The workshop is clear.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className={table.table}>
                    <thead>
                      <tr>
                        <th scope="col" className={table.th}>Job card</th>
                        <th scope="col" className={table.th}>Boat</th>
                        <th scope="col" className={`${table.th} max-md:hidden`}>Technician</th>
                        <th scope="col" className={table.thNum}>Days in</th>
                        <th scope="col" className={`${table.th} max-sm:hidden`}>Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.floor.map(({ job, days, late }) => (
                        <tr key={job.id} className={`${table.tr} relative`}>
                          <td className={`${table.td} whitespace-nowrap`}>
                            <Link href={`${c}/workshop/${job.id}`} data-nav-row className="font-medium text-foreground before:absolute before:inset-0 before:content-['']">
                              {job.number}
                            </Link>
                          </td>
                          <td className={`${table.td} max-w-[220px]`}>
                            <span className="block truncate">{job.vessel?.name ?? "—"}</span>
                            <span className="block truncate text-xs text-muted">{job.customerName}</span>
                          </td>
                          <td className={`${table.td} text-muted max-md:hidden`}>{job.technician || "—"}</td>
                          <td className={`${table.tdNum} ${late ? "font-medium text-danger sm:text-foreground" : days > 14 ? "font-medium text-foreground" : "text-muted"}`}>{days}</td>
                          <td className={`${table.td} whitespace-nowrap max-sm:hidden`}>
                            {job.dueDate ? late ? <Badge tone="red">Late · {dayShort.format(job.dueDate)}</Badge> : <span className="text-muted">{dayShort.format(job.dueDate)}</span> : <span className="text-subtle">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* ---------------------------------------------------------------- side column */}
        <aside className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <Card title="Needs attention" icon={AlertTriangle} count={d.notices.length || undefined} flush>
            {d.notices.length === 0 ? (
              <p className="flex items-center gap-2 px-4 py-4 text-[13px] text-muted">
                <CheckCircle2 className="size-4 text-success" aria-hidden /> All clear: nothing overdue or running low.
              </p>
            ) : (
              <ul className="py-1">
                {d.notices.map((n) => (
                  <li key={n.href + n.label}>
                    <Link href={n.href} data-nav-row className="flex items-start gap-3 px-4 py-2 hover:bg-surface-2">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.tone === "red" ? "bg-red-500" : n.tone === "amber" ? "bg-amber-500" : "bg-blue-500"}`} aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-foreground">{n.label}</span>
                        <span className="block text-xs text-muted">{n.detail}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {d.ageing && ageTotal > 0 && (
            <Card title="Who owes, by lateness" footer={<CardLink href={`${c}/customers?view=owing&sort=due`}>Customers who owe</CardLink>}>
              {pulse.dso !== null && (
                <p className="mb-3 text-[12.5px] text-muted">
                  Customers take <span className="sounding font-semibold text-foreground">~{pulse.dso} days</span> to pay on average (what they owe vs. the last 90 days of sales).
                </p>
              )}
              <div className="flex h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label="What customers owe, by days past due">
                {d.ageing.map((a, i) => a.amount > 0 && <span key={a.label} className={AGE_TONE[i]} style={{ width: `${(a.amount / ageTotal) * 100}%` }} />)}
              </div>
              <ul className="mt-3 grid gap-1.5 text-[12.5px]">
                {d.ageing.map((a, i) => (
                  <li key={a.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-muted">
                      <span className={`size-2 rounded-full ${a.amount > 0 ? AGE_TONE[i] : "bg-surface-3"}`} aria-hidden />
                      {i === 0 ? a.label : `${a.label} late`}
                    </span>
                    <span className={`sounding ${a.amount > 0 ? "text-foreground" : "text-subtle"}`}>{a.amount > 0 ? money(a.amount) : "—"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {may.workshop && (
            <Card title="Due for service" icon={MessageCircle} count={d.serviceDueTotal || undefined} flush>
              {d.serviceDue.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-muted">No boat is past its yearly service. Boats show here 11 months after their last job card.</p>
              ) : (
                <ul className="py-1">
                  {d.serviceDue.map((s) => {
                    const owner = s.vessel.customer?.name ?? "the owner";
                    const wa = whatsapp(s.phone, `Hello ${owner}, it has been ${s.months} months since ${s.vessel.name}'s last service with ${COMPANIES[slug].name}. Shall we book the next one?`);
                    return (
                      <li key={s.vessel.id} className="flex items-center gap-3 px-4 py-2">
                        <Link href={`${c}/vessels/${s.vessel.id}`} className="min-w-0 flex-1 hover:underline">
                          <span className="block truncate text-[13px] font-medium text-foreground">{s.vessel.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {owner} · last service {s.months} months ago
                          </span>
                        </Link>
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer" className="shrink-0 rounded-md border border-border-strong/70 px-2 py-1 text-xs font-medium text-foreground hover:bg-surface-2" aria-label={`Message ${owner} on WhatsApp`}>
                            WhatsApp
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}

          {may.inventory && (
            <Card title="Running low" icon={Package} count={d.lowStockTotal || undefined} flush action={<CardLink href={`${c}/inventory?status=low`}>Stock</CardLink>}>
              {d.lowStock.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-muted">Every product is above its minimum.</p>
              ) : (
                <ul className="py-1">
                  {d.lowStock.map((p) => (
                    <li key={p.id}>
                      <Link href={`${c}/inventory/${p.id}`} data-nav-row className="flex items-center gap-3 px-4 py-2 hover:bg-surface-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-foreground">{p.name}</span>
                          <span className="block text-xs text-muted">
                            #{p.code} · min {p.minQuantity}
                          </span>
                        </span>
                        <span className="sounding text-[13px] text-foreground">{p.stock}</span>
                        <Badge tone={p.status === "out" ? "red" : "amber"}>{p.status === "out" ? "Out" : "Low"}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading today" className="animate-pulse">
      <div className="h-3 w-40 rounded bg-surface-3" />
      <div className="mt-2 h-7 w-72 rounded bg-surface-3" />
      <div className="mt-2 h-3 w-96 max-w-full rounded bg-surface-3" />
      <div className="mt-6 h-[78px] rounded-lg bg-surface-3" />
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          <div className="h-64 rounded-lg bg-surface-3" />
          <div className="h-72 rounded-lg bg-surface-3" />
        </div>
        <div className="grid gap-4">
          <div className="h-48 rounded-lg bg-surface-3" />
          <div className="h-40 rounded-lg bg-surface-3" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage({ params }: PageProps<"/c/[company]/dashboard">) {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <Today params={params} />
    </Suspense>
  );
}
