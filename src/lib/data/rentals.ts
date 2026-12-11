import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { DATA_TAG } from "@/lib/cache-tag";
import { companyIdFor } from "@/lib/data/inventory";
import { websiteTag } from "@/lib/data/website";
import type { CompanySlug } from "@/lib/permissions";
import { summarize } from "@/lib/rental-reviews";
import { seaForecast } from "@/lib/data/forecast";
import { HOLDING, looksLikeTest, weekOf, type DayHours, type Discount, type HourPackage, type RentalStatus, type Season } from "@/lib/rentals";

// Boat rental data (D-083). Everything is cached per company and dropped when a rental changes.

export const rentalsTag = (companyId: string) => `rentals:${companyId}`;
const iso = (d: Date) => d.toISOString().slice(0, 10);

async function loadEnabled(companyId: string) {
  "use cache";
  cacheTag(DATA_TAG, websiteTag(companyId), rentalsTag(companyId));
  cacheLife("hours");
  const s = await prisma.websiteSettings.findUnique({ where: { companyId }, select: { showRentals: true } });
  return s?.showRentals ?? false;
}

/** The "Boat rentals" tick of Marketing → Website: Rentals in the app and on the website. */
export async function rentalsEnabled(slug: CompanySlug) {
  return loadEnabled(await companyIdFor(slug));
}

