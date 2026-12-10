import { Badge } from "@/components/ui";
import type { InvoiceStatus } from "@/lib/offers";

/** Status badge; unpaid invoices past their due date show as overdue, partly settled ones as such. */
export function InvoiceStatusBadge({ status, dueDate, partial = false }: { status: InvoiceStatus; dueDate: Date; partial?: boolean }) {
  const overdue = status === "ISSUED" && dueDate.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10);
  if (status === "CANCELLED") return <Badge tone="gray">Cancelled</Badge>;
  if (status === "PAID") return <Badge tone="green">Paid</Badge>;
  if (overdue) return <Badge tone="red">Overdue</Badge>;
  return partial ? <Badge tone="blue">Partly paid</Badge> : <Badge tone="amber">Unpaid</Badge>;
}
