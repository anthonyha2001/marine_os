// Record types the shell understands: a page path tells which record it shows, so the command bar,
// the peek panel and "recent" can name it. A new record page joins by adding one pattern here.

export type ObjectType =
  | "Invoice" | "Offer" | "Customer" | "Vessel" | "JobCard" | "Product" | "Service"
  | "Purchase" | "PurchaseOrder" | "CreditNote" | "Letter" | "PosSale" | "PayrollRun";

export type ObjectRef = { type: ObjectType; id: string };

const PATTERNS: [RegExp, ObjectType][] = [
  [/^invoices\/([^/?#]+)/, "Invoice"],
  [/^offers\/(?!new\b)([^/?#]+)/, "Offer"],
  [/^customers\/(?!messages\b)([^/?#]+)/, "Customer"],
  [/^vessels\/([^/?#]+)/, "Vessel"],
  [/^workshop\/(?!new\b)([^/?#]+)/, "JobCard"],
  [/^inventory\/(?!counts\b|serials\b|transfers\b|labels\b)([^/?#]+)/, "Product"],
  [/^services\/([^/?#]+)/, "Service"],
  [/^purchases\/(?!new\b)([^/?#]+)/, "Purchase"],
  [/^purchase-orders\/(?!new\b|reorder\b)([^/?#]+)/, "PurchaseOrder"],
  [/^finance\/credit-notes\/(?!new\b)([^/?#]+)/, "CreditNote"],
  [/^letters\/(?!new\b)([^/?#]+)/, "Letter"],
  [/^pos\/sales\/([^/?#]+)/, "PosSale"],
  [/^payroll\/(?!summary\b)([^/?#]+)/, "PayrollRun"],
];

/** "/c/xpert-marine/invoices/abc" (or "invoices/abc") → { type: "Invoice", id: "abc" }. */
export function objectFromPath(path: string): ObjectRef | null {
  const rel = path.replace(/^\/c\/[^/]+\//, "").replace(/^\/+/, "");
  for (const [re, type] of PATTERNS) {
    const m = re.exec(rel);
    if (m) return { type, id: decodeURIComponent(m[1]) };
  }
  return null;
}

export const OBJECT_LABEL: Record<ObjectType, string> = {
  Invoice: "Invoice", Offer: "Offer", Customer: "Customer", Vessel: "Vessel", JobCard: "Job card",
  Product: "Product", Service: "Service", Purchase: "Purchase", PurchaseOrder: "Purchase order",
  CreditNote: "Credit note", Letter: "Letter", PosSale: "Counter sale", PayrollRun: "Payroll run",
};

/** Record types the peek panel can summarise (others open as their page). */
export const PEEKABLE = new Set<ObjectType>(["Invoice", "Offer", "Customer", "Vessel", "JobCard", "Product", "Service", "Purchase", "PurchaseOrder"]);
