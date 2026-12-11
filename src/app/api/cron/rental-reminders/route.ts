import { prisma } from "@/lib/prisma";
import { businessToday } from "@/lib/dates";
import { appUrl, notifyCustomer, pushReady } from "@/lib/push";
import { COMPANIES, isCompanySlug } from "@/lib/permissions";
import { hm } from "@/lib/rentals";
import { REVIEW_DAYS } from "@/lib/rental-reviews";

// The day-before reminder of the customer app (D-091). Vercel Cron calls this once a day in the evening
// (vercel.json); it needs CRON_SECRET. Each confirmed trip that starts tomorrow is reminded once.
// D-105: the same run asks for a review, once, from the day after a returned trip while reviews are open.

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  if (!pushReady()) return Response.json({ sent: 0, note: "notifications not set up" });
  const tomorrow = new Date(Date.parse(`${businessToday()}T00:00:00Z`) + 86_400_000);
  const trips = await prisma.rentalBooking.findMany({
    where: { status: "CONFIRMED", startDate: tomorrow, reminderSentAt: null, customerId: { not: null } },
    select: { id: true, number: true, customerId: true, startMinute: true, boat: { select: { name: true } }, company: { select: { slug: true } } },
    take: 500,
  });
  let sent = 0;
  for (const t of trips) {
    const company = isCompanySlug(t.company.slug) ? COMPANIES[t.company.slug].name : "";
    const at = t.startMinute != null ? ` at ${hm(t.startMinute)}` : "";
    sent += await notifyCustomer(t.customerId!, "trips", { title: "Your trip is tomorrow", body: `${t.boat.name}${at}, ${company}. Open the app for check-in and your boarding pass.`, url: await appUrl(t.customerId!, `/rentals/${t.id}`) });
    await prisma.rentalBooking.update({ where: { id: t.id }, data: { reminderSentAt: new Date() } });
  }
  const today = new Date(`${businessToday()}T00:00:00Z`);
  const opened = new Date(today.getTime() - REVIEW_DAYS * 86_400_000);
  const back = await prisma.rentalBooking.findMany({
    where: { status: "RETURNED", endDate: { lt: today, gte: opened }, reviewAskedAt: null, review: null, customerId: { not: null } },
    select: { id: true, customerId: true, boat: { select: { name: true } } },
    take: 500,
  });
  let asked = 0;
  for (const t of back) {
    asked += await notifyCustomer(t.customerId!, "trips", { title: "How was your trip?", body: `Rate ${t.boat.name} in a minute: it helps the next renters.`, url: await appUrl(t.customerId!, `/rentals/${t.id}#review`) });
    await prisma.rentalBooking.update({ where: { id: t.id }, data: { reviewAskedAt: new Date() } });
  }
  return Response.json({ trips: trips.length, sent, returned: back.length, asked });
}
