"use server";

import { randomBytes } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma, type Tx } from "@/lib/prisma";
import { appUrl, notifyCustomer } from "@/lib/push";
import { requireModule } from "@/lib/auth";
import { customerNamed } from "@/lib/customer-record";
import { portalCustomer } from "@/lib/data/portal";
import { parseCoordinates } from "@/lib/sea";
import { businessToday } from "@/lib/dates";
import { companyIdFor } from "@/lib/data/inventory";
import { ledgerTag } from "@/lib/data/ledger";
import { rentalsTag } from "@/lib/data/rentals";
import { salesTags } from "@/lib/data/sales";
import { websiteTag } from "@/lib/data/website";
import { withNumberRetry } from "@/lib/invoice-numbers";
import { createInvoiceWithLines } from "@/lib/invoicing";
import { TRANSACTION_OPTIONS } from "@/lib/item-codes";
import { nextNumber } from "@/lib/ledger/numbering";
import { canAccessModule, isCompanySlug } from "@/lib/permissions";
import {
  CHARGE_KIND,
  HOLDING,
  MAX_RENTAL_DAYS,
  balance,
  byTheHour,
  closedDayProblem,
  hm,
  hoursOn,
  hoursPrice,
  minutesOf,
  quote,
  rentalDays,
  rentalUsd,
  timesClash,
  type Discount,
  type DayHours,
  type ExtraPick,
  type HourPackage,
  type OpenRules,
  type RentalStatus,
  type Season,
  WEEKDAYS,
} from "@/lib/rentals";
import { tooMany, visitorHash } from "@/lib/visitor";

// Boat rental (D-083, D-085): fleet, extras, blocked days, prices, bookings without double booking,
// pick-up and return checks with signature, charges, desk payments, an invoice from a booking.

export type RentalFormState = { error?: string; saved?: boolean };
type Result = { error?: string; id?: string };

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
const optMoney = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(",", ".")) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 10_000_000), `Enter the ${label} or leave it empty`);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the dates");
const d0 = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;

class Clash extends Error {}

/** Inside a transaction: refuse when the boat is held (confirmed or out booking, or blocked days) at the time asked for. */
type Time = [number, number] | null;

async function assertFree(tx: Tx, boatId: string, start: string, end: string, time: Time, except?: string, checkBlocks = true) {
  // lock the boat row so two confirmations of the same days cannot both pass
  await tx.$queryRaw`SELECT id FROM "RentalBoat" WHERE id = ${boatId} FOR UPDATE`;
  const block = !checkBlocks ? null : await tx.rentalBlock.findFirst({ where: { OR: [{ boatId }, { boatId: null }], startDate: { lte: d0(end) }, endDate: { gte: d0(start) } }, select: { startDate: true, endDate: true, reason: true } });
  if (block) throw new Clash(`The boat is blocked from ${iso(block.startDate)} to ${iso(block.endDate)} (${block.reason}).`);
  const others = await tx.rentalBooking.findMany({
    where: { boatId, status: { in: HOLDING }, startDate: { lte: d0(end) }, endDate: { gte: d0(start) }, ...(except ? { id: { not: except } } : {}) },
    select: { number: true, startDate: true, endDate: true, startMinute: true, endMinute: true },
  });
  const want = { start, end, startMinute: time?.[0] ?? null, endMinute: time?.[1] ?? null };
  const other = others.find((o) => timesClash(want, { start: iso(o.startDate), end: iso(o.endDate), startMinute: o.startMinute, endMinute: o.endMinute }));
  if (other) {
    const hours = other.startMinute != null && other.endMinute != null ? ` from ${hm(other.startMinute)} to ${hm(other.endMinute)}` : "";
    throw new Clash(`The boat is already booked ${other.startDate.getTime() === other.endDate.getTime() ? `on ${iso(other.startDate)}${hours}` : `from ${iso(other.startDate)} to ${iso(other.endDate)}`} (${other.number}).`);
  }
}

async function rules(companyId: string) {
  const s = await prisma.rentalSettings.findUnique({ where: { companyId } });
  return {
    seasons: (s?.seasons ?? []) as Season[],
    discounts: (s?.discounts ?? []) as Discount[],
    checklist: (s?.checklist ?? []) as string[],
    hours: openRules(s),
    instantBook: s?.instantBook ?? true,
  };
}
const openRules = (s: { openFrom: number; openTo: number; weekHours: unknown; dateHours: unknown } | null): OpenRules => ({
  openFrom: s?.openFrom ?? 480,
  openTo: s?.openTo ?? 1200,
  week: (s?.weekHours ?? null) as DayHours[] | null,
  dates: (s?.dateHours ?? null) as Record<string, { from: number; to: number }> | null,
});

type PricedBoat = ReturnType<typeof boatPrices>;

