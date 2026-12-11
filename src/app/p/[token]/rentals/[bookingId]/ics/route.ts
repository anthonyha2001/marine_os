import { portalCustomer } from "@/lib/data/portal";
import { customerTrip } from "@/lib/data/rentals";
import { COMPANIES } from "@/lib/permissions";
import { tripIcs } from "@/lib/rentals";

/** A trip as a calendar file (D-091): "Add to calendar" in the customer app. */
export async function GET(request: Request, ctx: RouteContext<"/p/[token]/rentals/[bookingId]/ics">) {
  const { token, bookingId } = await ctx.params;
  const customer = await portalCustomer(token);
  const trip = customer && (await customerTrip(customer.id, bookingId));
  if (!trip || !["CONFIRMED", "OUT"].includes(trip.status)) return new Response("Not found", { status: 404 });
  const origin = new URL(request.url).origin;
  const ics = tripIcs({
    uid: trip.id,
    title: `${trip.boat.name} · ${COMPANIES[trip.company].name} (${trip.number})`,
    start: trip.start,
    end: trip.end,
    startMinute: trip.startMinute,
    endMinute: trip.endMinute,
    location: trip.rules.meetingPoint,
    url: `${origin}/p/${token}/rentals/${trip.id}`,
  });
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${trip.number}.ics"`, "Cache-Control": "private, no-store" } });
}
