"use client";

import { REMINDER_LABEL, reminderStage } from "@/lib/dashboard/compute";
import { useState } from "react";
import { BellRing, FileDown, FileSpreadsheet, Printer, Send, X } from "lucide-react";
import { formatMoney, round2 } from "@/lib/money";
import { Modal } from "@/components/modal";
import { useRowSelection } from "@/components/row-selection";
import { SendButton } from "@/components/send-button";
import { secondaryButtonSm } from "@/components/ui";

export type BulkInvoice = { id: string; number: string; customerName: string; invoiceDate: string; dueDate: string; status: string; totalTTC: number; balance: number; daysLate: number };

const csvCell = (v: string | number) => (typeof v === "number" ? String(v) : /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** What to do with the selected invoices: one PDF to print, download, send each, or a spreadsheet. */
export function InvoiceBulkBar({ companySlug, invoices }: { companySlug: string; invoices: BulkInvoice[] }) {
  const selection = useRowSelection();
  const [sending, setSending] = useState<"send" | "remind" | null>(null);
  const chosen = invoices.filter((i) => selection?.selected.includes(i.id));
  if (!selection || chosen.length === 0) return null;

  const pdf = `/c/${companySlug}/invoices/bulk-pdf?ids=${chosen.map((i) => i.id).join(",")}`;
  const total = round2(chosen.reduce((s, i) => s + i.totalTTC, 0));
  const due = round2(chosen.reduce((s, i) => s + i.balance, 0));
  // Reminders only make sense for what is still unpaid; the latest first.
  const unpaid = chosen.filter((i) => i.balance > 0).sort((a, b) => b.daysLate - a.daysLate);
  const listed = sending === "remind" ? unpaid : chosen;

  const spreadsheet = () => {
    const rows = [
      ["Invoice", "Date", "Due", "Customer", "Status", "Amount", "Balance due"],
      ...chosen.map((i) => [i.number, i.invoiceDate, i.dueDate, i.customerName, i.status, i.totalTTC, i.balance]),
    ];
    // The BOM makes Excel read accents and Arabic correctly.
    const blob = new Blob(["﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };

  return (
    <>
      <div role="region" aria-label="Selected invoices" className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div className="mo-in pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl bg-[#141c27] px-3 py-2 text-[13px] text-[#fff] shadow-pop ring-1 ring-[#ffffff26]">
          <span className="mr-2">
            <span className="font-semibold">{chosen.length}</span> selected · {formatMoney(total)}
            {due > 0 && <span className="text-[#ffffffb3]"> · {formatMoney(due)} due</span>}
          </span>
          <a href={pdf} target="_blank" rel="noopener" className={`${secondaryButtonSm} border-[#ffffff33] bg-[#ffffff1a] text-[#fff] hover:bg-[#ffffff33] hover:text-[#fff]`}>
            <Printer className="size-3.5" aria-hidden /> PDF / print
          </a>
          <a href={`${pdf}&download=1`} className={`${secondaryButtonSm} border-[#ffffff33] bg-[#ffffff1a] text-[#fff] hover:bg-[#ffffff33] hover:text-[#fff]`}>
            <FileDown className="size-3.5" aria-hidden /> Download
          </a>
          <button type="button" onClick={() => setSending("send")} className={`${secondaryButtonSm} border-[#ffffff33] bg-[#ffffff1a] text-[#fff] hover:bg-[#ffffff33] hover:text-[#fff]`}>
            <Send className="size-3.5" aria-hidden /> Send
          </button>
          {unpaid.length > 0 && (
            <button type="button" onClick={() => setSending("remind")} className={`${secondaryButtonSm} border-[#ffffff33] bg-[#ffffff1a] text-[#fff] hover:bg-[#ffffff33] hover:text-[#fff]`} title="Payment reminders for the unpaid ones">
              <BellRing className="size-3.5" aria-hidden /> Remind {unpaid.length < chosen.length ? `(${unpaid.length})` : ""}
            </button>
          )}
          <button type="button" onClick={spreadsheet} className={`${secondaryButtonSm} border-[#ffffff33] bg-[#ffffff1a] text-[#fff] hover:bg-[#ffffff33] hover:text-[#fff]`}>
            <FileSpreadsheet className="size-3.5" aria-hidden /> Excel
          </button>
          <button type="button" onClick={selection.clear} title="Clear the selection (Esc)" aria-label="Clear the selection" className="ml-1 rounded-md p-1.5 text-[#ffffffb3] hover:bg-[#ffffff1a] hover:text-[#fff]">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {sending && (
        <Modal
          title={sending === "remind" ? `Payment reminders · ${listed.length}` : `Send ${listed.length} invoice${listed.length === 1 ? "" : "s"}`}
          onClose={() => setSending(null)}
          size="lg"
        >
          <p className="mb-3 text-[13px] text-muted">
            {sending === "remind"
              ? "Each customer gets a reminder with what is still due and a private link to the invoice. The tone steps up with lateness: first reminder, second at 14 days, final notice at 30. Most late first."
              : "Each customer gets their own message with a private link to the invoice."}
          </p>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {listed.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 text-[13px]">
                  <span className="font-medium text-foreground">{i.number}</span>
                  <span className="ml-2 text-foreground">{i.customerName}</span>
                  <span className="sounding ml-2 text-muted">{formatMoney(sending === "remind" ? i.balance : i.totalTTC)}</span>
                  {sending === "remind" && (
                    <span className={`ml-2 text-xs font-medium ${i.daysLate > 0 ? "text-danger" : "text-muted"}`}>
                      {REMINDER_LABEL[reminderStage(i.daysLate)]}
                      {i.daysLate > 0 ? ` · ${i.daysLate} days late` : ""}
                    </span>
                  )}
                </span>
                <SendButton companySlug={companySlug} kind={sending === "remind" ? "reminder" : "invoice"} id={i.id} label={sending === "remind" ? "Remind" : "Send"} small />
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
