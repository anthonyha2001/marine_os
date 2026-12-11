"use client";

import { useTransition } from "react";
import { Lock, LockOpen } from "lucide-react";
import { lockRentalDay, openRentalDay } from "@/lib/actions/rentals";
import { useFeedback } from "@/components/feedback";

/** Close or open one day of the rental calendar, for one boat or every boat. */
export function DayLockButton({ companySlug, boatId, day, closed, label }: { companySlug: string; boatId: string | null; day: string; closed: boolean; label: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useFeedback();
  const when = new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = closed ? await openRentalDay(companySlug, boatId, day) : await lockRentalDay(companySlug, boatId, day, "Closed from the calendar");
          if (res.error) toast.error(res.error);
          else toast.success(closed ? `${when} is open again for ${label}.` : `${when} is closed for ${label}.`);
        })
      }
      aria-label={`${closed ? "Open" : "Close"} ${when} for ${label}`}
      className={`inline-flex min-h-7 w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
        closed ? "border-brand/40 bg-surface text-brand hover:bg-brand-soft" : "border-border text-muted hover:border-slate-400 hover:text-navy"
      }`}
    >
      {closed ? <LockOpen className="size-3" aria-hidden /> : <Lock className="size-3" aria-hidden />}
      {pending ? "…" : closed ? "Open" : "Close"}
    </button>
  );
}
