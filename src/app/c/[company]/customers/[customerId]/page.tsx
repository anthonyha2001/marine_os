import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Hammer,
  HandCoins,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Receipt,
  Sailboat,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import { lastServices, vesselService } from "@/lib/dashboard/compute";
import { serviceSummary } from "@/lib/service-message";
import { payHref, withParams } from "@/lib/url";
import { NewAppointmentDialog, NewJobCardDialog, NewOfferDialog, NewVesselDialog } from "@/components/create-dialogs";
import { requireModule } from "@/lib/auth";
import { listAppointments } from "@/lib/data/appointments";
import { APPOINTMENT_STATUS } from "@/lib/data/portal";
import { invoicesWithBalance, listReceipts } from "@/lib/data/ledger";
import { listCustomers, listOffers } from "@/lib/data/sales";
import { listVessels } from "@/lib/data/vessels";
import { JOB_STATUS, isActiveJob, listJobCards } from "@/lib/data/workshop";
import { dayFormat } from "@/lib/dates";
import { formatMoney, round2 } from "@/lib/money";
import { OFFER_STATUSES } from "@/lib/offers";
import { canAccessModule } from "@/lib/permissions";
import { PortalLinkButton } from "@/components/share-link";
import { SendButton } from "@/components/send-button";
import { Modal } from "@/components/modal";
import { InvoiceDialog, OfferDialog } from "@/components/document-dialogs";
import { JobCardDialog } from "@/components/job-dialogs";
import { Badge, cardClass, primaryButton, secondaryButton, secondaryButtonSm, type Tone } from "@/components/ui";
import { Card, CardLink, Facts, MetricStrip, RecordHeader, RecordLayout, RecordTabs, ViewTab, table, type Metric } from "@/components/kit";
import { CustomerForm } from "../customer-form";
import { RecordHistory } from "@/components/record-history";

const OFFER_TONE: Record<string, Tone> = { DRAFT: "gray", SENT: "blue", ACCEPTED: "green", REJECTED: "red" };
const JOB_TONE: Record<string, Tone> = { OPEN: "blue", IN_PROGRESS: "amber", DONE: "green", CANCELLED: "gray" };
const AP_TONE: Record<string, Tone> = { REQUESTED: "amber", CONFIRMED: "blue", DONE: "green", DECLINED: "gray", CANCELLED: "gray" };

/** An offer sent this many days ago without an answer is worth a follow-up call. */
const FOLLOW_UP_DAYS = 14;
const TABS = ["overview", "invoices", "offers", "jobs", "payments", "appointments"] as const;
type Tab = (typeof TABS)[number];