/** The time asked for on a form: whole days, or hours on one day (fields mode=HOURS, startTime "HH:MM", hours). */
function askedTime(formData: FormData, days: number, boat: PricedBoat, day: string, rulesOf: OpenRules): { time: Time; error?: string } {
  if (formData.get("mode") !== "HOURS") return { time: null };
  const open = hoursOn(day, rulesOf);
  if (!open) return { time: null, error: "We are closed that day: choose another day." };
  if (days !== 1) return { time: null, error: "A rental by the hour is on one day: choose the same first and last day." };
  if (!byTheHour(boat)) return { time: null, error: "This boat is rented by the day only." };
  const start = minutesOf(String(formData.get("startTime") ?? ""));
  const hours = Number(formData.get("hours"));
  if (start === null) return { time: null, error: "Choose the start time." };
  if (!Number.isInteger(hours) || hours < 1 || hours > 24) return { time: null, error: "Choose how many hours." };
  const end = start + hours * 60;
  if (start % 30) return { time: null, error: "Start on the hour or the half hour." };
  if (start < open.from || end > open.to) return { time: null, error: `That day, rentals by the hour run from ${hm(open.from)} to ${hm(open.to)}.` };
  if (hoursPrice(boat, hours) === null) return { time: null, error: `${hours} hour${hours === 1 ? " is" : "s are"} not offered for this boat.` };
  return { time: [start, end] };
}
const timeData = (time: Time) => ({ slot: time ? "HOURS" : "DAY", startMinute: time?.[0] ?? null, endMinute: time?.[1] ?? null });

/** Extras picked on a form: fields "extra:<id>" holding a quantity. Only active extras of the company (and published ones for the website). */
async function pickedExtras(companyId: string, formData: FormData, websiteOnly: boolean): Promise<ExtraPick[]> {
  const wanted = new Map<string, number>();
  for (const [k, v] of formData) {
    if (!k.startsWith("extra:")) continue;
    const q = Math.floor(Number(v));
    if (Number.isFinite(q) && q > 0) wanted.set(k.slice(6), Math.min(q, 99));
  }
  if (!wanted.size) return [];
  const rows = await prisma.rentalExtra.findMany({ where: { companyId, active: true, id: { in: [...wanted.keys()] }, ...(websiteOnly ? { published: true } : {}) } });
  return rows.map((e) => ({ id: e.id, name: e.name, price: Number(e.price), per: e.per === "DAY" ? "DAY" : "BOOKING", quantity: wanted.get(e.id)! }));
}

const priced = (q: ReturnType<typeof quote>) => ({
  total: q.rental,
  priceLines: q.lines,
  extrasTotal: q.extrasTotal,
  extras: { create: q.extras.map((e) => ({ extraId: e.id ?? null, name: e.name, price: e.price, per: e.per, quantity: e.quantity, amount: e.amount })) },
});
function boatPrices(boat: { dayPrice: unknown; weekendPrice: unknown; hourPrice: unknown; minHours: number | null; packages: unknown }) {
  return {
    dayPrice: Number(boat.dayPrice),
    weekendPrice: boat.weekendPrice === null ? null : Number(boat.weekendPrice),
    hourPrice: boat.hourPrice === null ? null : Number(boat.hourPrice),
    minHours: boat.minHours,
    packages: ((boat.packages ?? []) as HourPackage[]).map((p) => ({ hours: Number(p.hours), price: Number(p.price) })),
  };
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
  hourPrice: optMoney("price of one hour"),
  minHours: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 24), "The shortest rental is 1 to 24 hours"),
  packages: z
    .string()
    .optional()
    .transform((v, c) => {
      try {
        return v ? (JSON.parse(v) as unknown) : [];
      } catch {
        c.addIssue({ code: "custom", message: "The hour packages couldn't be read." });
        return z.NEVER;
      }
    })
    .pipe(z.array(z.object({ hours: z.number().int("Packages are in whole hours").min(1).max(24), price: z.number().min(0).max(10_000_000) })).max(8, "Up to 8 packages"))
    .refine((list) => new Set(list.map((p) => p.hours)).size === list.length, "Two packages have the same number of hours"),
  weekendPrice: optMoney("weekend day price"),
  deposit: money("deposit"),
  description: opt(2000),
  imageId: opt(40),
});

