import { prisma } from "@/lib/prisma";
import { calendar, type CalEvent } from "@/lib/ical";
import { HOLDING, hm } from "@/lib/rentals";

// A boat's bookings as a calendar feed (D-105), for staff phones: Google Calendar, Apple Calendar and Outlook subscribe
// to it by its private address (made in Marine OS, Rentals, Fleet). The secret in the address is the only key, so a new
// address can be made at any time and the old one stops. Requests are tentative, confirmed and out trips are firm,
// closed days show as closed. Customer names and phones are in it: staff only.

const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return new Response("Not found", { status: 404 });
  const boat = await prisma.rentalBoat.findUnique({ where: { calendarToken: token }, select: { id: true, name: true, companyId: true, company: { select: { slug: true, name: true } } } });
  if (!boat) return new Response("Not found", { status: 404 });
  const since = new Date(Date.now() - 60 * 86_400_000); // two months back, so last trips stay on the phone
  const [bookings, blocks] = await Promise.all([
    prisma.rentalBooking.findMany({
      where: { boatId: boat.id, endDate: { gte: since }, status: { in: [...HOLDING, "RETURNED"] } },
      select: { id: true, number: true, customerName: true, phone: true, startDate: true, endDate: true, startMinute: true, endMinute: true, status: true, guests: true, total: true, customerNote: true, extras: { select: { name: true } } },
      orderBy: { startDate: "asc" },
    }),
    prisma.rentalBlock.findMany({ where: { OR: [{ boatId: boat.id }, { boatId: null, companyId: boat.companyId }], endDate: { gte: since } }, select: { id: true, startDate: true, endDate: true, reason: true } }),
  ]);
  const origin = new URL(request.url).origin;
  const events: CalEvent[] = [
    ...bookings.map((b) => ({
      uid: `${b.id}@marine-os`,
      start: iso(b.startDate),
      end: iso(b.endDate),
      startMinute: b.startMinute,
      endMinute: b.endMinute,
      status: b.status === "REQUESTED" ? ("TENTATIVE" as const) : ("CONFIRMED" as const),
      summary: `${b.status === "REQUESTED" ? "Request: " : ""}${b.customerName} · ${b.number}`,
      description: [
        b.startMinute != null && b.endMinute != null ? `${hm(b.startMinute)} to ${hm(b.endMinute)}` : null,
        b.phone ? `Phone: ${b.phone}` : null,
        b.guests ? `Guests: ${b.guests}` : null,
        b.extras.length ? `Extras: ${b.extras.map((e) => e.name).join(", ")}` : null,
        `Total: $${Number(b.total).toFixed(2)}`,
        b.customerNote ? `Note: ${b.customerNote}` : null,
        `${origin}/c/${boat.company.slug}/rentals/${b.id}`,
      ]
        .filter(Boolean)
        .join("\n"),
    })),
    ...blocks.map((k) => ({ uid: `${k.id}@marine-os`, start: iso(k.startDate), end: iso(k.endDate), summary: `Closed: ${k.reason}` })),
  ];
  return new Response(calendar(`${boat.name} · ${boat.company.name}`, events), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="${boat.name.replace(/[^\w -]/g, "")}.ics"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
