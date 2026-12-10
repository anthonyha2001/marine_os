import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { posPricing } from "@/lib/data/pos";
import { getCatalogue } from "@/lib/data/inventory";
import { labelOptions, labelsResponse } from "@/lib/labels";
import { withVat } from "@/lib/money";
import { hasPos, shelfPrice } from "@/lib/pos";

// Shelf labels for the till's prices: name, shop price incl. VAT and a barcode the till scans.
// ?ids=a,b  ?format=roll (50 × 30 mm thermal labels) | a4 (3 × 8 on an A4 sheet)
// ?copies=1..50 | stock (one label per item in stock)  ?print=1 opens the print dialog.

export async function GET(request: Request, ctx: RouteContext<"/c/[company]/pos/prices/labels">) {
  const { company } = await ctx.params;
  const { slug } = await requireModule(company, "posAdmin");
  if (!hasPos(slug)) notFound();
  const url = new URL(request.url);
  const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const opts = labelOptions(url);
  const [rows, catalogue] = await Promise.all([posPricing(slug), getCatalogue()]);
  const barcodes = new Map(catalogue.map((p) => [p.id, p.barcodes]));
  const items = ids.flatMap((id) => {
    const r = rows.find((x) => x.id === id);
    if (!r) return [];
    const price = r.posPriceHT !== null ? shelfPrice(r.posPriceHT) : withVat(r.priceHT);
    return [{ name: r.name, code: r.code, barcode: barcodes.get(r.id)?.[0], price, copies: opts.copies(r.stock) }];
  });
  return labelsResponse(items, opts);
}