export async function saveRentalBoat(companySlug: string, boatId: string | null, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = boatSchema.safeParse({ ...Object.fromEntries(formData), deposit: formData.get("deposit") || "0" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // D-103: more pictures, in order; only the company's own website pictures are kept
  const asked = [...new Set(formData.getAll("photo").map(String).filter((id) => /^[a-z0-9]{10,40}$/i.test(id)))].slice(0, 12);
  const own = asked.length ? new Set((await prisma.websiteImage.findMany({ where: { id: { in: asked }, companyId }, select: { id: true } })).map((x) => x.id)) : new Set<string>();
  const photoIds = asked.filter((id) => own.has(id) && id !== parsed.data.imageId);
  const data = { ...parsed.data, photoIds, published: formData.get("published") === "on", active: formData.get("active") === "on" };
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

// ── Extras ──

const extraSchema = z.object({
  name: z.string().trim().min(2, "Name the extra").max(120),
  price: money("price"),
  per: z.enum(["BOOKING", "DAY"]),
});

/** Add or edit an extra (skipper, fuel package, water toys). */
export async function saveRentalExtra(companySlug: string, extraId: string | null, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = extraSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = { ...parsed.data, published: formData.get("published") === "on", active: formData.get("active") === "on" };
  if (extraId) {
    const n = await prisma.rentalExtra.updateMany({ where: { id: extraId, companyId }, data });
    if (!n.count) return { error: "This extra no longer exists." };
  } else {
    const last = await prisma.rentalExtra.aggregate({ where: { companyId }, _max: { position: true } });
    await prisma.rentalExtra.create({ data: { ...data, companyId, position: (last._max.position ?? 0) + 1 } });
  }
  done(companyId);
  redirect(`/c/${slug}/rentals?tab=setup`);
}

// ── Blocked days ──

const blockSchema = z.object({ boatId: z.string().min(1, "Choose the boat or every boat"), start: day, end: day, reason: z.string().trim().min(2, "Say why (maintenance, owner use…)").max(200) });

/** Block days of a boat (maintenance, owner use). Refused when a confirmed booking already holds one of them. */
export async function addRentalBlock(companySlug: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = blockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (!rentalDays(d.start, d.end)) return { error: "The last day cannot be before the first day." };
  const res = await lockDays(companyId, d.boatId === "ALL" ? null : d.boatId, d.start, d.end, d.reason);
  if (res.error) return res;
  done(companyId);
  redirect(`/c/${slug}/rentals?from=${d.start}`);
}

/** Close days for one boat, or for every boat (boatId null). Refused when a confirmed booking holds one of them. */
async function lockDays(companyId: string, boatId: string | null, start: string, end: string, reason: string): Promise<Result> {
  const boats = boatId
    ? await prisma.rentalBoat.findMany({ where: { id: boatId, companyId }, select: { id: true } })
    : await prisma.rentalBoat.findMany({ where: { companyId }, select: { id: true } });
  if (boatId && !boats.length) return { error: "Choose a boat of the fleet." };
  try {
    await prisma.$transaction(async (tx) => {
      // closing days already closed is fine: only bookings stop it
      for (const b of boats) await assertFree(tx, b.id, start, end, null, undefined, false);
      await tx.rentalBlock.create({ data: { companyId, boatId, startDate: d0(start), endDate: d0(end), reason } });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: `${e.message} Move or cancel that booking first.` };
    throw e;
  }
  return {};
}

/** Calendar: close one day for one boat or for every boat. */
export async function lockRentalDay(companySlug: string, boatId: string | null, date: string, reason: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a day." };
  const why = reason.trim().slice(0, 200) || "Closed";
  const res = await lockDays(companyId, boatId, date, date, why);
  if (!res.error) done(companyId);
  return res;
}

/**
 * Calendar: other opening hours on one date (D-087), for example a short day before a holiday, or a closed weekday
 * opened for once. Refused when a booking by the hour that day would fall outside the new hours.
 */
export async function setRentalDateHours(companySlug: string, date: string, from: number, to: number): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a day." };
  if (date < businessToday()) return { error: "This day is past." };
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > 1440 || from % 30 || to % 30) return { error: "Choose times on the hour or the half hour." };
  if (to - from < 60) return { error: "Open at least an hour." };
  const outside = await prisma.rentalBooking.findFirst({
    where: { companyId, status: { in: HOLDING }, startDate: d0(date), endDate: d0(date), startMinute: { not: null }, OR: [{ startMinute: { lt: from } }, { endMinute: { gt: to } }] },
    select: { number: true, startMinute: true, endMinute: true },
  });
  if (outside) return { error: `${outside.number} runs ${hm(outside.startMinute!)} to ${hm(outside.endMinute!)}, outside these hours. Move it first.` };
  await saveDateHours(companyId, (all) => ({ ...all, [date]: { from, to } }));
  done(companyId);
  return {};
}

/** Calendar: back to the usual hours of the weekday on one date. */
export async function clearRentalDateHours(companySlug: string, date: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  await saveDateHours(companyId, (all) => {
    const next = { ...all };
    delete next[date];
    return next;
  });
  done(companyId);
  return {};
}

async function saveDateHours(companyId: string, change: (all: Record<string, { from: number; to: number }>) => Record<string, { from: number; to: number }>) {
  const s = await prisma.rentalSettings.findUnique({ where: { companyId }, select: { dateHours: true } });
  const today = businessToday();
  // past dates are dropped: only what is still to come is kept
  const kept = Object.fromEntries(Object.entries(change((s?.dateHours ?? {}) as Record<string, { from: number; to: number }>)).filter(([k]) => k >= today));
  await prisma.rentalSettings.upsert({ where: { companyId }, create: { companyId, dateHours: kept }, update: { dateHours: kept } });
}

/**
 * Calendar: open one day again. Removes the day from the closures that hold it for this boat (or, for every boat,
 * the closures of every boat): a closure over several days is cut in two around that day.
 */
export async function openRentalDay(companySlug: string, boatId: string | null, date: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a day." };
  const day = d0(date);
  const hits = await prisma.rentalBlock.findMany({
    where: { companyId, startDate: { lte: day }, endDate: { gte: day }, ...(boatId ? { OR: [{ boatId }, { boatId: null }] } : {}) },
  });
  if (!hits.length) return { error: "This day is already open." };
  if (boatId && hits.some((k) => k.boatId === null)) return { error: "The whole business is closed that day: open it for every boat first." };
  const prev = new Date(day.getTime() - 86400000);
  const next = new Date(day.getTime() + 86400000);
  await prisma.$transaction(async (tx) => {
    for (const k of hits) {
      await tx.rentalBlock.delete({ where: { id: k.id } });
      const keep = [
        ...(k.startDate < day ? [{ startDate: k.startDate, endDate: prev }] : []),
        ...(k.endDate > day ? [{ startDate: next, endDate: k.endDate }] : []),
      ];
      for (const part of keep) await tx.rentalBlock.create({ data: { companyId, boatId: k.boatId, reason: k.reason, ...part } });
    }
  });
  done(companyId);
  return {};
}

export async function removeRentalBlock(companySlug: string, blockId: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const n = await prisma.rentalBlock.deleteMany({ where: { id: blockId, companyId } });
  if (!n.count) return { error: "This block no longer exists." };
  done(companyId);
  return {};
}

// ── Settings: seasons, discounts, checklist, terms ──

const settingsSchema = z.object({
  seasons: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name every season").max(60),
        from: z.string().regex(/^\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{2}-\d{2}$/),
        percent: z.number().min(-90, "A season can lower prices by 90% at most").max(500),
      }),
    )
    .max(12),
  discounts: z.array(z.object({ minDays: z.number().int().min(2, "A discount starts at 2 days or more").max(365), percent: z.number().gt(0, "A discount must be more than 0%").max(90) })).max(6),
  checklist: z.array(z.string().trim().min(1).max(120)).max(30),
  terms: z.string().trim().max(8000).nullable(),
  openFrom: z.number().int().min(0).max(1440),
  openTo: z.number().int().min(0).max(1440),
  instantBook: z.boolean(),
  weekHours: z.array(z.object({ open: z.boolean(), from: z.number().int().min(0).max(1440), to: z.number().int().min(0).max(1440) })).length(7),
  fuelEighthPrice: z.number().min(0).max(100000),
  // D-091: the customer app
  meetingPoint: z.string().trim().max(1000).nullable(),
  mapQuery: z.string().trim().max(300).nullable(),
  cancelRules: z.string().trim().max(4000).nullable(),
  whatToBring: z.string().trim().max(2000).nullable(),
  signAhead: z.boolean(),
  askIdPhoto: z.boolean(),
  reminderHour: z.number().int().min(6, "Send the reminder between 06:00 and 22:00").max(22, "Send the reminder between 06:00 and 22:00"),
  // D-105: the sea forecast spot, as Google Maps copies it ("33.8938, 35.5018"); empty: no forecast
  seaSpot: z.string().trim().max(60).nullable(),
});