type Search = { tab?: string; edit?: string; inv?: string; offer?: string; job?: string; invoice?: string; create?: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const money = formatMoney;

/** Lebanese numbers as WhatsApp wants them: digits only, country code first. */
function whatsappNumber(phone: string) {
  const digits = phone.replace(/[^\d]/g, "").replace(/^0+/, "");
  if (digits.length < 7) return null;
  return digits.startsWith("961") || digits.length > 10 ? digits : `961${digits}`;
}

type Event = { key: string; date: Date; icon: LucideIcon; title: string; detail: string; amount?: string; tone?: "danger" | "success"; href: string };
type Attention = { key: string; icon: LucideIcon; tone: "red" | "amber" | "blue"; title: string; detail: string; href: string; scroll?: boolean };

async function CustomerContent({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; customerId: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ company, customerId }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "customers");
  const may = {
    offers: canAccessModule(user, slug, "offers"),
    invoices: canAccessModule(user, slug, "invoices"),
    workshop: canAccessModule(user, slug, "workshop"),
    accounting: canAccessModule(user, slug, "accounting"),
  };
  const [customers, vessels, offers, invoices, receipts, jobs, appointments] = await Promise.all([
    listCustomers(),
    listVessels(),
    may.offers ? listOffers(slug) : [],
    may.invoices ? invoicesWithBalance(slug) : [],
    may.invoices ? listReceipts(slug) : [],
    listJobCards(slug), // also for each boat's service status
    may.workshop ? listAppointments(slug) : [],
  ]);
  const customer = customers.find((c) => c.id === customerId);
  if (!customer) notFound();

  // Documents point at the customer by id; older ones typed by name only are matched by name.
  const name = customer.name.trim().toLowerCase();
  const mine = (d: { customerId: string | null; customerName: string }) =>
    d.customerId === customer.id || (!d.customerId && d.customerName.trim().toLowerCase() === name);

  const c = `/c/${slug}`;
  const base = `${c}/customers/${customer.id}`;
  const today = iso(new Date());
  const year = today.slice(0, 4);
  const day = (d: Date) => dayFormat.format(d);

  const allowed: Record<Tab, boolean> = { overview: true, invoices: may.invoices, offers: may.offers, jobs: may.workshop, payments: may.invoices, appointments: may.workshop };
  const tab: Tab = TABS.includes(search.tab as Tab) && allowed[search.tab as Tab] ? (search.tab as Tab) : "overview";
  // Where dialogs return to: the same tab.
  const here = tab === "overview" ? base : `${base}?tab=${tab}`;
  const open = (key: string, id: string) => withParams(here, { [key]: id });

  const lastService = lastServices(jobs);
  // Each boat's service: 100 engine hours or 12 months since its last finished job card here.
  const boats = vessels.filter((v) => v.customer?.id === customer.id).map((v) => ({ ...v, service: vesselService(v.engines, lastService.get(v.id) ?? null, today) }));
  const myOffers = offers.filter(mine);
  const myInvoices = invoices.filter(mine);
  const myReceipts = receipts.filter(mine).filter((r) => r.status !== "CANCELLED");
  const myJobs = jobs.filter(mine);
  const myAppointments = appointments.filter(mine);

  // ------------------------------------------------------------------ money
  const unpaid = myInvoices.filter((i) => i.balance > 0);
  const due = round2(unpaid.reduce((s, i) => s + i.balance, 0));
  const lateInvoices = unpaid.filter((i) => iso(i.dueDate) < today);
  const overdue = round2(lateInvoices.reduce((s, i) => s + i.balance, 0));
  const salesThisYear = round2(myInvoices.filter((i) => iso(i.invoiceDate).startsWith(year)).reduce((s, i) => s + i.totalTTC, 0));
  const salesLastYear = round2(myInvoices.filter((i) => iso(i.invoiceDate).startsWith(String(Number(year) - 1))).reduce((s, i) => s + i.totalTTC, 0));

  // Ageing of what is owed, by days past the due date.
  const buckets = [
    { label: "Not due yet", min: -Infinity, max: 0, amount: 0, tone: "bg-blue-500" },
    { label: "1–30 days late", min: 1, max: 30, amount: 0, tone: "bg-amber-400" },
    { label: "31–60 days late", min: 31, max: 60, amount: 0, tone: "bg-amber-600" },
    { label: "61–90 days late", min: 61, max: 90, amount: 0, tone: "bg-red-500" },
    { label: "Over 90 days late", min: 91, max: Infinity, amount: 0, tone: "bg-red-700" },
  ];
  for (const i of unpaid) {
    const late = daysBetween(iso(i.dueDate), today);
    const b = buckets.find((b) => late >= b.min && late <= b.max);
    if (b) b.amount = round2(b.amount + i.balance);
  }

  // How long they usually take to pay: invoice date to the day it was fully paid.
  const paidTimes = myInvoices.filter((i) => i.status === "PAID" && i.paidAt).map((i) => Math.max(0, daysBetween(iso(i.invoiceDate), iso(i.paidAt!))));
  const avgDaysToPay = paidTimes.length ? Math.round(paidTimes.reduce((s, d) => s + d, 0) / paidTimes.length) : null;

  // ------------------------------------------------------------------ work
  const openOffers = myOffers.filter((o) => o.status === "DRAFT" || o.status === "SENT");
  const openJobs = myJobs.filter((j) => isActiveJob(j.status));
  const upcoming = myAppointments
    .filter((a) => iso(a.date) >= today && (a.status === "REQUESTED" || a.status === "CONFIRMED"))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const invoicedJobs = new Set(invoices.map((i) => i.jobCardId).filter(Boolean));

  // ------------------------------------------------------------------ needs attention
  const attention: Attention[] = [];
  for (const i of [...lateInvoices].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())) {
    const late = daysBetween(iso(i.dueDate), today);
    attention.push({ key: `inv${i.id}`, icon: AlertTriangle, tone: "red", title: `${i.number} is ${plural(late, "day")} late`, detail: `${money(i.balance)} still to pay · due ${day(i.dueDate)}`, href: open("inv", i.id), scroll: false });
  }
  for (const o of myOffers.filter((o) => o.status === "SENT" && daysBetween(iso(o.offerDate), today) >= FOLLOW_UP_DAYS)) {
    const expired = iso(o.validUntil) < today;
    attention.push({
      key: `off${o.id}`,
      icon: Clock,
      tone: "amber",
      title: `${o.number}: no answer for ${plural(daysBetween(iso(o.offerDate), today), "day")}`,
      detail: `${money(o.totalTTC)}${expired ? ` · expired ${day(o.validUntil)}` : ` · valid until ${day(o.validUntil)}`} · worth a follow-up`,
      href: open("offer", o.id),
      scroll: false,
    });
  }
  for (const j of myJobs.filter((j) => j.status === "DONE" && !invoicedJobs.has(j.id))) {
    attention.push({ key: `job${j.id}`, icon: Hammer, tone: "amber", title: `${j.number} is finished but not invoiced`, detail: [j.vessel?.name, j.completedAt ? `done ${day(j.completedAt)}` : null].filter(Boolean).join(" · "), href: open("job", j.id), scroll: false });
  }
  for (const b of boats.filter((b) => b.active && (b.service.state === "due" || b.service.state === "soon"))) {
    attention.push({ key: `svc${b.id}`, icon: Sailboat, tone: b.service.state === "due" ? "red" : "amber", title: `${b.name}: service ${b.service.state === "due" ? "due" : "coming up"}`, detail: serviceSummary(b.service), href: `${c}/vessels/${b.id}` });
  }
  for (const a of upcoming.filter((a) => a.status === "REQUESTED")) {
    attention.push({ key: `ap${a.id}`, icon: CalendarDays, tone: "blue", title: `Booking request for ${day(a.date)}${a.time ? ` at ${a.time}` : ""}`, detail: [a.vessel?.name, a.reason].filter(Boolean).join(" · ") || "Waiting for you to confirm", href: `${c}/appointments?date=${iso(a.date)}` });
  }

  // ------------------------------------------------------------------ activity
  const events: Event[] = [
    ...myInvoices.map((i) => ({ key: `i${i.id}`, date: i.invoiceDate, icon: Receipt, title: `Invoice ${i.number}`, detail: i.balance > 0 ? `${money(i.balance)} open` : "Paid", amount: money(i.totalTTC), href: open("inv", i.id) })),
    ...myReceipts.map((r) => ({ key: `r${r.id}`, date: r.receivedAt, icon: HandCoins, title: `Payment ${r.number}`, detail: [r.method, r.invoice?.number].filter(Boolean).join(" · "), amount: money(r.amount), tone: "success" as const, href: r.invoice ? open("inv", r.invoice.id) : `${c}/finance/receipts?q=${encodeURIComponent(r.number)}` })),
    ...myOffers.map((o) => ({ key: `o${o.id}`, date: o.offerDate, icon: FileText, title: `Offer ${o.number}`, detail: [OFFER_STATUSES[o.status], o.subject].filter(Boolean).join(" · "), amount: money(o.totalTTC), href: open("offer", o.id) })),
    ...myJobs.map((j) => ({ key: `j${j.id}`, date: j.openedAt, icon: Hammer, title: `Job card ${j.number}`, detail: [JOB_STATUS[j.status], j.vessel?.name, j.complaint].filter(Boolean).join(" · "), href: open("job", j.id) })),
    ...myAppointments.map((a) => ({ key: `a${a.id}`, date: a.date, icon: CalendarDays, title: `Appointment${a.time ? ` at ${a.time}` : ""}`, detail: [APPOINTMENT_STATUS[a.status], a.vessel?.name, a.reason].filter(Boolean).join(" · "), href: `${c}/appointments?date=${iso(a.date)}` })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 12);

  const firstSeen = [customer.createdAt, ...myInvoices.map((i) => i.invoiceDate), ...myOffers.map((o) => o.offerDate)].reduce((a, b) => (b < a ? b : a));
  const wa = customer.phone ? whatsappNumber(customer.phone) : null;

  const metrics: Metric[] = [
    ...(may.invoices
      ? [
          { label: "Owes us", value: money(due), hint: overdue > 0 ? `${money(overdue)} overdue` : due > 0 ? "nothing overdue" : "paid up", tone: overdue > 0 ? ("danger" as const) : "default", href: `${base}?tab=invoices` } satisfies Metric,
          { label: `Sales ${year}`, value: money(salesThisYear), hint: `${money(salesLastYear)} in ${Number(year) - 1}`, href: `${base}?tab=invoices` } satisfies Metric,
        ]
      : []),
    ...(may.offers ? [{ label: "Open offers", value: String(openOffers.length), hint: money(round2(openOffers.reduce((s, o) => s + o.totalTTC, 0))), href: `${base}?tab=offers` } satisfies Metric] : []),
    ...(may.workshop ? [{ label: "Jobs in progress", value: String(openJobs.length), hint: plural(upcoming.length, "upcoming visit"), href: `${base}?tab=jobs` } satisfies Metric] : []),
  ];

  const tabs: { id: Tab; label: string; count?: number; tone?: "red" | "amber" }[] = [
    { id: "overview", label: "Overview", count: attention.length || undefined, tone: attention.some((a) => a.tone === "red") ? "red" : "amber" },
    { id: "invoices", label: "Invoices", count: myInvoices.length },
    { id: "offers", label: "Offers", count: myOffers.length },
    { id: "jobs", label: "Job cards", count: myJobs.length },
    { id: "payments", label: "Payments", count: myReceipts.length },
    { id: "appointments", label: "Appointments", count: myAppointments.length },
  ];

  return (
    <>
      <RecordHeader
        back={{ href: `${c}/customers`, label: "Customers" }}
        title={customer.name}
        badges={
          may.invoices &&
          (overdue > 0 ? <Badge tone="red">Overdue</Badge> : due > 0 ? <Badge tone="amber">Owes {money(due)}</Badge> : myInvoices.length > 0 ? <Badge tone="green">Paid up</Badge> : null)
        }
        meta={
          <>
            <span>Customer since {new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(firstSeen)}</span>
            <span aria-hidden>·</span>
            <span>{plural(boats.length, "boat")}</span>
            {customer.contactName && (
              <>
                <span aria-hidden>·</span>
                <span>Contact: {customer.contactName}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <Link href={withParams(here, { edit: "1" })} scroll={false} className={secondaryButton}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
            {may.accounting && (
              <Link href={payHref(here, "CUSTOMER", { customer: customer.id })} scroll={false} className={secondaryButton}>
                <HandCoins className="size-4" aria-hidden /> Receive payment
              </Link>
            )}
            {may.workshop && (
              <Link href={withParams(here, { create: "job" })} scroll={false} className={secondaryButton}>
                <Hammer className="size-4" aria-hidden /> Job card
              </Link>
            )}
            {may.offers && (
              <Link href={withParams(here, { create: "offer" })} scroll={false} className={primaryButton}>
                <FileText className="size-4" aria-hidden /> New offer
              </Link>
            )}
          </>
        }
      />

      <RecordLayout
        aside={
          <>
            <Card title="Contact" action={<CardLink href={withParams(here, { edit: "1" })} scroll={false}>Edit</CardLink>}>
              {customer.phone || customer.email ? (
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {customer.phone && (
                    <a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`} className={secondaryButtonSm}>
                      <Phone className="size-3.5" aria-hidden /> Call
                    </a>
                  )}
                  {wa && (
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className={secondaryButtonSm}>
                      <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
                    </a>
                  )}
                  {customer.email && (
                    <a href={`mailto:${customer.email}`} className={secondaryButtonSm}>
                      <Mail className="size-3.5" aria-hidden /> Email
                    </a>
                  )}
                </div>
              ) : null}
              <Facts
                items={[
                  { label: "Contact person", value: customer.contactName },
                  { label: "Phone", value: customer.phone && <span className="sounding">{customer.phone}</span> },
                  { label: "Email", value: customer.email },
                  { label: "Address", value: customer.address },
                  { label: "VAT number", value: customer.taxNumber && <span className="sounding">{customer.taxNumber}</span> },
                  { label: "Documents in", value: customer.pdfLanguage === "EN_AR" ? "English and Arabic" : "English" },
                ]}
              />
              {!customer.phone && !customer.email && !customer.address && (
                <p className="mt-3 text-[13px] text-muted">
                  No phone or email yet.{" "}
                  <Link href={withParams(here, { edit: "1" })} scroll={false} className="font-medium text-brand hover:underline">
                    Add them
                  </Link>
                </p>
              )}
            </Card>

            {may.invoices && (
              <Card
                title="Balance"
                footer={
                  may.accounting && (
                    <Link href={`${c}/finance/statements?type=customer&party=${customer.id}`} className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline">
                      <ScrollText className="size-3.5" aria-hidden /> Statement of account
                    </Link>
                  )
                }
              >
                <p className="sounding text-[22px] font-semibold leading-7 text-foreground">{money(due)}</p>
                <p className="text-[12px] text-muted">
                  {due > 0 ? `on ${plural(unpaid.length, "open invoice")}` : "Nothing owed"}
                  {avgDaysToPay !== null && ` · usually pays in ${plural(avgDaysToPay, "day")}`}
                </p>
                {due > 0 && (
                  <>
                    <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label="What is owed, by how late it is">
                      {buckets.map((b) => b.amount > 0 && <span key={b.label} className={b.tone} style={{ width: `${(b.amount / due) * 100}%` }} />)}
                    </div>
                    <ul className="mt-3 grid gap-1.5 text-[12.5px]">
                      {buckets.map((b) => (
                        <li key={b.label} className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-muted">
                            <span className={`size-2 rounded-full ${b.amount > 0 ? b.tone : "bg-surface-3"}`} aria-hidden />
                            {b.label}
                          </span>
                          <span className={`sounding ${b.amount > 0 ? "text-foreground" : "text-subtle"}`}>{b.amount > 0 ? money(b.amount) : "—"}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            )}

            <Card title="Boats" icon={Sailboat} count={boats.length} flush action={<CardLink href={withParams(here, { create: "boat" })} scroll={false}>Add boat</CardLink>}>
              {boats.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-muted">No boats saved for this customer.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {boats.map((v) => (
                    <li key={v.id}>
                      <Link href={`${c}/vessels/${v.id}`} data-nav-row className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2">
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium text-foreground">{v.name}</span>
                          <span className="block truncate text-xs text-muted">{[v.make, v.model, v.registration, v.homePort].filter(Boolean).join(" · ") || "No details"}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          {v.service.state === "due" || v.service.state === "soon" ? (
                            <Badge tone={v.service.state === "due" ? "red" : "amber"}>{v.service.state === "due" ? "Service due" : "Service soon"}</Badge>
                          ) : (
                            <span className="text-xs text-subtle">{v.service.state === "ok" ? serviceSummary(v.service) : plural(v.engines.length, "engine")}</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Customer portal">
              <p className="mb-3 text-[12.5px] leading-5 text-muted">A private page where they see their invoices, boats and bookings, and can message you.</p>
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <PortalLinkButton companySlug={slug} customerId={customer.id} hasLink={!!customer.portalToken} token={customer.portalToken} />
                <SendButton companySlug={slug} kind="portal" id={customer.id} label="Send portal link" />
              </div>
            </Card>

            {customer.notes && (
              <Card title="Notes">
                <p className="whitespace-pre-line text-[13px] leading-5 text-foreground/90">{customer.notes}</p>
              </Card>
            )}
            <RecordHistory slug={slug} entity="Customer" id={customerId} />
          </>
        }
      >
        {metrics.length > 0 && <MetricStrip metrics={metrics} />}

        <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
          <div className="px-3 pt-1">
            <RecordTabs>
              {tabs
                .filter((t) => allowed[t.id])
                .map((t) => (
                  <ViewTab key={t.id} href={t.id === "overview" ? base : `${base}?tab=${t.id}`} active={tab === t.id} label={t.label} count={t.count} tone={t.id === "overview" ? t.tone : undefined} />
                ))}
            </RecordTabs>
          </div>

          {tab === "overview" && (
            <div className="divide-y divide-border">
              <div>
                <h2 className="px-4 pb-1 pt-3 text-[12px] font-medium text-muted">Needs attention</h2>
                {attention.length === 0 ? (
                  <p className="flex items-center gap-2 px-4 pb-4 pt-1 text-[13px] text-muted">
                    <CheckCircle2 className="size-4 text-success" aria-hidden /> Nothing waiting on this customer.
                  </p>
                ) : (
                  <ul className="pb-1.5">
                    {attention.map((a) => (
                      <li key={a.key}>
                        <Link href={a.href} scroll={a.scroll} data-nav-row className="flex items-start gap-3 px-4 py-2 hover:bg-surface-2">
                          <span
                            className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md ${a.tone === "red" ? "bg-red-50 text-red-700" : a.tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}
                          >
                            <a.icon className="size-3.5" aria-hidden />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-medium text-foreground">{a.title}</span>
                            <span className="block truncate text-xs text-muted">{a.detail}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h2 className="px-4 pb-1 pt-3 text-[12px] font-medium text-muted">Latest activity</h2>
                {events.length === 0 ? (
                  <p className="px-4 pb-4 pt-1 text-[13px] text-muted">No offers, invoices or jobs yet. Start with a new offer or job card.</p>
                ) : (
                  <ol className="relative pb-2">
                    {events.map((e, n) => (
                      <li key={e.key} className="relative">
                        {n < events.length - 1 && <span className="absolute bottom-0 left-[27px] top-7 w-px bg-border" aria-hidden />}
                        <Link href={e.href} scroll={false} data-nav-row className="relative flex items-start gap-3 px-4 py-2 hover:bg-surface-2">
                          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-subtle">
                            <e.icon className="size-3.5" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-foreground">{e.title}</span>
                            <span className="block truncate text-xs text-muted">{e.detail || " "}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            {e.amount && <span className={`sounding block text-[13px] ${e.tone === "success" ? "text-success" : "text-foreground"}`}>{e.tone === "success" ? `+${e.amount}` : e.amount}</span>}
                            <span className="block text-xs text-subtle">{day(e.date)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}

          {tab === "invoices" && (
            <ListTable
              empty="No invoices for this customer yet."
              head={["Invoice", "Date", "Due", "Total", "Still to pay"]}
              numeric={[3, 4]}
              rows={myInvoices.map((i) => {
                const late = i.balance > 0 && iso(i.dueDate) < today;
                return {
                  key: i.id,
                  href: open("inv", i.id),
                  cells: [
                    <span key="n" className="font-medium text-foreground">{i.number}</span>,
                    day(i.invoiceDate),
                    <span key="d" className={late ? "text-danger" : ""}>{day(i.dueDate)}</span>,
                    money(i.totalTTC),
                    i.balance > 0 ? <span key="b" className={late ? "font-medium text-danger" : "font-medium text-foreground"}>{money(i.balance)}</span> : <Badge key="b" tone="green">Paid</Badge>,
                  ],
                };
              })}
            />
          )}

          {tab === "offers" && (
            <ListTable
              empty="No offers for this customer yet."
              head={["Offer", "Date", "Subject", "Status", "Total"]}
              numeric={[4]}
              rows={myOffers.map((o) => ({
                key: o.id,
                href: open("offer", o.id),
                cells: [
                  <span key="n" className="font-medium text-foreground">{o.number}</span>,
                  day(o.offerDate),
                  <span key="s" className="block max-w-[280px] truncate text-muted">{o.subject || "—"}</span>,
                  <Badge key="st" tone={OFFER_TONE[o.status] ?? "gray"}>{OFFER_STATUSES[o.status]}</Badge>,
                  money(o.totalTTC),
                ],
              }))}
            />
          )}

          {tab === "jobs" && (
            <ListTable
              empty="No job cards for this customer yet."
              head={["Job card", "Opened", "Boat", "Work", "Status"]}
              rows={myJobs.map((j) => ({
                key: j.id,
                href: open("job", j.id),
                cells: [
                  <span key="n" className="font-medium text-foreground">{j.number}</span>,
                  day(j.openedAt),
                  j.vessel?.name ?? "—",
                  <span key="w" className="block max-w-[280px] truncate text-muted">{j.complaint || "—"}</span>,
                  <Badge key="st" tone={JOB_TONE[j.status] ?? "gray"}>{JOB_STATUS[j.status]}</Badge>,
                ],
              }))}
            />
          )}

          {tab === "payments" && (
            <ListTable
              empty="No payments received from this customer yet."
              head={["Receipt", "Date", "Method", "For invoice", "Amount"]}
              numeric={[4]}
              rows={myReceipts.map((r) => ({
                key: r.id,
                href: r.invoice ? open("inv", r.invoice.id) : `${c}/finance/receipts?q=${encodeURIComponent(r.number)}`,
                cells: [
                  <span key="n" className="font-medium text-foreground">{r.number}</span>,
                  day(r.receivedAt),
                  r.method,
                  r.invoice?.number ?? "On account",
                  <span key="a" className="text-success">{money(r.amount)}</span>,
                ],
              }))}
            />
          )}

          {tab === "appointments" && (
            <ListTable
              empty="No appointments for this customer yet."
              head={["Date", "Time", "Boat", "Reason", "Status"]}
              rows={[...myAppointments]
                .sort((a, b) => b.date.getTime() - a.date.getTime())
                .map((a) => ({
                  key: a.id,
                  href: `${c}/appointments?date=${iso(a.date)}`,
                  cells: [
                    <span key="d" className="font-medium text-foreground">{day(a.date)}</span>,
                    a.time ?? "—",
                    a.vessel?.name ?? "—",
                    <span key="r" className="block max-w-[280px] truncate text-muted">{a.reason || "—"}</span>,
                    <Badge key="st" tone={AP_TONE[a.status] ?? "gray"}>{APPOINTMENT_STATUS[a.status]}</Badge>,
                  ],
                }))}
              action={<CardLink href={withParams(here, { create: "booking" })} scroll={false}>Book a visit</CardLink>}
            />
          )}
        </section>
      </RecordLayout>

      {search.inv && may.invoices && <InvoiceDialog slug={slug} id={search.inv} closeHref={here} canReceive={may.accounting} canOpen />}
      {search.offer && may.offers && <OfferDialog slug={slug} id={search.offer} closeHref={here} selfHref={open("offer", search.offer)} invoicing={search.invoice === "1"} canInvoice={may.invoices} />}
      {search.job && may.workshop && <JobCardDialog slug={slug} id={search.job} closeHref={here} selfHref={open("job", search.job)} canInvoice={may.invoices} invoicing={search.invoice === "1"} />}
      {search.create === "offer" && may.offers && <NewOfferDialog slug={slug} closeHref={here} customerId={customer.id} />}
      {search.create === "job" && may.workshop && <NewJobCardDialog slug={slug} closeHref={here} customerId={customer.id} />}
      {search.create === "boat" && <NewVesselDialog slug={slug} closeHref={here} customerId={customer.id} />}
      {search.create === "booking" && may.workshop && <NewAppointmentDialog slug={slug} closeHref={here} customerId={customer.id} />}
      {search.edit && (
        <Modal title={`Edit ${customer.name}`} closeHref={here} size="md">
          <div className={`${cardClass} p-5`}>
            <CustomerForm companySlug={slug} customer={customer} />
          </div>
        </Modal>
      )}
    </>
  );
}

/** One full list inside a record tab: whole rows are links (stretched from the first cell). */
function ListTable({
  head,
  rows,
  numeric = [],
  empty,
  action,
}: {
  head: string[];
  rows: { key: string; href: string; cells: React.ReactNode[] }[];
  numeric?: number[];
  empty: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      {action && <div className="flex justify-end px-4 pt-2 text-xs">{action}</div>}
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-muted">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={table.table}>
            <thead>
              <tr>
                {head.map((h, n) => (
                  <th key={h} scope="col" className={numeric.includes(n) ? table.thNum : table.th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className={`${table.tr} relative`}>
                  {r.cells.map((cell, n) =>
                    n === 0 ? (
                      <td key={n} className={`${table.td} whitespace-nowrap`}>
                        <Link href={r.href} scroll={false} data-nav-row className="before:absolute before:inset-0 before:content-['']">
                          {cell}
                        </Link>
                      </td>
                    ) : (
                      <td key={n} className={`${numeric.includes(n) ? table.tdNum : table.td} whitespace-nowrap`}>
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function RecordSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading customer" className="animate-pulse">
      <div className="h-3 w-20 rounded bg-surface-3" />
      <div className="mt-3 h-7 w-64 rounded bg-surface-3" />
      <div className="mt-2 h-3 w-80 rounded bg-surface-3" />
      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <div className="h-[76px] rounded-lg bg-surface-3" />
          <div className="h-80 rounded-lg bg-surface-3" />
        </div>
        <div className="grid gap-4">
          <div className="h-44 rounded-lg bg-surface-3" />
          <div className="h-36 rounded-lg bg-surface-3" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerPage({ params, searchParams }: PageProps<"/c/[company]/customers/[customerId]">) {
  return (
    <Suspense fallback={<RecordSkeleton />}>
      <CustomerContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
