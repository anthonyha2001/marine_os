"use client";

import { useState, useTransition } from "react";
import { CalendarPlus, Check, Copy, RefreshCw } from "lucide-react";
import { rentalCalendarToken } from "@/lib/actions/rentals";
import { useFeedback } from "@/components/feedback";
import { inputClass, secondaryButtonSm } from "@/components/ui";

// A boat's calendar feed (D-105): the private address to add in Google Calendar, Apple Calendar or Outlook, so the
// boat's bookings show on staff phones and update by themselves. A new address stops the old one.

export function CalendarFeed({ slug, boatId, boatName }: { slug: string; boatId: string; boatName: string }) {
  const { toast } = useFeedback();
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const get = (fresh: boolean) =>
    start(async () => {
      const res = await rentalCalendarToken(slug, boatId, fresh);
      if (res.error || !res.token) return toast.error(res.error ?? "The link couldn't be made.");
      setUrl(`${window.location.origin}/api/rentals/calendar/${res.token}.ics`);
      setSure(false);
      if (fresh) toast.success("New link made. The old one no longer works.");
    });
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy it by hand: select the link and copy.");
    }
  };
  if (!url)
    return (
      <button type="button" onClick={() => get(false)} disabled={pending} className={`${secondaryButtonSm} gap-1`}>
        <CalendarPlus className="size-4" aria-hidden /> {pending ? "Making the link…" : "Calendar link"}
      </button>
    );
  return (
    <div className="mt-1 w-full space-y-2 rounded-lg border border-border bg-surface-2 p-3 text-xs text-muted">
      <p className="font-medium text-navy">{boatName}&apos;s bookings in your phone&apos;s calendar</p>
      <div className="flex gap-2">
        <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Calendar link" className={`${inputClass} mt-0 font-mono text-xs`} />
        <button type="button" onClick={copy} className={`${secondaryButtonSm} shrink-0 gap-1`}>
          {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p>
        Google Calendar on a computer: Other calendars, +, From URL, paste. iPhone: Settings, Calendar, Accounts, Add account, Other, Add subscribed calendar. It updates by itself
        (Google can take a few hours).
      </p>
      <p>Anyone with this link sees the boat&apos;s bookings, with names and phones. Share it only with your team.</p>
      {sure ? (
        <p className="flex flex-wrap items-center gap-2">
          The old link will stop working on every phone that has it.
          <button type="button" onClick={() => get(true)} disabled={pending} className={`${secondaryButtonSm} gap-1 text-danger`}>
            <RefreshCw className="size-4" aria-hidden /> Make a new link
          </button>
          <button type="button" onClick={() => setSure(false)} className={secondaryButtonSm}>
            Keep it
          </button>
        </p>
      ) : (
        <button type="button" onClick={() => setSure(true)} className="font-medium text-brand hover:underline">
          Shared by mistake? Make a new link
        </button>
      )}
    </div>
  );
}
