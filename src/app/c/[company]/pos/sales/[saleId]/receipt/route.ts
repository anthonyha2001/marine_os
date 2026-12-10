import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { getPosRules, getSale } from "@/lib/data/pos";
import { getCompanyProfile } from "@/lib/data/sales";
import { formatMoney } from "@/lib/money";
import { REFUND_METHODS, formatLbp, hasPos } from "@/lib/pos";
import { esc, receiptHeader, receiptPage, receiptRow as row, receiptStamp as stamp, saleReceiptBody } from "@/lib/receipt-html";

// 80 mm thermal receipt as a plain HTML page. ?print=1 opens the print dialog on load
// (the till loads it in a hidden frame). ?refund=<id> prints a refund slip instead.

export async function GET(request: Request, ctx: RouteContext<"/c/[company]/pos/sales/[saleId]/receipt">) {
  const { company, saleId } = await ctx.params;
  const { slug } = await requireModule(company, "sales");
  if (!hasPos(slug)) notFound();
  const [sale, profile, rules] = await Promise.all([getSale(slug, saleId), getCompanyProfile(slug), getPosRules(slug)]);
  if (!sale) return new Response("Sale not found", { status: 404 });
  const url = new URL(request.url);
  const refund = url.searchParams.get("refund") ? sale.refunds.find((r) => r.id === url.searchParams.get("refund")) : undefined;

  const header = receiptHeader({ name: profile.legalName || profile.name, address: profile.address, phone: profile.phone, taxNumber: profile.taxNumber, note: null });

  let body: string;
  if (refund) {
    body = `
      <div class="title">REFUND ${esc(refund.number)}</div>
      ${row("Date", esc(stamp.format(refund.createdAt)))}
      ${row("Original sale", esc(sale.number))}
      ${row("Cashier", esc(refund.cashierName))}
      <div class="rule"></div>
      <div>${esc(refund.reason)}</div>
      <div class="rule"></div>
      ${row("Excl. VAT", formatMoney(refund.totalHT))}
      ${row("VAT 11%", formatMoney(refund.vatAmount))}
      ${row("VAT in LBP", formatLbp(Math.round(refund.vatAmount * refund.rate)))}
      ${row("REFUNDED", formatMoney(refund.totalTTC), "big")}
      ${refund.method === "CASH_LBP" ? row("Paid back", formatLbp(refund.amountLbp)) : row("Paid back", REFUND_METHODS[refund.method])}
      <div class="rule"></div>
      <div class="center">Customer signature</div><div class="sign"></div>`;
  } else {
    body = saleReceiptBody({ ...sale, subNumber: sale.offlineNumber ? `Offline receipt ${sale.offlineNumber}` : null }, rules.receiptNote);
  }

  return new Response(receiptPage(refund?.number ?? sale.number, header + body, url.searchParams.has("print")), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