export async function saveRentalSettings(companySlug: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { companyId } = await ctx(companySlug);
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "The form couldn't be read. Please try again." };
  }
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.openTo - parsed.data.openFrom < 60) return { error: "The boats must be out for at least an hour a day: check the opening hours." };
  const short = parsed.data.weekHours.findIndex((w) => w.open && (w.to - w.from < 60 || w.from % 30 || w.to % 30));
  if (short >= 0) return { error: `${WEEKDAYS[short]}: open at least an hour, on the hour or the half hour.` };
  if (!parsed.data.weekHours.some((w) => w.open)) return { error: "Open at least one day of the week." };
  const blank = (v: string | null) => v || null;
  const spot = parsed.data.seaSpot ? parseCoordinates(parsed.data.seaSpot) : null;
  if (parsed.data.seaSpot && !spot) return { error: "The forecast spot should be two numbers, as Google Maps copies them: 33.8938, 35.5018." };
  const { seaSpot: _spot, ...rest } = parsed.data;
  void _spot;
  const d = { ...rest, seaLat: spot?.lat ?? null, seaLng: spot?.lng ?? null, terms: blank(rest.terms), meetingPoint: blank(rest.meetingPoint), mapQuery: blank(rest.mapQuery), cancelRules: blank(rest.cancelRules), whatToBring: blank(rest.whatToBring) };
  await prisma.rentalSettings.upsert({ where: { companyId }, create: { companyId, ...d }, update: d });
  done(companyId);
  return { saved: true };
}

// ── Bookings by staff ──

