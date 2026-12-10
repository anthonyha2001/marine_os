// The audit log read as activity (D-071): names for record types and actions, a link to the record
// where it has a page, and day grouping for the timeline. Shared by the Audit log and record History.

export const ENTITY_LABEL: Record<string, string> = {
  Invoice: "Invoice", Offer: "Offer", CreditNote: "Credit note", CustomerReceipt: "Customer receipt", Voucher: "Voucher", SupplierPayment: "Supplier payment",
  Purchase: "Purchase", PurchaseOrder: "Purchase order", Product: "Product / service", Customer: "Customer", Supplier: "Supplier", Vessel: "Vessel", User: "User",
  Company: "Company details", LedgerAccount: "Account", PayrollRun: "Payroll", Employee: "Employee", Cheque: "Cheque", BankReconciliation: "Bank reconciliation",
  LandedCost: "Landed cost", ProductSerial: "Serial number", PosSale: "Counter sale", PosRefund: "Counter refund", PosShift: "Till shift", ExchangeRate: "Exchange rate",
  StockCount: "Stock count", StockTransfer: "Transfer", JobCard: "Job card", Warranty: "Warranty", Appointment: "Appointment", WebsiteMessage: "Website message",
};

export const ACTION_LABEL: Record<string, string> = { CREATE: "Created", UPDATE: "Changed", DELETE: "Deleted", SEND: "Sent", CHECK: "To check", CHECKED: "Checked" };
export const ACTION_TONE: Record<string, "green" | "blue" | "red" | "amber" | "gray"> = { CREATE: "green", UPDATE: "blue", DELETE: "red", SEND: "amber", CHECK: "amber", CHECKED: "gray" };

// Record types with their own page, and where it is (relative to /c/<company>/).
const PATHS: Record<string, string> = {
  Invoice: "invoices", Offer: "offers", CreditNote: "finance/credit-notes", Voucher: "finance/vouchers", Purchase: "purchases", PurchaseOrder: "purchase-orders",
  Product: "inventory", Customer: "customers", Supplier: "suppliers", Vessel: "vessels", PayrollRun: "payroll", Employee: "staff", PosSale: "pos/sales",
  JobCard: "workshop", Warranty: "warranties",
};

/** Link to the record, or null when it has no page of its own or was deleted. */
export function recordHref(slug: string, entity: string, entityId: string | null, action?: string) {
  if (!entityId || action === "DELETE" || !PATHS[entity]) return null;
  return `/c/${slug}/${PATHS[entity]}/${encodeURIComponent(entityId)}`;
}

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit", day: "2-digit" });

/** Entries (newest first) grouped by business day, keeping the order. */
export function byDay<T extends { createdAt: Date }>(rows: T[]) {
  const days: { day: string; rows: T[] }[] = [];
  for (const r of rows) {
    const day = dayKey.format(r.createdAt);
    const last = days[days.length - 1];
    if (last?.day === day) last.rows.push(r);
    else days.push({ day, rows: [r] });
  }
  return days;
}
