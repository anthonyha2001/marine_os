import { requireModule } from "@/lib/auth";
import { getCatalogue, stockOnHand } from "@/lib/data/inventory";
import { labelOptions, labelsResponse } from "@/lib/labels";
import { withVat } from "@/lib/money";
import { hasPos, shelfPrice } from "@/lib/pos";

// Shelf labels from the stock pages, for any company: name, selling price incl. VAT (the shop price
// where the company has a till and a shop price is set) and the barcode.
// ?ids=a,b  ?format=roll | a4  ?copies=1..50 | stock  ?print=1

export async function GET(request: Request, ctx: RouteContext<"/c/[company]/inventory/labels">) {
  const { company } = await ctx.params;
  const { slug } = await requireModule(company, "inventory");
  const url = new URL(request.url);
  const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 500);
  const opts = labelOptions(url);
  const [catalogue, stock] = await Promise.all([getCatalogue(), stockOnHand(slug)]);
  const items = ids.flatMap((id) => {
    const p = catalogue.find((x) => x.id === id && x.type === "PRODUCT");
    if (!p) return [];
    const price = hasPos(slug) && p.posPriceHT !== null ? shelfPrice(p.posPriceHT) : withVat(p.priceHT);
    return [{ name: p.name, code: p.code, barcode: p.barcodes[0], price, copies: opts.copies(stock[p.id] ?? 0) }];
  });
  return labelsResponse(items, opts);
}
