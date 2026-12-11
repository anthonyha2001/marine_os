"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, LockOpen } from "lucide-react";
import { clearRentalDateHours, lockRentalDay, openRentalDay, setRentalDateHours } from "@/lib/actions/rentals";
import { hm, minutesOf } from "@/lib/rentals";
import { inputClass, labelClass, primaryButton, secondaryButton } from "@/components/ui";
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

/** Other opening hours on one date (D-087), or back to the weekday's usual hours. */
export function DateHoursForm({
  companySlug,
  day,
  current,
  usual,
  special,
  closeHref,
}: {
  companySlug: string;
  day: string;
  current: { from: number; to: number } | null;
  usual: { from: number; to: number } | null;
  special: boolean;
  closeHref: string;
}) {
  const router = useRouter();
  const { toast } = useFeedback();
  const [pending, startTransition] = useTransition();
  const [from, setFrom] = useState(hm(current?.from ?? usual?.from ?? 480));
  const [to, setTo] = useState(hm(current?.to ?? usual?.to ?? 1200));
  const [error, setError] = useState("");
  const run = (job: () => Promise<{ error?: string }>, ok: string) =>
    startTransition(async () => {
      const res = await job();
      if (res.error) return setError(res.error);
      toast.success(ok);
      router.replace(closeHref, { scroll: false });
    });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setRentalDateHours(companySlug, day, minutesOf(from) ?? -1, minutesOf(to) ?? -1), `Hours saved for ${day}.`);
      }}
    >
      <p className="text-sm text-muted">
        Usual hours that weekday: {usual ? `${hm(usual.from)} to ${hm(usual.to)}` : "closed"}. Hours set here count for this date only{usual ? "" : " and open it"}.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Boats go out from
          <input type="time" step={1800} required value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Boats back by
          <input type="time" step={1800} required value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </label>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save the hours"}
        </button>
        {special && (
          <button type="button" disabled={pending} onClick={() => run(() => clearRentalDateHours(companySlug, day), `${day} is back to the usual hours.`)} className={secondaryButton}>
            Back to the usual hours
          </button>
        )}
      </div>
    </form>
  );
}