const staffSchema = z.object({
  boatId: z.string().min(1, "Choose the boat"),
  start: day,
  end: day,
  customerId: z.string().optional().transform((v) => v || null),
  customerName: z.string().trim().max(200).optional(),
  phone: opt(60),
  email: z.string().trim().max(200).optional().transform((v) => v || null).refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email or leave it empty"),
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
  const prices = boatPrices(boat);
  const { seasons, discounts, hours } = await rules(companyId);
  const closed = closedDayProblem(d.start, d.end, hours);
  if (closed) return { error: `${closed} To take it anyway, set hours for that day in the calendar.` };
  const asked = askedTime(formData, days, prices, d.start, hours);
  if (asked.error) return { error: asked.error };
  const customer = d.customerId ? await prisma.customer.findUnique({ where: { id: d.customerId }, select: { id: true, name: true, phone: true, email: true } }) : null;
  const name = customer?.name ?? d.customerName?.trim();
  if (!name || name.length < 2) return { error: "Choose the customer or type their name." };
  const linked = customer ?? (await customerNamed(name, { phone: d.phone, email: d.email }));
  const q = quote({ start: d.start, end: d.end, time: asked.time && { start: asked.time[0], end: asked.time[1] }, boat: prices, seasons, discounts, extras: await pickedExtras(companyId, formData, false) });
  let id = "";
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, boat.id, d.start, d.end, asked.time);
      const b = await tx.rentalBooking.create({
        data: {
          companyId,
          number: await nextNumber(tx, companyId, "RB", d0(d.start).getUTCFullYear()),
          boatId: boat.id,
          customerId: linked.id,
          customerName: linked.name,
          phone: d.phone ?? customer?.phone ?? null,
          email: d.email ?? customer?.email ?? null,
          startDate: d0(d.start),
          endDate: d0(d.end),
          days,
          ...timeData(asked.time),
          dayPrice: boat.dayPrice,
          deposit: boat.deposit,
          status: "CONFIRMED",
          source: "STAFF",
          staffNote: d.staffNote,
          ...priced(q),
        },
        select: { id: true },
      });
      id = b.id;
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: e.message };
    throw e;
  }
  done(companyId);
  redirect(`/c/${slug}/rentals/${id}`);
}

/** Confirm a request: the boat is held for those days (refused if another booking or a block holds it). */
export async function confirmRental(companySlug: string, bookingId: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId } });
  if (!b || b.status !== "REQUESTED") return { error: "Only a request can be confirmed." };
  const linked = b.customerId ? null : await customerNamed(b.customerName, { phone: b.phone, email: b.email });
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, b.boatId, iso(b.startDate), iso(b.endDate), b.startMinute != null && b.endMinute != null ? [b.startMinute, b.endMinute] : null, b.id);
      await tx.rentalBooking.update({ where: { id: b.id }, data: { status: "CONFIRMED", ...(linked ? { customerId: linked.id } : {}) } });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: e.message };
    throw e;
  }
  done(companyId);
  const who = b.customerId ?? linked?.id;
  if (who) await notifyCustomer(who, "trips", { title: "Booking confirmed", body: `${b.number}: the boat is yours. See you on board.`, url: await appUrl(who, `/rentals/${b.id}`) });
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
  const b = await prisma.rentalBooking.findUnique({ where: { id: bookingId }, select: { number: true, customerId: true } });
  if (b?.customerId) await notifyCustomer(b.customerId, "trips", { title: move === "cancel" ? "Booking cancelled" : "Booking not possible", body: `${b.number}: ${move === "cancel" ? "this booking is cancelled" : "we could not take this request"}. Message us for another day.`, url: await appUrl(b.customerId, `/rentals/${bookingId}`) });
  return {};
}

// ── Pick-up and return ──

const fuel = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 8), "Choose the fuel level");
const hours = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(",", ".")) : null))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 1_000_000), "Engine hours must be a number");
const SIGNATURE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

const outSchema = z.object({
  fuel,
  hours,
  note: opt(2000),
  signature: z
    .string()
    .max(400_000, "The signature is too large. Clear it and sign again.")
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || SIGNATURE.test(v), "The signature could not be read. Clear it and sign again."),
  signedBy: opt(120),
  depositAmount: optMoney("deposit taken"),
  depositMethod: z.enum(["CASH", "CARD", "TRANSFER"]).optional(),
});

/** The checklist ticks of a form ("check" fields), against the company's list. */
const checks = (list: string[], formData: FormData) => {
  const ticked = new Set(formData.getAll("check").map(String));
  return list.map((item) => ({ item, ok: ticked.has(item) }));
};

/** Pick-up: the boat leaves with the customer after the check, signed by the customer; the deposit is taken. */
export async function rentalOut(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId, user } = await ctx(companySlug);
  const parsed = outSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.fuel === null) return { error: "Choose the fuel level at pick-up." };
  if (d.signature && !d.signedBy) return { error: "Type the name of the person who signed." };
  const { checklist } = await rules(companyId);
  const deposit = d.depositAmount && d.depositAmount > 0 ? d.depositAmount : 0;
  const n = await prisma.$transaction(async (tx) => {
    const n = await tx.rentalBooking.updateMany({
      where: { id: bookingId, companyId, status: "CONFIRMED" },
      data: {
        status: "OUT",
        outAt: new Date(),
        outNote: d.note,
        outFuel: d.fuel,
        outHours: d.hours,
        outChecks: checks(checklist, formData),
        outSignature: d.signature,
        outSignedBy: d.signature ? d.signedBy : null,
        ...(deposit ? { depositReceived: true } : {}),
      },
    });
    if (n.count && deposit)
      await tx.rentalPayment.create({ data: { companyId, bookingId, kind: "DEPOSIT", method: d.depositMethod ?? "CASH", amount: deposit, date: d0(businessToday()), note: "Taken at pick-up", createdById: user.id } });
    return n.count;
  });
  if (!n) return { error: "Only a confirmed booking can go out." };
  done(companyId);
  redirect(`/c/${slug}/rentals/${bookingId}`);
}

