"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { businessToday } from "@/lib/dates";
import { portalCustomer } from "@/lib/data/portal";
import { rentalsTag } from "@/lib/data/rentals";
import { checkinWindow } from "@/lib/rentals";
import { reviewOpen, shownName, starsOf } from "@/lib/rental-reviews";
import type { PushTopic } from "@/lib/push";

// Trips in the customer app (D-091): check-in before the day, a change or cancel request (a message to the
// rentals desk: nothing changes by itself), and the devices that get notifications.

export type TripState = { error?: string; done?: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const ID_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function myTrip(portalToken: string, bookingId: string) {
  const customer = await portalCustomer(portalToken);
  if (!customer) return null;
  const booking = await prisma.rentalBooking.findFirst({
    where: { id: bookingId, customerId: customer.id },
    include: { company: { select: { slug: true, rentalSettings: { select: { signAhead: true, askIdPhoto: true } } } }, _count: { select: { idPhotos: true } } },
  });
  return booking ? { customer, booking } : null;
}

const checkinSchema = z.object({
  guests: z.coerce.number().int().min(1, "How many people come on board?").max(60, "For more than 60 people, please call us."),
  dayContact: z.string().trim().min(6, "Who do we call on the day, and their number?").max(200),
  signature: z.string().max(400_000).optional(),
  signedBy: z.string().trim().max(120).optional(),
});

/** Check-in, open from three days before the trip until its first day. */
export async function checkInTrip(portalToken: string, bookingId: string, _prev: TripState, formData: FormData): Promise<TripState> {
  const mine = await myTrip(portalToken, bookingId);
  if (!mine) return { error: "This trip is not on your account." };
  const { booking } = mine;
  if (booking.status !== "CONFIRMED") return { error: "Check-in opens once the booking is confirmed." };
  const window = checkinWindow(iso(booking.startDate), businessToday());
  if (window !== "open") return { error: window === "early" ? "Check-in opens three days before the trip." : "Check-in is closed: see you at the dock." };
  const parsed = checkinSchema.safeParse(Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const rules = booking.company.rentalSettings;
  const signing = rules?.signAhead && !booking.preSignature && !booking.outSignature && d.signature;
  if (signing) {
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.signature!)) return { error: "The signature could not be read. Please sign again." };
    if (!d.signedBy) return { error: "Write the name of the person signing." };
  }
  const photos = rules?.askIdPhoto ? formData.getAll("idPhoto").filter((f): f is File => f instanceof File && f.size > 0) : [];
  if (rules?.askIdPhoto && !photos.length && !booking._count.idPhotos) return { error: "Add a photo of your ID." };
  if (photos.length > 2) return { error: "Two photos at most (front and back)." };
  for (const f of photos) {
    if (!ID_TYPES.includes(f.type)) return { error: "The photo must be JPG, PNG or WebP." };
    if (f.size > 2 * 1024 * 1024) return { error: "A photo is too large (2 MB at most)." };
  }
  const files = await Promise.all(photos.map(async (f) => ({ contentType: f.type, data: Buffer.from(await f.arrayBuffer()) })));
  await prisma.$transaction(async (tx) => {
    await tx.rentalBooking.update({
      where: { id: booking.id },
      data: {
        checkinAt: new Date(),
        guests: d.guests,
        dayContact: d.dayContact,
        ...(signing ? { preSignature: d.signature, preSignedBy: d.signedBy, preSignedAt: new Date() } : {}),
      },
    });
    if (files.length) {
      await tx.rentalIdPhoto.deleteMany({ where: { bookingId: booking.id } }); // a new check-in replaces the old photos
      await tx.rentalIdPhoto.createMany({ data: files.map((f) => ({ bookingId: booking.id, ...f })) });
    }
  });
  updateTag(rentalsTag(booking.companyId));
  refresh();
  return { done: true };
}

