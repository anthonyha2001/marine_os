"use server";

// Server side of the desk: the object inspector, the activity timeline and the USD/LBP rate for the
// command bar. Every call checks the session, the company and the module behind the record type.

import { z } from "zod";
import { requireCompany } from "@/lib/auth";
import { companyIdFor } from "@/lib/data/inventory";
import { currentLbpRate } from "@/lib/lbp-rate";
import { formatMoney } from "@/lib/money";
import { canAccessModule, type ModuleKey } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { ObjectType } from "@/lib/shell/registry";

export type Tone = "red" | "amber" | "green" | "blue" | "grey";
export type Field = { label: string; value: string; mono?: boolean };
export type Link = { label: string; detail?: string; href: string; kind: string };
export type HistoryItem = { at: string; who: string; action: string; details: string | null };
export type Inspection = {
  type: ObjectType;
  id: string;
  title: string;
  subtitle: string | null;
  status: { label: string; tone: Tone } | null;
  fields: Field[];
  links: Link[];
  history: HistoryItem[];
  href: string;
};

const MODULE: Record<ObjectType, ModuleKey> = {
  Invoice: "invoices", Offer: "offers", Customer: "customers", Vessel: "customers", JobCard: "workshop",
  Product: "inventory", Service: "services", Purchase: "purchases", PurchaseOrder: "purchases",
  CreditNote: "invoices", Letter: "offers", PosSale: "sales", PayrollRun: "payroll",
};

// The audit log names models by their Prisma name; the desk's "Service" is a Product row.
const ENTITY: Partial<Record<ObjectType, string>> = { Service: "Product" };

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "—");
const money = (v: unknown) => formatMoney(Number(v ?? 0));
const STATUS_TONE: Record<string, Tone> = {
  PAID: "green", ACCEPTED: "green", DONE: "green", RECEIVED: "green",
  ISSUED: "blue", SENT: "blue", OPEN: "blue", IN_PROGRESS: "amber", ON_HOLD: "red", DRAFT: "grey",
  CANCELLED: "red", REJECTED: "red",
};
const status = (s: string | null | undefined) => (s ? { label: s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), tone: STATUS_TONE[s] ?? "grey" } : null);

const input = z.object({
  company: z.string().min(1).max(40),
  type: z.enum(Object.keys(MODULE) as [ObjectType, ...ObjectType[]]),
  id: z.string().min(1).max(64),
});

