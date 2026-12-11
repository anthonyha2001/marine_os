"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma, type Tx } from "@/lib/prisma";
import { requireModule } from "@/lib/auth";
import { customerNamed } from "@/lib/customer-record";
import { businessToday } from "@/lib/dates";
import { companyIdFor } from "@/lib/data/inventory";
import { rentalsTag } from "@/lib/data/rentals";
import { websiteTag } from "@/lib/data/website";
import { TRANSACTION_OPTIONS } from "@/lib/item-codes";
import { nextNumber } from "@/lib/ledger/numbering";
import { isCompanySlug } from "@/lib/permissions";
import { HOLDING, MAX_RENTAL_DAYS, rentalDays, rentalTotal, type RentalStatus } from "@/lib/rentals";
import { tooMany, visitorHash } from "@/lib/visitor";

// Boat rental (D-083): the fleet, bookings without double booking, pick-up and return checks, deposit.

export type RentalFormState = { error?: string; saved?: boolean };
type Result = { error?: string };

async function ctx(companySlug: string) {
  const c = await requireModule(companySlug, "workshop");
  return { ...c, companyId: await companyIdFor(c.slug) };
}
const done = (companyId: string) => {
  updateTag(rentalsTag(companyId));
  updateTag(websiteTag(companyId));
};
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const money = (label: string) =>
  z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .refine((v) => Number.isFinite(v) && v >= 0 && v < 10_000_000, `Enter the ${label}`);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the dates");
const d0 = (s: string) => new Date(`${s}T00:00:00Z`);

class Clash extends Error {}

/** Inside a transaction: refuse when a confirmed or out booking of this boat shares a day with the range. */
async function assertFree(tx: Tx, boatId: string, start: string, end: string, except?: string) {
  // lock the boat row so two confirmations of the same days cannot both pass
  await tx.$queryRaw`SELECT id FROM "RentalBoat" WHERE id = ${boatId} FOR UPDATE`;
  const other = await tx.rentalBooking.findFirst({
    where: { boatId, status: { in: HOLDING }, startDate: { lte: d0(end) }, endDate: { gte: d0(start) }, ...(except ? { id: { not: except } } : {}) },
    select: { number: true, startDate: true, endDate: true },
  });
  if (other) throw new Clash(`The boat is already booked from ${other.startDate.toISOString().slice(0, 10)} to ${other.endDate.toISOString().slice(0, 10)} (${other.number}).`);
}

// ── Fleet ──

const boatSchema = z.object({
  name: z.string().trim().min(2, "Give the boat a name").max(120),
  kind: opt(80),
  length: opt(40),
  guests: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0 && v < 1000), "Guests must be a whole number"),
  dayPrice: money("price for one day"),
  deposit: money("deposit"),
  description: opt(2000),
  imageId: opt(40),
});

export async function saveRentalBoat(companySlug: string, boatId: string | null, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = boatSchema.safeParse({ ...Object.fromEntries(formData), deposit: formData.get("deposit") || "0" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = { ...parsed.data, published: formData.get("published") === "on", active: formData.get("active") === "on" };
  if (boatId) {
    const found = await prisma.rentalBoat.updateMany({ where: { id: boatId, companyId }, data });
    if (!found.count) return { error: "This boat no longer exists." };
  } else {
    const last = await prisma.rentalBoat.aggregate({ where: { companyId }, _max: { position: true } });
    await prisma.rentalBoat.create({ data: { ...data, companyId, position: (last._max.position ?? 0) + 1 } });
  }
  done(companyId);
  redirect(`/c/${slug}/rentals?tab=fleet`);
}

// ── Bookings by staff ──

const staffSchema = z.object({
  boatId: z.string().min(1, "Choose the boat"),
  start: day,
  end: day,
  customerId: z.string().optional().transform((v) => v || null),
  customerName: z.string().trim().max(200).optional(),
  phone: opt(60),
  staffNote: opt(1000),
});

/** A booking taken by phone or at the desk: confirmed straight away when the boat is free. */
export async function createRentalBooking(companySlug: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = staffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const days = rentalDays(d.start, d.end);
  if (!days) return { error: "The last day cannot be before the first day." };
  const boat = await prisma.rentalBoat.findFirst({ where: { id: d.boatId, companyId, active: true } });
  if (!boat) return { error: "Choose a boat of the fleet." };
  const customer = d.customerId ? await prisma.customer.findUnique({ where: { id: d.customerId }, select: { id: true, name: true, phone: true } }) : null;
  const name = customer?.name ?? d.customerName?.trim();
  if (!name || name.length < 2) return { error: "Choose the customer or type their name." };
  const linked = customer ?? (await customerNamed(name, { phone: d.phone }));
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, boat.id, d.start, d.end);
      await tx.rentalBooking.create({
        data: {
          companyId,
          number: await nextNumber(tx, companyId, "RB", d0(d.start).getUTCFullYear()),
          boatId: boat.id,
          customerId: linked.id,
          customerName: linked.name,
          phone: d.phone ?? customer?.phone ?? null,
          startDate: d0(d.start),
          endDate: d0(d.end),
          days,
          dayPrice: boat.dayPrice,
          total: rentalTotal(days, Number(boat.dayPrice)),
          deposit: boat.deposit,
          status: "CONFIRMED",
          source: "STAFF",
          staffNote: d.staffNote,
        },
      });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: e.message };
    throw e;
  }
  done(companyId);
  redirect(`/c/${slug}/rentals`);
}

