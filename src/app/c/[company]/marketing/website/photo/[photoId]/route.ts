import { requireModule } from "@/lib/auth";
import { companyIdFor } from "@/lib/data/inventory";
import { prisma } from "@/lib/prisma";

/** A photo a visitor sent with a quote request (D-092): staff with the website module only, never cached. */
export async function GET(_request: Request, ctx: RouteContext<"/c/[company]/marketing/website/photo/[photoId]">) {
  const { company, photoId } = await ctx.params;
  const { slug } = await requireModule(company, "marketing");
  const photo = await prisma.websiteMessagePhoto.findFirst({ where: { id: photoId, message: { companyId: await companyIdFor(slug) } } });
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), { headers: { "Content-Type": photo.contentType, "Cache-Control": "private, no-store" } });
}
