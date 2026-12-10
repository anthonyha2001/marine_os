"use client";

import { useOptimistic, useTransition } from "react";
import { useFeedback } from "@/components/feedback";
import { setOfferStatus } from "@/lib/actions/offers";
import { LOST_REASONS, OFFER_STATUSES, type OfferStatus } from "@/lib/offers";

const STATUS_STYLE: Record<OfferStatus, string> = {
  DRAFT: "bg-gray-100 text-muted",
  SENT: "bg-blue-50 text-brand",
  ACCEPTED: "bg-green-50 text-success",
  REJECTED: "bg-red-50 text-danger",
};

/** Change an offer's status straight from the list; saves on change. */
export function StatusSelect({ companySlug, offerId, status }: { companySlug: string; offerId: string; status: OfferStatus }) {
  const [shown, setShown] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const { askReason, toast } = useFeedback();

  return (
    <select
      value={shown}
      disabled={pending}
      onChange={async (e) => {
        const next = e.target.value as OfferStatus;
        // A lost offer gets a reason, so the lost offers can be counted by reason.
        const reason =
          next === "REJECTED"
            ? await askReason({
                title: "Why was this offer lost?",
                message: "The reasons are counted on the Offers page, under Rejected.",
                reasonLabel: "Reason",
                confirmLabel: "Mark as rejected",
                choices: Object.entries(LOST_REASONS).map(([value, label]) => ({ value, label })),
              })
            : undefined;
        if (reason === null) return;
        startTransition(async () => {
          setShown(next);
          try {
            await setOfferStatus(companySlug, offerId, next, reason);
          } catch {
            toast.error("The status couldn't be saved. Check your connection and try again.");
          }
        });
      }}
      aria-label="Offer status"
      className={`h-6 cursor-pointer rounded-[5px] border-0 py-0 pl-2 pr-7 text-[12px] font-medium outline-none focus:ring-2 focus:ring-brand/30 ${STATUS_STYLE[shown]}`}
    >
      {Object.entries(OFFER_STATUSES).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