/** Confirm a request: the boat is held for those days (refused if another booking holds it). */
export async function confirmRental(companySlug: string, bookingId: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId } });
  if (!b || b.status !== "REQUESTED") return { error: "Only a request can be confirmed." };
  const linked = b.customerId ? null : await customerNamed(b.customerName, { phone: b.phone, email: b.email });
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, b.boatId, b.startDate.toISOString().slice(0, 10), b.endDate.toISOString().slice(0, 10), b.id);
      await tx.rentalBooking.update({ where: { id: b.id }, data: { status: "CONFIRMED", ...(linked ? { customerId: linked.id } : {}) } });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: e.message };
    throw e;
  }
  done(companyId);
  return {};
}

const MOVES: Record<string, { from: RentalStatus[]; to: RentalStatus }> = {
  decline: { from: ["REQUESTED"], to: "DECLINED" },
  cancel: { from: ["CONFIRMED"], to: "CANCELLED" },
};

/** Decline a request or cancel a confirmed booking (the days become free again). */
export async function closeRental(companySlug: string, bookingId: string, move: "decline" | "cancel"): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const m = MOVES[move];
  const n = await prisma.rentalBooking.updateMany({ where: { id: bookingId, companyId, status: { in: m.from } }, data: { status: m.to } });
  if (!n.count) return { error: "This booking changed meanwhile. Reload the page." };
  done(companyId);
  return {};
}

/** Deposit taken (or given back) for a booking. */
export async function setDepositReceived(companySlug: string, bookingId: string, received: boolean): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  await prisma.rentalBooking.updateMany({ where: { id: bookingId, companyId }, data: { depositReceived: received } });
  done(companyId);
  return {};
}

const checkSchema = z.object({ note: z.string().trim().min(2, "Write what you checked (fuel, condition, equipment)").max(2000) });

/** Pick-up: the boat leaves with the customer, after the check. */
export async function rentalOut(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = checkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const n = await prisma.rentalBooking.updateMany({
    where: { id: bookingId, companyId, status: "CONFIRMED" },
    data: { status: "OUT", outAt: new Date(), outNote: parsed.data.note, ...(formData.get("depositReceived") === "on" ? { depositReceived: true } : {}) },
  });
  if (!n.count) return { error: "Only a confirmed booking can go out." };
  done(companyId);
  redirect(`/c/${slug}/rentals`);
}

/** Return: the boat is back, after the check. */
export async function rentalReturned(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = checkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const n = await prisma.rentalBooking.updateMany({ where: { id: bookingId, companyId, status: "OUT" }, data: { status: "RETURNED", returnedAt: new Date(), returnNote: parsed.data.note } });
  if (!n.count) return { error: "Only a boat that is out can come back." };
  done(companyId);
  redirect(`/c/${slug}/rentals`);
}

// ── From the website (public, no login) ──

export type RentalRequestState = { error?: string; sent?: boolean; number?: string };

const requestSchema = z.object({
  boatId: z.string().min(1, "Choose a boat"),
  start: day,
  end: day,
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z.string().trim().min(6, "Please enter your phone number").max(60),
  email: z.string().trim().max(200).optional().transform((v) => v || null).refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), "Please enter a valid email"),
  note: opt(1500),
});

/** "Request to book" on the website: lands in Rentals → Requests. Refused if the days are taken. */
export async function requestRental(slug: string, _prev: RentalRequestState, formData: FormData): Promise<RentalRequestState> {
  if (formData.get("website")) return { sent: true }; // hidden field only bots fill in
  if (!isCompanySlug(slug)) return { error: "This website is not available." };
  const company = await prisma.company.findUnique({ where: { slug }, select: { id: true, websiteSettings: { select: { showRentals: true } } } });
  if (!company?.websiteSettings?.showRentals) return { error: "Rentals are not open on this website." };
  const parsed = requestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.start <= businessToday()) return { error: "Please choose a first day from tomorrow on." };
  const days = rentalDays(d.start, d.end);
  if (!days) return { error: "The last day cannot be before the first day." };
  if (days > MAX_RENTAL_DAYS) return { error: `For more than ${MAX_RENTAL_DAYS} days, please call us.` };
  const boat = await prisma.rentalBoat.findFirst({ where: { id: d.boatId, companyId: company.id, active: true, published: true } });
  if (!boat) return { error: "This boat is not available any more." };
  const ipHash = await visitorHash();
  if (await tooMany(company.id, ipHash)) return { error: "We received several requests from you already. We'll call you soon." };
  let number = "";
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, boat.id, d.start, d.end);
      number = await nextNumber(tx, company.id, "RB", d0(d.start).getUTCFullYear());
      await tx.rentalBooking.create({
        data: {
          companyId: company.id,
          number,
          boatId: boat.id,
          customerName: d.name,
          phone: d.phone,
          email: d.email,
          startDate: d0(d.start),
          endDate: d0(d.end),
          days,
          dayPrice: boat.dayPrice,
          total: rentalTotal(days, Number(boat.dayPrice)),
          deposit: boat.deposit,
          source: "WEBSITE",
          customerNote: d.note,
        },
      });
      await tx.websiteMessage.create({
        data: {
          companyId: company.id,
          kind: "RENTAL",
          name: d.name,
          email: d.email,
          phone: d.phone,
          message: `Rental request ${number}: ${boat.name}, ${d.start} to ${d.end} (${days} day${days === 1 ? "" : "s"})${d.note ? `\n\n${d.note}` : ""}`,
          ipHash,
        },
      });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: "Sorry, the boat is already booked on some of these days. Please choose other dates." };
    throw e;
  }
  done(company.id);
  return { sent: true, number };
}