/** Properties, linked records and recent history of one record, or null when it doesn't exist here. */
export async function peekRecord(company: string, type: ObjectType, id: string): Promise<Inspection | null> {
  const args = input.safeParse({ company, type, id });
  if (!args.success) return null;
  const { user, slug } = await requireCompany(args.data.company);
  if (!canAccessModule(user, slug, MODULE[type])) return null;
  const companyId = await companyIdFor(slug);
  const base = `/c/${slug}`;
  const can = (m: ModuleKey) => canAccessModule(user, slug, m);

  let core: Omit<Inspection, "history" | "type" | "id"> | null = null;

  switch (type) {
    case "Invoice": {
      const r = await prisma.invoice.findFirst({
        where: { id, companyId },
        include: { customer: { select: { id: true, name: true } }, vessel: { select: { id: true, name: true } }, offer: { select: { id: true, number: true } }, jobCard: { select: { id: true, number: true } }, receipts: { where: { cancelledAt: null }, select: { id: true, number: true, amount: true, receivedAt: true } } },
      });
      if (!r) break;
      const paid = r.receipts.reduce((s, x) => s + Number(x.amount), 0);
      core = {
        title: r.number,
        subtitle: r.customerName,
        status: status(r.status),
        fields: [
          { label: "Total", value: money(r.totalTTC), mono: true },
          { label: "Received", value: money(paid), mono: true },
          { label: "Balance", value: money(Number(r.totalTTC) - paid), mono: true },
          { label: "Issued", value: day(r.invoiceDate), mono: true },
          { label: "Due", value: day(r.dueDate), mono: true },
          { label: "VAT", value: r.applyVat ? money(r.vatAmount) : "Not applied", mono: true },
          ...(r.reference ? [{ label: "Reference", value: r.reference }] : []),
        ],
        links: [
          ...(r.customer && can("customers") ? [{ kind: "Customer", label: r.customer.name, href: `${base}/customers/${r.customer.id}` }] : []),
          ...(r.vessel && can("customers") ? [{ kind: "Vessel", label: r.vessel.name, href: `${base}/vessels/${r.vessel.id}` }] : []),
          ...(r.offer && can("offers") ? [{ kind: "Offer", label: r.offer.number, href: `${base}/offers/${r.offer.id}` }] : []),
          ...(r.jobCard && can("workshop") ? [{ kind: "Job card", label: r.jobCard.number, href: `${base}/workshop/${r.jobCard.id}` }] : []),
          ...r.receipts.map((x) => ({ kind: "Receipt", label: x.number, detail: `${money(x.amount)} · ${day(x.receivedAt)}`, href: `${base}/finance/receipts` })),
        ],
        href: `${base}/invoices/${r.id}`,
      };
      break;
    }
    case "Offer": {
      const r = await prisma.offer.findFirst({
        where: { id, companyId },
        include: { customer: { select: { id: true, name: true } }, vessel: { select: { id: true, name: true } }, invoices: { select: { id: true, number: true, totalTTC: true } }, jobCards: { select: { id: true, number: true, status: true } } },
      });
      if (!r) break;
      core = {
        title: r.revision ? `${r.number} Rev. ${r.revision}` : r.number,
        subtitle: [r.customerName, r.subject].filter(Boolean).join(" · "),
        status: status(r.status),
        fields: [
          { label: "Total", value: money(r.totalTTC), mono: true },
          { label: "Dated", value: day(r.offerDate), mono: true },
          { label: "Valid until", value: day(r.validUntil), mono: true },
          ...(r.leadTime ? [{ label: "Lead time", value: r.leadTime }] : []),
          ...(r.respondedName ? [{ label: "Answered by", value: `${r.respondedName}, ${day(r.respondedAt)}` }] : []),
        ],
        links: [
          ...(r.customer && can("customers") ? [{ kind: "Customer", label: r.customer.name, href: `${base}/customers/${r.customer.id}` }] : []),
          ...(r.vessel && can("customers") ? [{ kind: "Vessel", label: r.vessel.name, href: `${base}/vessels/${r.vessel.id}` }] : []),
          ...(can("invoices") ? r.invoices.map((x) => ({ kind: "Invoice", label: x.number, detail: money(x.totalTTC), href: `${base}/invoices/${x.id}` })) : []),
          ...(can("workshop") ? r.jobCards.map((x) => ({ kind: "Job card", label: x.number, detail: status(x.status)?.label, href: `${base}/workshop/${x.id}` })) : []),
        ],
        href: `${base}/offers/${r.id}`,
      };
      break;
    }
    case "Customer": {
      const r = await prisma.customer.findUnique({
        where: { id },
        include: {
          vessels: { select: { id: true, name: true, type: true }, where: { active: true }, take: 12 },
          invoices: { where: { companyId }, select: { id: true, number: true, totalTTC: true, status: true }, orderBy: { invoiceDate: "desc" }, take: 6 },
          offers: { where: { companyId }, select: { id: true, number: true, status: true }, orderBy: { offerDate: "desc" }, take: 6 },
          jobCards: { where: { companyId }, select: { id: true, number: true, status: true }, orderBy: { openedAt: "desc" }, take: 6 },
        },
      });
      if (!r) break;
      core = {
        title: r.name,
        subtitle: r.contactName,
        status: null,
        fields: [
          ...(r.phone ? [{ label: "Phone", value: r.phone, mono: true }] : []),
          ...(r.email ? [{ label: "Email", value: r.email }] : []),
          ...(r.address ? [{ label: "Address", value: r.address }] : []),
          ...(r.taxNumber ? [{ label: "Tax number", value: r.taxNumber, mono: true }] : []),
          { label: "Documents", value: r.pdfLanguage === "EN_AR" ? "English + Arabic" : "English" },
          { label: "Customer since", value: day(r.createdAt), mono: true },
        ],
        links: [
          ...r.vessels.map((x) => ({ kind: "Vessel", label: x.name, detail: x.type ?? undefined, href: `${base}/vessels/${x.id}` })),
          ...(can("workshop") ? r.jobCards.map((x) => ({ kind: "Job card", label: x.number, detail: status(x.status)?.label, href: `${base}/workshop/${x.id}` })) : []),
          ...(can("offers") ? r.offers.map((x) => ({ kind: "Offer", label: x.number, detail: status(x.status)?.label, href: `${base}/offers/${x.id}` })) : []),
          ...(can("invoices") ? r.invoices.map((x) => ({ kind: "Invoice", label: x.number, detail: `${money(x.totalTTC)} · ${status(x.status)?.label}`, href: `${base}/invoices/${x.id}` })) : []),
        ],
        href: `${base}/customers/${r.id}`,
      };
      break;
    }
    case "Vessel": {
      const r = await prisma.vessel.findUnique({
        where: { id },
        include: {
          customer: { select: { id: true, name: true } },
          engines: true,
          jobCards: { where: { companyId }, select: { id: true, number: true, status: true, openedAt: true }, orderBy: { openedAt: "desc" }, take: 8 },
        },
      });
      if (!r) break;
      core = {
        title: r.name,
        subtitle: [r.type, r.make, r.model].filter(Boolean).join(" · ") || null,
        status: r.active ? null : { label: "Inactive", tone: "grey" },
        fields: [
          ...(r.lengthM ? [{ label: "Length", value: `${Number(r.lengthM)} m`, mono: true }] : []),
          ...(r.year ? [{ label: "Year", value: String(r.year), mono: true }] : []),
          ...(r.registration ? [{ label: "Registration", value: r.registration, mono: true }] : []),
          ...(r.hullNumber ? [{ label: "Hull number", value: r.hullNumber, mono: true }] : []),
          ...(r.homePort ? [{ label: "Home port", value: r.homePort }] : []),
          ...r.engines.map((e, i) => ({ label: `Engine ${i + 1}`, value: Object.entries(e).filter(([k, v]) => ["make", "model", "serialNumber", "hours"].includes(k) && v != null).map(([, v]) => String(v)).join(" · ") || "—" })),
        ],
        links: [
          ...(r.customer && can("customers") ? [{ kind: "Owner", label: r.customer.name, href: `${base}/customers/${r.customer.id}` }] : []),
          ...(can("workshop") ? r.jobCards.map((x) => ({ kind: "Job card", label: x.number, detail: `${status(x.status)?.label} · ${day(x.openedAt)}`, href: `${base}/workshop/${x.id}` })) : []),
        ],
        href: `${base}/vessels/${r.id}`,
      };
      break;
    }
    case "JobCard": {
      const r = await prisma.jobCard.findFirst({
        where: { id, companyId },
        include: { vessel: { select: { id: true, name: true } }, customer: { select: { id: true, name: true } }, offer: { select: { id: true, number: true } }, invoices: { select: { id: true, number: true, totalTTC: true } }, _count: { select: { lines: true } } },
      });
      if (!r) break;
      core = {
        title: r.number,
        subtitle: [r.customerName, r.vessel?.name].filter(Boolean).join(" · "),
        status: status(r.status),
        fields: [
          { label: "Complaint", value: r.complaint },
          ...(r.workDone ? [{ label: "Work done", value: r.workDone }] : []),
          ...(r.technician ? [{ label: "Technician", value: r.technician }] : []),
          ...(r.engineHours != null ? [{ label: "Engine hours", value: String(r.engineHours), mono: true }] : []),
          { label: "Opened", value: day(r.openedAt), mono: true },
          ...(r.dueDate ? [{ label: "Due", value: day(r.dueDate), mono: true }] : []),
          ...(r.completedAt ? [{ label: "Completed", value: day(r.completedAt), mono: true }] : []),
          { label: "Lines", value: String(r._count.lines), mono: true },
        ],
        links: [
          ...(r.customer && can("customers") ? [{ kind: "Customer", label: r.customer.name, href: `${base}/customers/${r.customer.id}` }] : []),
          ...(r.vessel && can("customers") ? [{ kind: "Vessel", label: r.vessel.name, href: `${base}/vessels/${r.vessel.id}` }] : []),
          ...(r.offer && can("offers") ? [{ kind: "Offer", label: r.offer.number, href: `${base}/offers/${r.offer.id}` }] : []),
          ...(can("invoices") ? r.invoices.map((x) => ({ kind: "Invoice", label: x.number, detail: money(x.totalTTC), href: `${base}/invoices/${x.id}` })) : []),
        ],
        href: `${base}/workshop/${r.id}`,
      };
      break;
    }
    case "Product":
    case "Service": {
      const r = await prisma.product.findUnique({
        where: { id },
        include: { supplier: { select: { id: true, name: true } }, barcodes: { select: { code: true }, take: 4 } },
      });
      if (!r) break;
      const stock = r.type === "PRODUCT" ? await prisma.stockMovement.aggregate({ where: { productId: id, companyId }, _sum: { quantity: true } }) : null;
      const qty = stock ? Number(stock._sum.quantity ?? 0) : null;
      core = {
        title: r.name,
        subtitle: `#${r.code}${r.description ? ` · ${r.description}` : ""}`,
        status: !r.active ? { label: "Inactive", tone: "grey" } : qty !== null && qty <= r.minQuantity ? { label: qty <= 0 ? "Out of stock" : "Low stock", tone: qty <= 0 ? "red" : "amber" } : null,
        fields: [
          { label: "Price excl. VAT", value: money(r.priceHT), mono: true },
          ...(r.posPriceHT ? [{ label: "Counter price", value: money(r.posPriceHT), mono: true }] : []),
          ...(qty !== null ? [{ label: "In stock here", value: String(qty), mono: true }, { label: "Minimum", value: String(r.minQuantity), mono: true }] : []),
          ...(r.unit ? [{ label: "Unit", value: r.unit.toLowerCase() }] : []),
          ...(r.barcodes.length ? [{ label: "Barcodes", value: r.barcodes.map((b) => b.code).join(", "), mono: true }] : []),
          ...(r.trackSerials ? [{ label: "Serials", value: "Tracked per unit" }] : []),
        ],
        links: r.supplier && can("suppliers") ? [{ kind: "Supplier", label: r.supplier.name, href: `${base}/suppliers` }] : [],
        href: `${base}/${r.type === "PRODUCT" ? "inventory" : "services"}/${r.id}`,
      };
      break;
    }
    case "PurchaseOrder": {
      const r = await prisma.purchaseOrder.findFirst({ where: { id, companyId }, include: { supplier: { select: { name: true } }, purchase: { select: { id: true, invoiceNumber: true } }, _count: { select: { lines: true } } } });
      if (!r) break;
      core = {
        title: r.number,
        subtitle: r.supplier.name,
        status: status(r.status),
        fields: [
          { label: "Total", value: money(r.totalTTC), mono: true },
          { label: "Ordered", value: day(r.orderDate), mono: true },
          ...(r.expectedDate ? [{ label: "Expected", value: day(r.expectedDate), mono: true }] : []),
          { label: "Lines", value: String(r._count.lines), mono: true },
          ...(r.reference ? [{ label: "Reference", value: r.reference }] : []),
        ],
        links: r.purchase ? [{ kind: "Purchase", label: r.purchase.invoiceNumber, href: `${base}/purchases/${r.purchase.id}` }] : [],
        href: `${base}/purchase-orders/${r.id}`,
      };
      break;
    }
    case "Purchase": {
      const r = await prisma.purchase.findFirst({ where: { id, companyId }, include: { supplier: { select: { name: true } }, _count: { select: { items: true } } } });
      if (!r) break;
      core = {
        title: r.invoiceNumber,
        subtitle: r.supplier.name,
        status: null,
        fields: [
          { label: "Total", value: money(r.totalTTC), mono: true },
          { label: "Dated", value: day(r.purchaseDate), mono: true },
          ...(r.dueDate ? [{ label: "Pay by", value: day(r.dueDate), mono: true }] : []),
          { label: "Lines", value: String(r._count.items), mono: true },
        ],
        links: [],
        href: `${base}/purchases/${r.id}`,
      };
      break;
    }
    default:
      break;
  }

  // Types without a dedicated summary still get their history, so the inspector is never empty-handed.
  const entity = ENTITY[type] ?? type;
  const log = await prisma.auditLog.findMany({
    where: { entity, entityId: id, OR: [{ companyId }, { companyId: null }] },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  if (!core) {
    if (log.length === 0) return null;
    core = { title: log[0].label ?? type, subtitle: null, status: null, fields: [], links: [], href: "" };
  }
  return {
    ...core,
    type,
    id,
    history: log.map((l) => ({ at: l.createdAt.toISOString(), who: l.userName ?? "System", action: l.action, details: l.details })),
  };
}

export type ActivityItem = { id: string; at: string; who: string; action: string; entity: string; entityId: string | null; label: string | null; details: string | null; mine: boolean };

const activityInput = z.object({
  company: z.string().min(1).max(40),
  query: z.string().max(80).optional(),
  entity: z.string().max(40).optional(),
  mineOnly: z.boolean().optional(),
  before: z.string().datetime().optional(),
});

/**
 * The company's activity from the audit log, newest first, 40 at a time. People with the Audit
 * module see everyone's actions; everyone else sees their own.
 */
export async function companyActivity(params: z.input<typeof activityInput>): Promise<{ items: ActivityItem[]; everyone: boolean; more: boolean }> {
  const p = activityInput.safeParse(params);
  if (!p.success) return { items: [], everyone: false, more: false };
  const { user, slug } = await requireCompany(p.data.company);
  const companyId = await companyIdFor(slug);
  const everyone = canAccessModule(user, slug, "audit");
  const q = p.data.query?.trim();
  const rows = await prisma.auditLog.findMany({
    where: {
      OR: [{ companyId }, { companyId: null }],
      ...(everyone && !p.data.mineOnly ? {} : { userId: user.id }),
      ...(p.data.entity ? { entity: p.data.entity } : {}),
      ...(q ? { AND: [{ OR: [{ label: { contains: q, mode: "insensitive" } }, { details: { contains: q, mode: "insensitive" } }, { userName: { contains: q, mode: "insensitive" } }] }] } : {}),
      ...(p.data.before ? { createdAt: { lt: new Date(p.data.before) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 41,
  });
  return {
    everyone,
    more: rows.length > 40,
    items: rows.slice(0, 40).map((r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
      who: r.userName ?? "System",
      action: r.action,
      entity: r.entity,
      entityId: r.entityId,
      label: r.label,
      details: r.details,
      mine: r.userId === user.id,
    })),
  };
}

/** Today's USD/LBP rate for the command bar's currency answers (null when none is set). */
export async function lbpRate(company: string): Promise<number | null> {
  const { slug } = await requireCompany(z.string().max(40).parse(company));
  return currentLbpRate(prisma, await companyIdFor(slug));
}
