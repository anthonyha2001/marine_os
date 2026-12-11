import { requireModule } from "@/lib/auth";
import { companyIdFor } from "@/lib/data/inventory";
import { prisma } from "@/lib/prisma";

/** An ID photo a customer sent at check-in (D-091): staff with the rentals desk only, never cached. */
export async function GET(_request: Request, ctx: RouteContext<"/c/[company]/rentals/[bookingId]/id/[photoId]">) {
  const { company, bookingId, photoId } = await ctx.params;
  const { slug } = await requireModule(company, "workshop");
  const photo = await prisma.rentalIdPhoto.findFirst({ where: { id: photoId, bookingId, booking: { companyId: await companyIdFor(slug) } } });
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), { headers: { "Content-Type": photo.contentType, "Cache-Control": "private, no-store" } });
}
