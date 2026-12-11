import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { requireModule } from "@/lib/auth";
import { listRentals, rentalSignature } from "@/lib/data/rentals";
import { getCompanyProfile } from "@/lib/data/sales";
import { RentalAgreementPdf } from "@/lib/pdf/rental-pdf";

/** The rental agreement as a PDF: to print and sign, or the signed copy after pick-up. */
export async function GET(request: Request, ctx: RouteContext<"/c/[company]/rentals/[bookingId]/agreement">) {
  const { company, bookingId } = await ctx.params;
  const { slug } = await requireModule(company, "workshop");
  const [{ bookings, settings }, profile, signature] = await Promise.all([listRentals(slug), getCompanyProfile(slug), rentalSignature(slug, bookingId)]);
  const r = bookings.find((b) => b.id === bookingId);
  if (!r) return new Response("Booking not found", { status: 404 });
  const element = createElement(RentalAgreementPdf, { slug, r, company: profile, settings, signature }) as Parameters<typeof renderToBuffer>[0];
  const pdf = await renderToBuffer(element);
  const download = new URL(request.url).searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${r.number}-agreement.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