const changeSchema = z.object({ kind: z.enum(["change", "cancel"]), message: z.string().trim().min(3, "Tell us what you would like").max(2000) });

/** "Change or cancel": goes to the rentals desk as a message. The booking itself stays as it is until they answer. */
export async function askTripChange(portalToken: string, bookingId: string, _prev: TripState, formData: FormData): Promise<TripState> {
  const mine = await myTrip(portalToken, bookingId);
  if (!mine) return { error: "This trip is not on your account." };
  const { booking, customer } = mine;
  if (!["REQUESTED", "CONFIRMED"].includes(booking.status)) return { error: "This trip can no longer be changed here. Please message us." };
  const parsed = changeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { kind, message } = parsed.data;
  const t = await prisma.portalThread.create({
    data: {
      companyId: booking.companyId,
      customerId: customer.id,
      subject: `${kind === "cancel" ? "Cancel" : "Change"} request: ${booking.number}`,
      topic: "QUESTION",
      messages: { create: { fromCustomer: true, authorName: customer.name, body: `${kind === "cancel" ? "I would like to cancel" : "I would like to change"} booking ${booking.number}.\n\n${message}` } },
    },
    select: { id: true },
  });
  redirect(`/p/${portalToken}/messages/${t.id}?sent=1`);
}

// ── Notifications ──

const subSchema = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }) });
const TOPICS: PushTopic[] = ["trips", "boat", "messages"];

/** This device gets notifications (the browser asked the customer first). */
export async function savePushSubscription(portalToken: string, raw: unknown, topics: string[]): Promise<{ error?: string }> {
  const customer = await portalCustomer(portalToken);
  if (!customer) return { error: "This link is no longer valid." };
  const parsed = subSchema.safeParse(raw);
  if (!parsed.success) return { error: "This browser's notification details could not be read." };
  const wanted = TOPICS.filter((t) => topics.includes(t));
  const { endpoint, keys } = parsed.data;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { customerId: customer.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, topics: wanted },
    update: { customerId: customer.id, p256dh: keys.p256dh, auth: keys.auth, topics: wanted },
  });
  return {};
}

export async function removePushSubscription(portalToken: string, endpoint: string): Promise<{ error?: string }> {
  const customer = await portalCustomer(portalToken);
  if (!customer) return { error: "This link is no longer valid." };
  await prisma.pushSubscription.deleteMany({ where: { endpoint, customerId: customer.id } });
  return {};
}

const reviewSchema = z.object({
  text: z.string().trim().max(1500, "Keep it under 1,500 characters.").optional().transform((v) => v || null),
});

/** D-103: the customer's review of a finished trip. Once per booking, from the return until 30 days after. */
export async function reviewTrip(portalToken: string, bookingId: string, _prev: TripState, formData: FormData): Promise<TripState> {
  const mine = await myTrip(portalToken, bookingId);
  if (!mine) return { error: "This trip is not on your account." };
  const { customer, booking } = mine;
  if (!reviewOpen({ status: booking.status, end: iso(booking.endDate) }, businessToday()))
    return { error: booking.status === "RETURNED" ? "Reviews close 30 days after the trip." : "You can review the trip once the boat is back." };
  const rating = starsOf(formData.get("rating"));
  if (!rating) return { error: "Tap the stars to rate the trip." };
  const parsed = reviewSchema.safeParse({ text: formData.get("text") ?? undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.rentalReview.create({
      data: {
        companyId: booking.companyId,
        boatId: booking.boatId,
        bookingId: booking.id,
        customerId: customer.id,
        name: shownName(customer.name),
        rating,
        accuracy: starsOf(formData.get("accuracy")),
        condition: starsOf(formData.get("condition")),
        team: starsOf(formData.get("team")),
        text: parsed.data.text,
        tripDate: booking.startDate,
      },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "You already reviewed this trip. Thank you." };
    throw e;
  }
  updateTag(rentalsTag(booking.companyId));
  refresh();
  return { done: true };
}