const backSchema = z.object({
  fuel,
  hours,
  note: opt(2000),
  fuelCharge: optMoney("fuel charge"),
  lateCharge: optMoney("late return charge"),
  damageCharge: optMoney("damage charge"),
  damageNote: opt(300),
  cleaningCharge: optMoney("cleaning charge"),
});

/** Return: the boat is back after the check; fuel, late return, damage and cleaning become charges. */
export async function rentalReturned(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { slug, companyId } = await ctx(companySlug);
  const parsed = backSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.fuel === null) return { error: "Choose the fuel level at the return." };
  if (d.damageCharge && !d.damageNote) return { error: "Describe the damage you charge for." };
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId }, select: { outHours: true } });
  if (b && b.outHours !== null && d.hours !== null && d.hours < Number(b.outHours)) return { error: `Engine hours cannot be lower than at pick-up (${Number(b.outHours)}).` };
  const { checklist } = await rules(companyId);
  const charges = (
    [
      ["FUEL", d.fuelCharge, "Fuel"],
      ["LATE", d.lateCharge, "Late return"],
      ["DAMAGE", d.damageCharge, `Damage: ${d.damageNote ?? ""}`],
      ["CLEANING", d.cleaningCharge, "Cleaning"],
    ] as const
  ).filter(([, amount]) => amount && amount > 0);
  const n = await prisma.$transaction(async (tx) => {
    const n = await tx.rentalBooking.updateMany({
      where: { id: bookingId, companyId, status: "OUT" },
      data: { status: "RETURNED", returnedAt: new Date(), returnNote: d.note, backFuel: d.fuel, backHours: d.hours, backChecks: checks(checklist, formData) },
    });
    if (n.count && charges.length) await tx.rentalCharge.createMany({ data: charges.map(([kind, amount, label]) => ({ bookingId, kind, label, amount: amount! })) });
    return n.count;
  });
  if (!n) return { error: "Only a boat that is out can come back." };
  done(companyId);
  redirect(`/c/${slug}/rentals/${bookingId}`);
}

// ── Charges and desk payments ──

const chargeSchema = z.object({
  kind: z.enum(Object.keys(CHARGE_KIND) as [keyof typeof CHARGE_KIND, ...(keyof typeof CHARGE_KIND)[]]),
  label: z.string().trim().min(2, "Describe the charge").max(200),
  amount: money("amount"),
});

export async function addRentalCharge(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { companyId } = await ctx(companySlug);
  const parsed = chargeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!parsed.data.amount) return { error: "Enter the amount." };
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId }, select: { status: true, invoiceId: true } });
  if (!b || !["CONFIRMED", "OUT", "RETURNED"].includes(b.status)) return { error: "Charges go on a confirmed, out or returned booking." };
  if (b.invoiceId) return { error: "This booking is invoiced already: put the charge on a new invoice." };
  await prisma.rentalCharge.create({ data: { bookingId, ...parsed.data } });
  done(companyId);
  return { saved: true };
}

export async function removeRentalCharge(companySlug: string, chargeId: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const c = await prisma.rentalCharge.findFirst({ where: { id: chargeId, booking: { companyId } }, select: { id: true, booking: { select: { invoiceId: true } } } });
  if (!c) return { error: "This charge no longer exists." };
  if (c.booking.invoiceId) return { error: "This booking is invoiced: its charges are on the invoice." };
  await prisma.rentalCharge.delete({ where: { id: c.id } });
  done(companyId);
  return {};
}

const paymentSchema = z.object({
  kind: z.enum(["PAYMENT", "REFUND", "DEPOSIT", "DEPOSIT_BACK"]),
  method: z.enum(["CASH", "CARD", "TRANSFER", "DEPOSIT"]),
  amount: money("amount"),
  date: day,
  note: opt(300),
});

const heldOf = (payments: { kind: string; method: string; amount: unknown }[]) =>
  r2(payments.reduce((s, x) => s + (x.kind === "DEPOSIT" ? 1 : x.kind === "DEPOSIT_BACK" || (x.kind === "PAYMENT" && x.method === "DEPOSIT") ? -1 : 0) * Number(x.amount), 0));

