import { formatMoney, withVat } from "@/lib/money";
import { formatLbp, formatRate } from "@/lib/pos";

// The 80 mm receipt layout, shared by the server receipt and the till's offline receipt.

export type ReceiptShop = { name: string; address: string | null; phone: string | null; taxNumber: string | null; note: string | null };
export type ReceiptSale = {
  number: string;
  /** Shown under the number: the temporary number of a sale made offline. */
  subNumber?: string | null;
  createdAt: Date;
  cashierName: string;
  customerName: string;
  customerTaxNumber: string | null;
  lines: { name: string; quantity: number; unitPriceHT: number; lineTotalHT: number }[];
  subtotalHT: number;
  discountPct: number;
  discountHT: number;
  vatAmount: number;
  totalTTC: number;
  rate: number;
  paidUsd: number;
  paidLbp: number;
  paidCard: number;
  changeUsd: number;
  changeLbp: number;
};

export const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const receiptStamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Beirut" });
export const receiptRow = (left: string, right: string, cls = "") => `<div class="row ${cls}"><span>${left}</span><span>${right}</span></div>`;

export function receiptHeader(shop: ReceiptShop) {
  return `
    <div class="center">
      <div class="name">${esc(shop.name)}</div>
      ${(shop.address ?? "").split("\n").filter(Boolean).map((l) => `<div>${esc(l)}</div>`).join("")}
      ${shop.phone ? `<div>Tel. ${esc(shop.phone)}</div>` : ""}
      ${shop.taxNumber ? `<div>VAT No. ${esc(shop.taxNumber)}</div>` : ""}
    </div>`;
}

export function saleReceiptBody(sale: ReceiptSale, note: string | null) {
  const row = receiptRow;
  const lines = sale.lines
    .map(
      (l) => `<div class="item">${esc(l.name)}</div>
        ${row(`&nbsp;&nbsp;${l.quantity} × ${formatMoney(withVat(l.unitPriceHT))}`, formatMoney(withVat(l.lineTotalHT)))}`,
    )
    .join("");
  return `
      <div class="title">${sale.customerTaxNumber ? "TAX INVOICE" : "RECEIPT"} ${esc(sale.number)}</div>
      ${sale.subNumber ? `<div class="center small">${esc(sale.subNumber)}</div>` : ""}
      ${row("Date", esc(receiptStamp.format(sale.createdAt)))}
      ${row("Cashier", esc(sale.cashierName))}
      ${sale.customerName !== "Walk-in customer" ? row("Customer", esc(sale.customerName)) : ""}
      ${sale.customerTaxNumber ? row("Customer VAT No.", esc(sale.customerTaxNumber)) : ""}
      <div class="rule"></div>
      ${lines}
      <div class="rule"></div>
      ${row("Subtotal excl. VAT", formatMoney(sale.subtotalHT))}
      ${sale.discountHT > 0 ? row(`Discount ${sale.discountPct}%`, `− ${formatMoney(sale.discountHT)}`) : ""}
      ${row("VAT 11%", formatMoney(sale.vatAmount))}
      ${row("VAT in LBP", formatLbp(Math.round(sale.vatAmount * sale.rate)))}
      ${row("TOTAL", formatMoney(sale.totalTTC), "big")}
      ${row("", formatLbp(Math.ceil((sale.totalTTC * sale.rate) / 1000) * 1000))}
      <div class="rule"></div>
      ${sale.paidUsd > 0 ? row("Cash USD", formatMoney(sale.paidUsd)) : ""}
      ${sale.paidLbp > 0 ? row("Cash LBP", formatLbp(sale.paidLbp)) : ""}
      ${sale.paidCard > 0 ? row("Card", formatMoney(sale.paidCard)) : ""}
      ${sale.changeUsd > 0 ? row("Change", formatMoney(sale.changeUsd)) : ""}
      ${sale.changeLbp > 0 ? row("Change", formatLbp(sale.changeLbp)) : ""}
      <div class="small">Rate ${formatRate(sale.rate)}</div>
      <div class="rule"></div>
      <div class="center">Thank you for your visit!</div>
      <div class="center small">${note ? esc(note).replace(/\n/g, "<br>") : "Goods can be returned with this receipt."}</div>`;
}

export function receiptPage(title: string, inner: string, print: boolean) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: 80mm auto; margin: 3mm; }
  * { box-sizing: border-box; }
  body { margin: 0 auto; width: 74mm; font: 12px/1.35 "Courier New", ui-monospace, monospace; color: #000; background: #fff; }
  .center { text-align: center; }
  .name { font-weight: 700; font-size: 15px; margin-bottom: 2px; }
  .title { text-align: center; font-weight: 700; margin: 8px 0 6px; letter-spacing: .5px; }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .row span:last-child { white-space: nowrap; }
  .item { margin-top: 3px; }
  .big { font-weight: 700; font-size: 15px; margin-top: 3px; }
  .rule { border-top: 1px dashed #000; margin: 6px 0; }
  .small { font-size: 10px; }
  .sign { height: 40px; border-bottom: 1px solid #000; margin: 4px 8px 8px; }
  @media screen { body { padding: 12px 0; } }
</style></head>
<body>${inner}
${print ? `<script>window.addEventListener("load",()=>{window.print();if(window.parent!==window)window.parent.focus();});</script>` : ""}
</body></html>`;
}
