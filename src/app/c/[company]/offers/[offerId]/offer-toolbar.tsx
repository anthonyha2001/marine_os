"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ChevronDown, Copy, Download, Eye, FilePlus2, Mail } from "lucide-react";
import { duplicateOffer, reviseOffer } from "@/lib/actions/offers";
import { Kbd, primaryButton, secondaryButton } from "@/components/ui";
import { Dropdown } from "../../shell/dropdown";

const item = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-surface-2";

/**
 * PDF and the less frequent actions for a saved offer, gathered in a "More" menu so the header
 * stays short. Ctrl+P opens the PDF instead of printing the page.
 */
export function OfferToolbar({ companySlug, offerId }: { companySlug: string; offerId: string }) {
  const pdfUrl = `/c/${companySlug}/offers/${offerId}/pdf`;

  useEffect(() => {
    // Effects are removed while this page is hidden in the background, so this only
    // reacts when the offer is the page on screen.
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.open(pdfUrl, "_blank", "noopener");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pdfUrl]);

  return (
    <>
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
            <form action={duplicateOffer.bind(null, companySlug, offerId)}>
              <button role="menuitem" type="submit" className={item}>
                <Copy className="size-4 text-muted" aria-hidden />
                <span>
                  Duplicate
                  <span className="block text-xs text-muted">A new draft with the same lines</span>
                </span>
              </button>
            </form>
            <form action={reviseOffer.bind(null, companySlug, offerId)}>
              <button role="menuitem" type="submit" className={item}>
                <FilePlus2 className="size-4 text-muted" aria-hidden />
                <span>
                  New revision
                  <span className="block text-xs text-muted">Copy as Rev. n to change and send again</span>
                </span>
              </button>
            </form>
            <Link role="menuitem" href={`/c/${companySlug}/offers/${offerId}/preview`} onClick={close} className={item}>
              <Eye className="size-4 text-muted" aria-hidden /> See it as the customer
            </Link>
            <Link role="menuitem" href={`/c/${companySlug}/letters/new?offer=${offerId}`} onClick={close} className={item}>
              <Mail className="size-4 text-muted" aria-hidden /> Write a letter about it
            </Link>
          </div>
        )}
      </Dropdown>
      <a href={pdfUrl} target="_blank" rel="noopener" className={`${primaryButton} gap-2`}>
        Open PDF <Kbd className="border-[#ffffff4d] bg-[#ffffff1a] text-[#fff]">Ctrl P</Kbd>
      </a>
    </>
  );
}