/** Money taken or given back at the desk. Kept on the booking only: it is not posted to the books. */
export async function addRentalPayment(companySlug: string, bookingId: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const { companyId, user } = await ctx(companySlug);
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  if (!p.amount) return { error: "Enter the amount." };
  if (p.date > businessToday()) return { error: "The date cannot be in the future." };
  if (p.method === "DEPOSIT" && p.kind !== "PAYMENT") return { error: "Only a payment can be taken out of the deposit." };
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId }, include: { charges: true, payments: true } });
  if (!b || b.status === "DECLINED") return { error: "This booking cannot take payments." };
  const bal = balance({
    total: Number(b.total),
    extrasTotal: Number(b.extrasTotal),
    charges: b.charges.map((c) => ({ amount: Number(c.amount) })),
    payments: b.payments.map((x) => ({ kind: x.kind, method: x.method, amount: Number(x.amount) })),
  });
  const usd = rentalUsd;
  if ((p.kind === "DEPOSIT_BACK" || p.method === "DEPOSIT") && p.amount > bal.depositHeld + 0.001) return { error: `The desk holds ${usd(bal.depositHeld)} of deposit for this booking.` };
  if (p.kind === "REFUND" && p.amount > bal.paid + 0.001) return { error: `Only ${usd(bal.paid)} was paid on this booking.` };
  await prisma.$transaction(async (tx) => {
    await tx.rentalPayment.create({ data: { companyId, bookingId, kind: p.kind, method: p.method, amount: p.amount, date: d0(p.date), note: p.note, createdById: user.id } });
    const all = await tx.rentalPayment.findMany({ where: { bookingId }, select: { kind: true, method: true, amount: true } });
    await tx.rentalBooking.update({ where: { id: bookingId }, data: { depositReceived: heldOf(all) > 0 } });
  });
  done(companyId);
  return { saved: true };
}

export async function removeRentalPayment(companySlug: string, paymentId: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const p = await prisma.rentalPayment.findFirst({ where: { id: paymentId, companyId } });
  if (!p) return { error: "This payment no longer exists." };
  await prisma.$transaction(async (tx) => {
    await tx.rentalPayment.delete({ where: { id: p.id } });
    const rest = await tx.rentalPayment.findMany({ where: { bookingId: p.bookingId }, select: { kind: true, method: true, amount: true } });
    await tx.rentalBooking.update({ where: { id: p.bookingId }, data: { depositReceived: heldOf(rest) > 0 } });
  });
  done(companyId);
  return {};
}

// ── Invoice from a booking ──

/** Make the sales invoice of a booking (rental, extras, charges) through the normal invoice path, posted to the books. */
export async function invoiceRental(companySlug: string, bookingId: string, applyVat: boolean): Promise<Result> {
  const { slug, companyId, user } = await ctx(companySlug);
  if (!canAccessModule(user, slug, "invoices")) return { error: "You need access to Invoices to make an invoice." };
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId }, include: { boat: true, extras: true, charges: true } });
  if (!b || !["CONFIRMED", "OUT", "RETURNED"].includes(b.status)) return { error: "Only a confirmed, out or returned booking can be invoiced." };
  if (b.invoiceId) return { error: "This booking is invoiced already." };
  const when = `${iso(b.startDate)}${b.endDate > b.startDate ? ` to ${iso(b.endDate)}` : ""}${b.startMinute != null && b.endMinute != null ? `, ${hm(b.startMinute)} - ${hm(b.endMinute)}` : ""}`;
  const lines = [
    { title: `Boat rental: ${b.boat.name}`, description: `${b.number}, ${when}, ${b.days} day${b.days === 1 ? "" : "s"}`, quantity: 1, unitPrice: Number(b.total) },
    ...b.extras.map((e) => ({ title: e.name, description: e.per === "DAY" ? `${e.quantity} × ${Number(e.price)} a day` : null, quantity: 1, unitPrice: Number(e.amount) })),
    ...b.charges.map((c) => ({ title: c.label, description: CHARGE_KIND[c.kind as keyof typeof CHARGE_KIND] ?? null, quantity: 1, unitPrice: Number(c.amount) })),
  ].filter((l) => l.unitPrice > 0);
  if (!lines.length) return { error: "There is nothing to invoice on this booking." };
  const customer = b.customerId
    ? await prisma.customer.findUnique({ where: { id: b.customerId } })
    : await prisma.customer.findUnique({ where: { id: (await customerNamed(b.customerName, { phone: b.phone, email: b.email })).id } });
  if (!customer) return { error: "The customer of this booking no longer exists." };
  const today = d0(businessToday());
  const invoice = await withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
      // the booking row is locked so two clicks cannot make two invoices
      const [row] = await tx.$queryRaw<{ invoiceId: string | null }[]>`SELECT "invoiceId" FROM "RentalBooking" WHERE id = ${b.id} FOR UPDATE`;
      if (row?.invoiceId) return null;
      const inv = await createInvoiceWithLines(tx, {
        slug,
        companyId,
        createdById: user.id,
        invoiceDate: today,
        dueDate: today,
        customer: { id: customer.id, name: customer.name, address: customer.address, email: customer.email, phone: customer.phone, taxNumber: customer.taxNumber, attention: customer.contactName },
        subject: `Boat rental ${b.number}`,
        reference: b.number,
        notes: null,
        applyVat,
        lines,
      });
      await tx.rentalBooking.update({ where: { id: b.id }, data: { invoiceId: inv.id, customerId: customer.id } });
      return inv;
    }, TRANSACTION_OPTIONS),
  );
  if (!invoice) return { error: "This booking is invoiced already." };
  updateTag(salesTags.invoices(companyId));
  updateTag(ledgerTag(companyId));
  done(companyId);
  return { id: invoice.id };
}

