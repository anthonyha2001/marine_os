"use server";

import { randomBytes } from "crypto";
import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/auth";
import { companyIdFor } from "@/lib/data/inventory";
import { salesTags } from "@/lib/data/sales";
import { COMPANIES } from "@/lib/permissions";
import { REMINDER_LABEL, reminderStage } from "@/lib/dashboard/compute";

// Prepares a message with a private link to a document, for the "Send" button (WhatsApp or email).

// "reminder": a polite payment reminder for an unpaid invoice (what is still due, days late).
// "followup": a nudge about an offer still waiting for an answer.
export type SendKind = "invoice" | "reminder" | "offer" | "followup" | "statement" | "portal";
export type SendResult = { error?: string; phone?: string | null; email?: string | null; subject?: string; message?: string; url?: string; stage?: string };

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The customer's portal token, created the first time it's needed. */
async function portalTokenFor(customerId: string) {
  const c = await prisma.customer.findUnique({ where: { id: customerId }, select: { portalToken: true } });
  if (c?.portalToken) return c.portalToken;
  const token = randomBytes(24).toString("base64url");
  await prisma.customer.update({ where: { id: customerId }, data: { portalToken: token } });
  updateTag(salesTags.customers);
  return token;
}

export async function prepareSend(companySlug: string, kind: SendKind, id: string): Promise<SendResult> {
  const mod = kind === "offer" || kind === "followup" ? "offers" : kind === "invoice" || kind === "reminder" ? "invoices" : "customers";
  const { user, slug } = await requireModule(companySlug, mod);
  const companyId = await companyIdFor(slug);
  const company = COMPANIES[slug].name;
  const base = await origin();
  const sign = `\n\n${user.name}\n${company}`;

  if (kind === "invoice") {
    const inv = await prisma.invoice.findFirst({ where: { id, companyId }, include: { customer: true } });
    if (!inv) return { error: "This invoice no longer exists." };
    if (!inv.customer) return { error: "Save this customer first (Customers page) to send them a private link." };
    const url = `${base}/p/${await portalTokenFor(inv.customer.id)}/invoices/${inv.id}/pdf`;
    return {
      phone: inv.customer.phone ?? inv.customerPhone,
      email: inv.customer.email ?? inv.customerEmail,
      subject: `Invoice ${inv.number} from ${company}`,
      message: `Dear ${inv.customer.contactName ?? inv.customerName},\n\nPlease find our invoice ${inv.number} of ${money.format(Number(inv.totalTTC))}, due on ${day.format(inv.dueDate)}:\n${url}${sign}`,
      url,
    };
  }
  if (kind === "reminder") {
    const inv = await prisma.invoice.findFirst({ where: { id, companyId }, include: { customer: true } });
    if (!inv) return { error: "This invoice no longer exists." };
    if (!inv.customer) return { error: "Save this customer first (Customers page) to send them a private link." };
    if (inv.status !== "ISSUED") return { error: inv.status === "PAID" ? "This invoice is already paid." : "This invoice is cancelled." };
    // Still due = total − posted receipts − issued credit notes (same rule as everywhere else).
    const [paid, credited] = await Promise.all([
      prisma.customerReceipt.aggregate({ where: { invoiceId: inv.id, status: "POSTED" }, _sum: { amount: true } }),
      prisma.creditNote.aggregate({ where: { invoiceId: inv.id, status: "ISSUED" }, _sum: { totalTTC: true } }),
    ]);
    const due = Math.max(0, Number(inv.totalTTC) - Number(paid._sum.amount ?? 0) - Number(credited._sum.totalTTC ?? 0));
    const late = Math.floor((Date.now() - inv.dueDate.getTime()) / 86_400_000);
    const url = `${base}/p/${await portalTokenFor(inv.customer.id)}/invoices/${inv.id}/pdf`;
    const due_ = day.format(inv.dueDate);
    const ago = `${late} day${late === 1 ? "" : "s"} ago`;
    const amount = money.format(due);
    const dear = `Dear ${inv.customer.contactName ?? inv.customerName},\n\n`;
    const link = `You can see the invoice here:\n${url}`;
    // The tone steps up with lateness (see reminderStage for the sources).
    const stage = reminderStage(late);
    const text = {
      upcoming: [`Invoice ${inv.number} from ${company} falls due soon`, `${dear}A courtesy note that our invoice ${inv.number} is due on ${due_}. The amount due is ${amount}.\n${link}\n\nThank you.`],
      first: [`Reminder: invoice ${inv.number} from ${company}`, `${dear}A friendly reminder that our invoice ${inv.number} was due on ${due_} (${ago}). The amount still due is ${amount}.\n${link}\n\nIf you have already paid, please ignore this message, and thank you.`],
      second: [`Second reminder: invoice ${inv.number} from ${company}`, `${dear}Our invoice ${inv.number} was due on ${due_} (${ago}) and we have not received the payment yet. The amount still due is ${amount}.\n${link}\n\nCould you let us know when we can expect it? If you have already paid, please send us the payment details.`],
      final: [`Final notice: invoice ${inv.number} from ${company}`, `${dear}This is a final notice for our invoice ${inv.number}, due on ${due_} (${ago}). The amount still due is ${amount}.\n${link}\n\nPlease settle it, or call us this week to agree a payment date. If you have already paid, please send us the payment details.`],
    }[stage];
    return {
      phone: inv.customer.phone ?? inv.customerPhone,
      email: inv.customer.email ?? inv.customerEmail,
      subject: text[0],
      message: `${text[1]}${sign}`,
      url,
      stage: REMINDER_LABEL[stage],
    };
  }
  if (kind === "followup") {
    const offer = await prisma.offer.findFirst({ where: { id, companyId }, include: { customer: true } });
    if (!offer) return { error: "This offer no longer exists." };
    if (offer.status !== "SENT" || !offer.shareToken) return { error: "Send the offer first; a follow-up is for offers waiting for an answer." };
    const url = `${base}/p/o/${offer.shareToken}`;
    return {
      phone: offer.customer?.phone ?? offer.customerPhone,
      email: offer.customer?.email ?? offer.customerEmail,
      subject: `Offer ${offer.number}${offer.subject ? ` · ${offer.subject}` : ""} — ${company}`,
      message: `Dear ${offer.customerAttention ?? offer.customerName},\n\nI wanted to follow up on our offer ${offer.number}${offer.subject ? ` for ${offer.subject}` : ""} (${money.format(Number(offer.totalTTC))}). ${offer.validUntil.getTime() < Date.now() ? `Its validity ended on ${day.format(offer.validUntil)}, but we would be glad to confirm or update it for you.` : `It is valid until ${day.format(offer.validUntil)}.`} Do you have any questions, or anything you would like us to change?\nYou can read it and accept it online here:\n${url}${sign}`,
      url,
    };
  }
  if (kind === "offer") {
    const offer = await prisma.offer.findFirst({ where: { id, companyId }, include: { customer: true } });
    if (!offer) return { error: "This offer no longer exists." };
    let token = offer.shareToken;
    if (!token) {
      token = randomBytes(24).toString("base64url");
      await prisma.offer.update({ where: { id }, data: { shareToken: token, status: offer.status === "DRAFT" ? "SENT" : offer.status } });
      updateTag(salesTags.offers(companyId));
    }
    const url = `${base}/p/o/${token}`;
    return {
      phone: offer.customer?.phone ?? offer.customerPhone,
      email: offer.customer?.email ?? offer.customerEmail,
      subject: `Offer ${offer.number}${offer.subject ? ` · ${offer.subject}` : ""} — ${company}`,
      message: `Dear ${offer.customerAttention ?? offer.customerName},\n\nPlease find our offer ${offer.number}${offer.subject ? ` for ${offer.subject}` : ""} (${money.format(Number(offer.totalTTC))}, valid until ${day.format(offer.validUntil)}). You can read it and accept it online here:\n${url}${sign}`,
      url,
    };
  }
  // Statement and portal: by customer.
  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) return { error: "This customer no longer exists." };
  const token = await portalTokenFor(customer.id);
  const url = kind === "statement" ? `${base}/p/${token}/statement/${slug}` : `${base}/p/${token}`;
  return {
    phone: customer.phone,
    email: customer.email,
    subject: kind === "statement" ? `Statement of account — ${company}` : `Your customer portal — ${company}`,
    message:
      kind === "statement"
        ? `Dear ${customer.contactName ?? customer.name},\n\nPlease find your statement of account with ${company}:\n${url}${sign}`
        : `Dear ${customer.contactName ?? customer.name},\n\nHere is your private customer portal: your boats, invoices and offers, and you can book appointments online:\n${url}\nPlease keep this link private.${sign}`,
    url,
  };
}

