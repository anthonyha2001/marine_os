import { prisma } from "@/lib/prisma";
import { businessToday } from "@/lib/dates";
import { appUrl, notifyCustomer, pushReady } from "@/lib/push";
import { COMPANIES, isCompanySlug } from "@/lib/permissions";
import { hm } from "@/lib/rentals";

// The day-before reminder of the customer app (D-091). Vercel Cron calls this once a day in the evening
// (vercel.json); it needs CRON_SECRET. Each confirmed trip that starts tomorrow is reminded once.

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
  return Response.json({ trips: trips.length, sent });
}