// ── From the website (public, no login) ──

export type RentalRequestState = { error?: string; sent?: boolean; number?: string; total?: number; booked?: boolean };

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
  const prices = boatPrices(boat);
  const { seasons, discounts, hours, instantBook } = await rules(company.id);
  const closed = closedDayProblem(d.start, d.end, hours);
  if (closed) return { error: closed };
  const asked = askedTime(formData, days, prices, d.start, hours);
  if (asked.error) return { error: asked.error };
  const ipHash = await visitorHash();
  if (await tooMany(company.id, ipHash)) return { error: "We received several requests from you already. We'll call you soon." };
  const q = quote({ start: d.start, end: d.end, time: asked.time && { start: asked.time[0], end: asked.time[1] }, boat: prices, seasons, discounts, extras: await pickedExtras(company.id, formData, true) });
  // booked at once: the customer record is made now, as a confirmation by the desk would
  // signed in to the customer app (D-090): the booking goes on their account whether or not it is confirmed now
  const me = await portalCustomer(String(formData.get("portal") ?? ""));
  const linked = me ?? (instantBook ? await customerNamed(d.name, { phone: d.phone, email: d.email }) : null);
  let number = "";
  try {
    await prisma.$transaction(async (tx) => {
      await assertFree(tx, boat.id, d.start, d.end, asked.time);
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
          ...timeData(asked.time),
          dayPrice: boat.dayPrice,
          deposit: boat.deposit,
          source: "WEBSITE",
          ...(linked ? { customerId: linked.id } : {}),
          ...(instantBook ? { status: "CONFIRMED" } : {}),
          customerNote: d.note,
          ...priced(q),
        },
      });
      const when = asked.time ? `${d.start}, ${hm(asked.time[0])} - ${hm(asked.time[1])}` : `${d.start} to ${d.end} (${days} day${days === 1 ? "" : "s"})`;
      const extras = q.extras.length ? `\nExtras: ${q.extras.map((e) => `${e.name}${e.quantity > 1 ? ` × ${e.quantity}` : ""}`).join(", ")}` : "";
      await tx.websiteMessage.create({
        data: {
          companyId: company.id,
          kind: "RENTAL",
          name: d.name,
          email: d.email,
          phone: d.phone,
          message: `${instantBook ? "Booked online" : "Rental request"} ${number}: ${boat.name}, ${when}, quoted $${q.total}${extras}${d.note ? `\n\n${d.note}` : ""}`,
          ipHash,
        },
      });
    }, TRANSACTION_OPTIONS);
  } catch (e) {
    if (e instanceof Clash) return { error: "Sorry, the boat is already booked at that time. Please choose other dates." };
    throw e;
  }
  done(company.id);
  return { sent: true, number, total: q.total, booked: instantBook };
}

// ── Reviews (D-103) ──

/** Answer a review publicly (shown under it on the boat's page); empty removes the answer. */
export async function replyRentalReview(companySlug: string, reviewId: string, reply: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const text = reply.trim();
  if (text.length > 1000) return { error: "Keep the answer under 1,000 characters." };
  const n = await prisma.rentalReview.updateMany({ where: { id: reviewId, companyId }, data: { reply: text || null, repliedAt: text ? new Date() : null } });
  if (!n.count) return { error: "This review no longer exists." };
  done(companyId);
  return {};
}

/** Hide a review from the website and the app (abuse, personal data), with the reason; or show it again. */
export async function hideRentalReview(companySlug: string, reviewId: string, hidden: boolean, reason: string): Promise<Result> {
  const { companyId } = await ctx(companySlug);
  const why = reason.trim();
  if (hidden && why.length < 3) return { error: "Say why it is hidden." };
  if (why.length > 200) return { error: "Keep the reason under 200 characters." };
  const n = await prisma.rentalReview.updateMany({ where: { id: reviewId, companyId }, data: { hidden, hiddenReason: hidden ? why : null } });
  if (!n.count) return { error: "This review no longer exists." };
  done(companyId);
  return {};
}

// ── Calendar feed (D-105) ──

/** The secret of a boat's calendar feed, made the first time; `fresh` makes a new one (the old address stops). */
export async function rentalCalendarToken(companySlug: string, boatId: string, fresh: boolean): Promise<Result & { token?: string }> {
  const { companyId } = await ctx(companySlug);
  const boat = await prisma.rentalBoat.findFirst({ where: { id: boatId, companyId }, select: { id: true, calendarToken: true } });
  if (!boat) return { error: "This boat no longer exists." };
  if (boat.calendarToken && !fresh) return { token: boat.calendarToken };
  const token = randomBytes(24).toString("base64url");
  await prisma.rentalBoat.update({ where: { id: boat.id }, data: { calendarToken: token } });
  return { token };
}