const CHANNELS = { whatsapp: "WhatsApp", email: "email", link: "copied link" } as const;
export type SendChannel = keyof typeof CHANNELS;

/**
 * Record that a payment reminder or an offer follow-up was opened in WhatsApp or email (or its
 * link copied), so the team sees who was chased and when (Xero keeps reminders in the invoice
 * history; Odoo keeps the last and next reminder). We can't see whether the message was then sent.
 */
export async function logSent(companySlug: string, kind: SendKind, id: string, channel: SendChannel, stage?: string) {
  if ((kind !== "reminder" && kind !== "followup") || !(channel in CHANNELS)) return;
  const { user, slug } = await requireModule(companySlug, kind === "reminder" ? "invoices" : "offers");
  const companyId = await companyIdFor(slug);
  const doc =
    kind === "reminder"
      ? await prisma.invoice.findFirst({ where: { id, companyId }, select: { number: true } })
      : await prisma.offer.findFirst({ where: { id, companyId }, select: { number: true } });
  if (!doc) return;
  const what = kind === "reminder" ? (stage && Object.values(REMINDER_LABEL).includes(stage as never) ? stage : "Payment reminder") : "Follow-up";
  await prisma.auditLog.create({
    data: { companyId, userId: user.id, userName: user.name, action: "SEND", entity: kind === "reminder" ? "Invoice" : "Offer", entityId: id, label: doc.number, details: `${what} · ${CHANNELS[channel]}` },
  });
}