async function loadRentals(companyId: string) {
  "use cache";
  cacheTag(DATA_TAG, rentalsTag(companyId));
  cacheLife("hours");
  const [boats, bookings, extras, blocks, settings, reviews] = await Promise.all([
    prisma.rentalBoat.findMany({ where: { companyId }, orderBy: [{ active: "desc" }, { position: "asc" }, { createdAt: "asc" }] }),
    prisma.rentalBooking.findMany({
      where: { companyId },
      include: {
        boat: { select: { id: true, name: true } },
        extras: { orderBy: { name: "asc" } },
        charges: { orderBy: { createdAt: "asc" } },
        payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
      },
      orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    }),
    prisma.rentalExtra.findMany({ where: { companyId }, orderBy: [{ active: "desc" }, { position: "asc" }, { createdAt: "asc" }] }),
    prisma.rentalBlock.findMany({ where: { companyId }, include: { boat: { select: { id: true, name: true } } }, orderBy: { startDate: "asc" } }),
    prisma.rentalSettings.findUnique({ where: { companyId } }),
    prisma.rentalReview.findMany({ where: { companyId }, include: { booking: { select: { number: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    settings: {
      seasons: (settings?.seasons ?? []) as Season[],
      discounts: (settings?.discounts ?? []) as Discount[],
      checklist: (settings?.checklist ?? []) as string[],
      terms: settings?.terms ?? null,
      openFrom: settings?.openFrom ?? 480,
      openTo: settings?.openTo ?? 1200,
      instantBook: settings?.instantBook ?? true,
      weekHours: weekOf({ openFrom: settings?.openFrom ?? 480, openTo: settings?.openTo ?? 1200, week: (settings?.weekHours ?? null) as DayHours[] | null }),
      dateHours: (settings?.dateHours ?? {}) as Record<string, { from: number; to: number }>,
      fuelEighthPrice: Number(settings?.fuelEighthPrice ?? 0),
      // D-091, shown in the customer app only once filled in
      meetingPoint: settings?.meetingPoint ?? null,
      mapQuery: settings?.mapQuery ?? null,
      cancelRules: settings?.cancelRules ?? null,
      whatToBring: settings?.whatToBring ?? null,
      signAhead: settings?.signAhead ?? false,
      askIdPhoto: settings?.askIdPhoto ?? false,
      reminderHour: settings?.reminderHour ?? 18,
      seaLat: settings?.seaLat ?? null, // D-105
      seaLng: settings?.seaLng ?? null,
    },
    // D-103: every review, hidden ones too (the staff list); the website and app show only the others
    reviews: reviews.map((v) => ({
      id: v.id,
      boatId: v.boatId,
      bookingId: v.bookingId,
      number: v.booking.number,
      name: v.name,
      rating: v.rating,
      accuracy: v.accuracy,
      condition: v.condition,
      team: v.team,
      text: v.text,
      tripDate: iso(v.tripDate),
      hidden: v.hidden,
      hiddenReason: v.hiddenReason,
      reply: v.reply,
      repliedAt: v.repliedAt,
      createdAt: v.createdAt,
    })),
    extras: extras.map((e) => ({ id: e.id, name: e.name, price: Number(e.price), per: e.per as "BOOKING" | "DAY", published: e.published, active: e.active })),
    blocks: blocks.map((k) => ({ id: k.id, boat: k.boat, start: iso(k.startDate), end: iso(k.endDate), reason: k.reason })),
    boats: boats.map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind,
      length: b.length,
      guests: b.guests,
      dayPrice: Number(b.dayPrice),
      hourPrice: b.hourPrice === null ? null : Number(b.hourPrice),
      minHours: b.minHours,
      packages: ((b.packages ?? []) as { hours: number; price: number }[]).map((p) => ({ hours: Number(p.hours), price: Number(p.price) })) as HourPackage[],
      weekendPrice: b.weekendPrice === null ? null : Number(b.weekendPrice),
      deposit: Number(b.deposit),
      description: b.description,
      imageId: b.imageId,
      photoIds: b.photoIds,
      published: b.published,
      active: b.active,
    })),
    bookings: bookings.map((r) => ({
      id: r.id,
      number: r.number,
      boat: r.boat,
      customerId: r.customerId,
      customerName: r.customerName,
      phone: r.phone,
      email: r.email,
      start: iso(r.startDate),
      end: iso(r.endDate),
      days: r.days,
      dayPrice: Number(r.dayPrice),
      total: Number(r.total),
      deposit: Number(r.deposit),
      depositReceived: r.depositReceived,
      status: r.status as RentalStatus,
      source: r.source as "WEBSITE" | "STAFF",
      customerNote: r.customerNote,
      staffNote: r.staffNote,
      outAt: r.outAt,
      outNote: r.outNote,
      returnedAt: r.returnedAt,
      returnNote: r.returnNote,
      startMinute: r.startMinute,
      endMinute: r.endMinute,
      priceLines: (r.priceLines ?? null) as { label: string; amount: number }[] | null,
      extrasTotal: Number(r.extrasTotal),
      outFuel: r.outFuel,
      outHours: r.outHours === null ? null : Number(r.outHours),
      outChecks: (r.outChecks ?? null) as { item: string; ok: boolean }[] | null,
      signed: !!r.outSignature,
      outSignedBy: r.outSignedBy,
      backFuel: r.backFuel,
      backHours: r.backHours === null ? null : Number(r.backHours),
      backChecks: (r.backChecks ?? null) as { item: string; ok: boolean }[] | null,
      invoiceId: r.invoiceId,
      extras: r.extras.map((e) => ({ id: e.id, name: e.name, price: Number(e.price), per: e.per, quantity: e.quantity, amount: Number(e.amount) })),
      charges: r.charges.map((c) => ({ id: c.id, kind: c.kind, label: c.label, amount: Number(c.amount) })),
      payments: r.payments.map((p) => ({ id: p.id, kind: p.kind, method: p.method, amount: Number(p.amount), date: iso(p.date), note: p.note })),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  };
}

/** The boats the website shows, without dates (the charter block of any page): what they are and their prices. */
export async function publicBoats(slug: CompanySlug) {
  const { boats } = await loadRentals(await companyIdFor(slug));
  return boats
    .filter((b) => b.active && b.published && !looksLikeTest(b.name))
    .map((b) => ({ id: b.id, name: b.name, kind: b.kind, length: b.length, guests: b.guests, dayPrice: b.dayPrice, hourPrice: b.hourPrice, imageId: b.imageId, description: b.description }));
}

export async function listRentals(slug: CompanySlug) {
  return loadRentals(await companyIdFor(slug));
}
export type RentalData = Awaited<ReturnType<typeof loadRentals>>;
export type RentalBoatRow = RentalData["boats"][number];
export type RentalBookingRow = RentalData["bookings"][number];
export type RentalExtraRow = RentalData["extras"][number];
export type RentalSettingsData = RentalData["settings"];

/** The customer's signature at pick-up (kept out of the cached list: it is a picture). */
export async function rentalSignature(slug: CompanySlug, bookingId: string) {
  const companyId = await companyIdFor(slug);
  const b = await prisma.rentalBooking.findFirst({ where: { id: bookingId, companyId }, select: { outSignature: true } });
  return b?.outSignature ?? null;
}

/** What the website shows: bookable boats with the days already taken (no names, no prices paid). */
export async function publicFleet(slug: CompanySlug, from: string) {
  const { boats, bookings, blocks, extras, settings, reviews } = await loadRentals(await companyIdFor(slug));
  const shown = reviews.filter((v) => !v.hidden);
  const fleet = boats
    .filter((b) => b.active && b.published && !looksLikeTest(b.name))
    .map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind,
      length: b.length,
      guests: b.guests,
      dayPrice: b.dayPrice,
      hourPrice: b.hourPrice,
      minHours: b.minHours,
      packages: b.packages,
      weekendPrice: b.weekendPrice,
      deposit: b.deposit,
      description: b.description,
      imageId: b.imageId,
      // D-103: the main picture first, then the others, each once
      photos: [...new Set([b.imageId, ...b.photoIds].filter((x): x is string => !!x))],
      rating: (({ average, count }) => ({ average, count }))(summarize(shown.filter((v) => v.boatId === b.id))),
      taken: [
        ...bookings.filter((r) => r.boat.id === b.id && HOLDING.includes(r.status) && r.end >= from).map((r) => ({ start: r.start, end: r.end, startMinute: r.startMinute, endMinute: r.endMinute })),
        ...blocks.filter((k) => (!k.boat || k.boat.id === b.id) && k.end >= from).map((k) => ({ start: k.start, end: k.end, startMinute: null, endMinute: null })),
      ],
    }));
  return {
    fleet,
    extras: extras.filter((e) => e.active && e.published).map(({ id, name, price, per }) => ({ id, name, price, per })),
    rules: { seasons: settings.seasons, discounts: settings.discounts, openFrom: settings.openFrom, openTo: settings.openTo, week: settings.weekHours, dates: settings.dateHours, instantBook: settings.instantBook },
  };
}
export type PublicRentals = Awaited<ReturnType<typeof publicFleet>>;

/** D-103: one boat's own page: the fleet data (for booking), its shown reviews, and what to know before booking. */
export async function publicBoatPage(slug: CompanySlug, boatId: string, from: string) {
  const [data, all] = await Promise.all([publicFleet(slug, from), loadRentals(await companyIdFor(slug))]);
  const boat = data.fleet.find((b) => b.id === boatId);
  if (!boat) return null;
  const reviews = all.reviews
    .filter((v) => v.boatId === boatId && !v.hidden)
    .map(({ id, name, rating, accuracy, condition, team, text, tripDate, reply }) => ({ id, name, rating, accuracy, condition, team, text, tripDate, reply }));
  const s = all.settings;
  return {
    data,
    boat,
    reviews,
    summary: summarize(reviews),
    info: { meetingPoint: s.meetingPoint, mapQuery: s.mapQuery, cancelRules: s.cancelRules, whatToBring: s.whatToBring },
    forecast: await seaForecast(s.seaLat, s.seaLng), // D-105: null without a spot or when the forecast can't be had
  };
}
export type PublicBoatPage = NonNullable<Awaited<ReturnType<typeof publicBoatPage>>>;

/** D-103: which company a rental boat belongs to (the app's boat page is opened by the boat alone). */
export async function rentalBoatCompany(boatId: string): Promise<CompanySlug | null> {
  const b = await prisma.rentalBoat.findUnique({ where: { id: boatId }, select: { company: { select: { slug: true } } } });
  return (b?.company.slug as CompanySlug | undefined) ?? null;
}
export type PublicBoat = PublicRentals["fleet"][number];

/** The rentals of one customer, for the customer portal. */
export async function customerRentals(customerId: string) {
  const rows = await prisma.rentalBooking.findMany({
    where: { customerId, status: { notIn: ["DECLINED"] } },
    include: { boat: { select: { name: true } }, company: { select: { slug: true } }, extras: true, charges: true, payments: true, review: { select: { id: true } } },
    orderBy: { startDate: "desc" },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    company: r.company.slug as CompanySlug,
    boat: r.boat.name,
    start: iso(r.startDate),
    end: iso(r.endDate),
    days: r.days,
    startMinute: r.startMinute,
    endMinute: r.endMinute,
    status: r.status as RentalStatus,
    total: Number(r.total),
    extrasTotal: Number(r.extrasTotal),
    deposit: Number(r.deposit),
    extras: r.extras.map((e) => ({ name: e.name, amount: Number(e.amount) })),
    charges: r.charges.map((c) => ({ amount: Number(c.amount), label: c.label })),
    payments: r.payments.map((p) => ({ kind: p.kind, method: p.method, amount: Number(p.amount) })),
    reviewed: !!r.review,
  }));
}

/** D-091: one trip of a customer, with what the app shows around it (meeting point, rules, check-in). */
export async function customerTrip(customerId: string, bookingId: string) {
  const r = await prisma.rentalBooking.findFirst({
    where: { id: bookingId, customerId },
    include: {
      boat: { select: { name: true, kind: true, length: true, guests: true } },
      company: { select: { slug: true, rentalSettings: { select: { meetingPoint: true, mapQuery: true, cancelRules: true, whatToBring: true, signAhead: true, askIdPhoto: true, seaLat: true, seaLng: true } } } },
      extras: true,
      charges: true,
      payments: true,
      _count: { select: { idPhotos: true } },
      review: { select: { rating: true, accuracy: true, condition: true, team: true, text: true, reply: true, hidden: true, createdAt: true } },
    },
  });
  if (!r) return null;
  const rules = r.company.rentalSettings;
  return {
    id: r.id,
    number: r.number,
    company: r.company.slug as CompanySlug,
    boat: r.boat,
    start: iso(r.startDate),
    end: iso(r.endDate),
    days: r.days,
    startMinute: r.startMinute,
    endMinute: r.endMinute,
    status: r.status as RentalStatus,
    total: Number(r.total),
    extrasTotal: Number(r.extrasTotal),
    deposit: Number(r.deposit),
    priceLines: Array.isArray(r.priceLines) ? (r.priceLines as { label: string; amount: number }[]) : [],
    extras: r.extras.map((e) => ({ name: e.name, amount: Number(e.amount) })),
    charges: r.charges.map((c) => ({ amount: Number(c.amount), label: c.label })),
    payments: r.payments.map((p) => ({ kind: p.kind, method: p.method, amount: Number(p.amount) })),
    invoiceId: r.invoiceId,
    checkinAt: r.checkinAt,
    guests: r.guests,
    dayContact: r.dayContact,
    signed: Boolean(r.preSignature || r.outSignature),
    idPhotos: r._count.idPhotos,
    boatId: r.boatId,
    review: r.review, // D-103
    rules: {
      meetingPoint: rules?.meetingPoint ?? null,
      mapQuery: rules?.mapQuery ?? null,
      cancelRules: rules?.cancelRules ?? null,
      whatToBring: rules?.whatToBring ?? null,
      signAhead: rules?.signAhead ?? false,
      askIdPhoto: rules?.askIdPhoto ?? false,
      seaLat: rules?.seaLat ?? null,
      seaLng: rules?.seaLng ?? null,
    },
  };
}
export type CustomerTrip = NonNullable<Awaited<ReturnType<typeof customerTrip>>>;
