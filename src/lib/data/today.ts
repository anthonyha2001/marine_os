import "server-only";
import type { SessionUser } from "@/lib/auth";
import { listBills } from "@/lib/data/accounting";
import { listAppointments } from "@/lib/data/appointments";
import { isOpenCheque, listCheques } from "@/lib/data/cheques";
import { listProductsWithStock } from "@/lib/data/inventory";
import { invoicesWithBalance, listReceipts } from "@/lib/data/ledger";
import { noticesFor } from "@/lib/data/notices";
import { listCustomers, listOffers } from "@/lib/data/sales";
import { listVessels } from "@/lib/data/vessels";
import { listJobCards } from "@/lib/data/workshop";
import { businessToday } from "@/lib/dates";
import { canAccessModule, type CompanySlug, type ModuleKey } from "@/lib/permissions";
import {
  addDays,
  ageing,
  cashOutlook,
  daysToGetPaid,
  groupAgenda,
  iso,
  monthToDate,
  servicesDue,
  winRate,
  workshopFloor,
  type AgendaItem,
} from "@/lib/dashboard/compute";

/**
 * Everything the Today page shows for one person in one company. Each block is loaded only when
 * their role opens the module it comes from, so a mechanic never loads the ledger.
 */
export async function todayData(user: SessionUser, slug: CompanySlug) {
  const can = (m: ModuleKey) => canAccessModule(user, slug, m);
  const may = {
    invoices: can("invoices"),
    offers: can("offers"),
    workshop: can("workshop"),
    accounting: can("accounting"),
    purchases: can("purchases") || can("accounting"),
    inventory: can("inventory"),
    customers: can("customers"),
  };
  const today = businessToday();
  const c = `/c/${slug}`;

  const [invoices, receipts, offers, jobs, appointments, bills, cheques, products, vessels, customers, notices] = await Promise.all([
    may.invoices ? invoicesWithBalance(slug) : [],
    may.invoices ? listReceipts(slug) : [],
    may.offers ? listOffers(slug) : [],
    may.workshop ? listJobCards(slug) : [],
    may.workshop ? listAppointments(slug) : [],
    may.purchases ? listBills(slug) : [],
    may.accounting ? listCheques(slug) : [],
    may.inventory ? listProductsWithStock(slug) : [],
    may.workshop ? listVessels() : [],
    may.workshop && may.customers ? listCustomers() : [],
    noticesFor(user, slug),
  ]);

  // ---------------------------------------------------------------- pulse
  const posted = receipts.filter((r) => r.status !== "CANCELLED");
  const sales = monthToDate(invoices, (i) => i.invoiceDate, (i) => i.totalTTC, today);
  const collected = monthToDate(posted, (r) => r.receivedAt, (r) => r.amount, today);
  const open = invoices.filter((i) => i.balance > 0);
  const owed = open.reduce((s, i) => s + i.balance, 0);
  const overdue = open.filter((i) => iso(i.dueDate) < today).reduce((s, i) => s + i.balance, 0);
  const pending = offers.filter((o) => o.status === "SENT");
  const floor = workshopFloor(jobs, today);

  // ---------------------------------------------------------------- agenda (next 7 days)
  const week = addDays(today, 6);
  const inWeek = (d: Date | null) => !!d && iso(d) >= today && iso(d) <= week;
  const items: AgendaItem[] = [
    ...appointments
      .filter((a) => (a.status === "CONFIRMED" || a.status === "REQUESTED") && inWeek(a.date))
      .map((a) => ({
        key: `ap${a.id}`,
        day: iso(a.date),
        time: a.time,
        kind: "visit" as const,
        title: `${a.customerName}${a.vessel ? ` · ${a.vessel.name}` : ""}`,
        detail: [a.status === "REQUESTED" ? "Request: confirm it" : "Visit", a.reason].filter(Boolean).join(" · "),
        href: `${c}/appointments?date=${iso(a.date)}`,
      })),
    ...jobs
      .filter((j) => (j.status === "OPEN" || j.status === "IN_PROGRESS") && inWeek(j.dueDate))
      .map((j) => ({
        key: `job${j.id}`,
        day: iso(j.dueDate!),
        kind: "job" as const,
        title: `${j.number} due · ${j.vessel?.name ?? j.customerName}`,
        detail: [j.technician, j.complaint].filter(Boolean).join(" · ") || "Job card to finish",
        href: `${c}/workshop/${j.id}`,
      })),
    ...pending
      .filter((o) => inWeek(o.validUntil))
      .map((o) => ({
        key: `of${o.id}`,
        day: iso(o.validUntil),
        kind: "offer" as const,
        title: `${o.number} expires · ${o.customerName}`,
        detail: "No answer yet: worth a call",
        amount: o.totalTTC,
        href: `${c}/offers/${o.id}`,
      })),
    ...cheques
      .filter((q) => isOpenCheque(q) && inWeek(q.dueDate))
      .map((q) => ({
        key: `cq${q.id}`,
        day: iso(q.dueDate),
        kind: q.direction === "RECEIVED" ? ("cheque-in" as const) : ("cheque-out" as const),
        title: `${q.direction === "RECEIVED" ? "Cheque to deposit" : "Our cheque is cashed"} · ${q.partyName}`,
        detail: [q.bank, q.chequeNumber ? `no. ${q.chequeNumber}` : null].filter(Boolean).join(" · "),
        amount: q.amount,
        href: `${c}/finance/cheques`,
      })),
    ...bills
      .filter((b) => b.balance > 0 && inWeek(b.dueDate))
      .map((b) => ({
        key: `bl${b.id}`,
        day: iso(b.dueDate),
        kind: "bill" as const,
        title: `Pay ${b.supplierName}`,
        detail: b.invoiceNumber ? `Bill ${b.invoiceNumber}` : "Supplier bill",
        amount: b.balance,
        href: `${c}/purchases/${b.id}`,
      })),
  ];

  // ---------------------------------------------------------------- service reminders
  const phones = new Map(customers.map((cu) => [cu.id, cu.phone]));
  const due = servicesDue(vessels, jobs, today).map((s) => ({ ...s, phone: s.vessel.customer ? (phones.get(s.vessel.customer.id) ?? null) : null }));

  return {
    today,
    may,
    notices,
    pulse: {
      sales,
      collected,
      owed,
      overdue,
      dso: may.invoices ? daysToGetPaid(invoices, today) : null,
      // Same rule as the offers list: sent and still valid (expired ones are counted apart).
      pipeline: {
        count: pending.filter((o) => iso(o.validUntil) >= today).length,
        total: pending.filter((o) => iso(o.validUntil) >= today).reduce((s, o) => s + o.totalTTC, 0),
        expired: pending.filter((o) => iso(o.validUntil) < today).length,
        win: winRate(offers, today),
      },
      workshop: { open: floor.open.length, late: floor.late, cycleDays: floor.cycleDays },
    },
    agenda: groupAgenda(items, today),
    agendaCounts: { visits: items.filter((i) => i.kind === "visit" && i.day === today).length },
    outlook: may.invoices || may.accounting
      ? cashOutlook(
          {
            invoices: open,
            bills: bills.filter((b) => b.balance > 0),
            chequesIn: cheques.filter((q) => q.direction === "RECEIVED" && isOpenCheque(q)),
            chequesOut: cheques.filter((q) => q.direction === "ISSUED" && isOpenCheque(q)),
          },
          today,
        )
      : null,
    ageing: may.invoices ? ageing(open, today) : null,
    floor: floor.open.slice(0, 6),
    floorTotal: floor.open.length,
    serviceDue: due.slice(0, 6),
    serviceDueTotal: due.length,
    lowStock: products.filter((p) => p.status !== "ok").sort((a, b) => a.stock - b.stock).slice(0, 5),
    lowStockTotal: products.filter((p) => p.status !== "ok").length,
  };
}
export type TodayData = Awaited<ReturnType<typeof todayData>>;

