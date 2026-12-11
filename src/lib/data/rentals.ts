import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { DATA_TAG } from "@/lib/cache-tag";
import { companyIdFor } from "@/lib/data/inventory";
import { websiteTag } from "@/lib/data/website";
import type { CompanySlug } from "@/lib/permissions";
import { HOLDING, type RentalStatus } from "@/lib/rentals";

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
  const [boats, bookings] = await Promise.all([
    prisma.rentalBoat.findMany({ where: { companyId }, orderBy: [{ active: "desc" }, { position: "asc" }, { createdAt: "asc" }] }),
    prisma.rentalBooking.findMany({ where: { companyId }, include: { boat: { select: { id: true, name: true } } }, orderBy: [{ startDate: "asc" }, { createdAt: "asc" }] }),
  ]);
  return {
    boats: boats.map((b) => ({
      id: b.id,
      name: b.name,
      kind: b.kind,
      length: b.length,
      guests: b.guests,
      dayPrice: Number(b.dayPrice),
      deposit: Number(b.deposit),
      description: b.description,
      imageId: b.imageId,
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
      createdAt: r.createdAt,
    })),
  };
}

export async function listRentals(slug: CompanySlug) {
  return loadRentals(await companyIdFor(slug));
}
export type RentalData = Awaited<ReturnType<typeof loadRentals>>;
export type RentalBoatRow = RentalData["boats"][number];
export type RentalBookingRow = RentalData["bookings"][number];

/** What the website shows: bookable boats with the days already taken (no names, no prices paid). */
export async function publicFleet(slug: CompanySlug, from: string) {
  const { boats, bookings } = await loadRentals(await companyIdFor(slug));
  return boats
    .filter((b) => b.active && b.published)
    .map((b) => ({
      ...b,
      taken: bookings.filter((r) => r.boat.id === b.id && HOLDING.includes(r.status) && r.end >= from).map((r) => ({ start: r.start, end: r.end })),
    }));
}
export type PublicBoat = Awaited<ReturnType<typeof publicFleet>>[number];
