"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { payHref } from "@/lib/url";
import { Ban, ChevronDown, Copy, Download, FileMinus, HandCoins } from "lucide-react";
import { cancelInvoice } from "@/lib/actions/invoices";
import { useFeedback } from "@/components/feedback";
import type { InvoiceStatus } from "@/lib/offers";
import { Kbd, primaryButton, secondaryButton } from "@/components/ui";
import { Dropdown } from "../../shell/dropdown";

const item = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-surface-2 disabled:opacity-50";

/** Receive a payment and open the PDF (Ctrl+P); download, credit note, duplicate and cancel sit in a "More" menu. */
export function InvoiceActions({
  companySlug,
  invoiceId,
  status,
  balance,
  canReceive,
  creditable,
  hasSettlements,
}: {
  companySlug: string;
  invoiceId: string;
  status: InvoiceStatus;
  balance: number;
  canReceive: boolean;
  creditable: number;
  hasSettlements: boolean;
}) {
  const pdfUrl = `/c/${companySlug}/invoices/${invoiceId}/pdf`;
  const receivable = status !== "CANCELLED" && balance > 0 && canReceive;
  const [pending, startTransition] = useTransition();
  const { confirm, toast } = useFeedback();

  useEffect(() => {
    // Effects stop while this page is hidden in the background, so this only fires on screen.
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.open(pdfUrl, "_blank", "noopener");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pdfUrl]);

  const cancel = async () => {
    if (hasSettlements) {
      toast.error("This invoice has payments or credit notes. Delete the payments, or issue a credit note for the rest, instead of cancelling.");
      return;
    }
    const ok = await confirm({
      title: "Cancel this invoice?",
      message: "The invoice is voided and its accounting entry is reversed. The payment can then be invoiced again from the offer.",
      confirmLabel: "Cancel invoice",
      cancelLabel: "Keep it",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      try {
        const res = await cancelInvoice(companySlug, invoiceId);
        if (res.error) toast.error(res.error);
        else toast.success("Invoice cancelled.");
      } catch {
        toast.error("The invoice couldn't be cancelled. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex flex-wrap gap-2">
      {receivable && (
        <Link href={payHref(`/c/${companySlug}/invoices/${invoiceId}`, "CUSTOMER", { invoice: invoiceId })} scroll={false} className={primaryButton}>
          <HandCoins className="size-4" aria-hidden /> Receive payment (RV)
        </Link>
      )}
      <Dropdown
        label="More actions"
        width="w-64"
        buttonClass={secondaryButton}
        button={
          <>
            More <ChevronDown className="size-4" aria-hidden />
          </>
        }
      >
        {(close) => (
          <div className="p-1" role="menu">
            <a role="menuitem" href={`${pdfUrl}?download=1`} onClick={close} className={item}>
              <Download className="size-4 text-muted" aria-hidden /> Download PDF
            </a>
            {status !== "CANCELLED" && creditable > 0 && (
              <Link role="menuitem" href={`/c/${companySlug}/invoices/${invoiceId}?create=credit`} scroll={false} onClick={close} className={item}>
                <FileMinus className="size-4 text-muted" aria-hidden /> Issue a credit note
              </Link>
            )}
            <Link role="menuitem" href={`/c/${companySlug}/invoices?new=custom&copy=${invoiceId}`} scroll={false} onClick={close} className={item}>
              <Copy className="size-4 shrink-0 text-muted" aria-hidden />
              <span>
                Duplicate
                <span className="block text-xs text-muted">Same customer and lines, checked before saving</span>
              </span>
            </Link>
            {status !== "CANCELLED" && (
              <button
                role="menuitem"
                type="button"
                disabled={pending}
                onClick={() => {
                  close();
                  void cancel();
                }}
                className={`${item} text-danger`}
              >
                <Ban className="size-4" aria-hidden /> Cancel invoice
              </button>
            )}
          </div>
        )}
      </Dropdown>
      <a href={pdfUrl} target="_blank" rel="noopener" className={`${receivable ? secondaryButton : primaryButton} gap-2`}>
        Open PDF <Kbd className={receivable ? "" : "border-[#ffffff4d] bg-[#ffffff1a] text-[#fff]"}>Ctrl P</Kbd>
      </a>
    </div>
  );
}
