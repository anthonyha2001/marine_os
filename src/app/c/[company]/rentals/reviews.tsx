"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EyeOff, Eye, MessageSquareReply, Star } from "lucide-react";
import { hideRentalReview, replyRentalReview } from "@/lib/actions/rentals";
import { REVIEW_PARTS, summarize } from "@/lib/rental-reviews";
import type { RentalData } from "@/lib/data/rentals";
import { useFeedback } from "@/components/feedback";
import { Badge, EmptyState, cardClass, inputClass, primaryButton, secondaryButtonSm } from "@/components/ui";

// Reviews of the rentals (D-103): customers write them in the app after a finished trip. Staff can answer one
// publicly (shown under it on the boat's page) or hide it from the website and the app, with a reason.

type Review = RentalData["reviews"][number];
const when = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const sent = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`${size} ${n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
      ))}
    </span>
  );
}

export function RentalReviews({ slug, base, reviews, boats }: { slug: string; base: string; reviews: Review[]; boats: { id: string; name: string }[] }) {
  const [boat, setBoat] = useState("");
  const list = reviews.filter((r) => !boat || r.boatId === boat);
  const shown = summarize(list.filter((r) => !r.hidden));
  const name = (id: string) => boats.find((b) => b.id === id)?.name ?? "A boat";
  if (!reviews.length)
    return (
      <div className={`${cardClass} mt-6`}>
        <EmptyState
          icon={Star}
          title="No reviews yet"
          description="Customers with an app account can review a trip from the day it is returned until 30 days after. Reviews show on the boat's page on the website and in the app."
        />
      </div>
    );
  return (
    <div className="mt-6 space-y-4">
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-4 p-4`}>
        <div className="flex items-center gap-3">
          <span className="text-3xl font-semibold text-navy">{shown.average ?? "—"}</span>
          <div>
            {shown.average !== null && <Stars value={Math.round(shown.average)} />}
            <p className="text-sm text-muted">
              {shown.count} shown{list.length > shown.count ? `, ${list.length - shown.count} hidden` : ""}
            </p>
          </div>
        </div>
        {boats.length > 1 && (
          <select aria-label="Boat" value={boat} onChange={(e) => setBoat(e.target.value)} className={`${inputClass} mt-0 w-auto! min-w-56`}>
            <option value="">Every boat</option>
            {boats.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <ul className="space-y-3">
        {list.map((r) => (
          <ReviewRow key={r.id} slug={slug} base={base} review={r} boat={name(r.boatId)} />
        ))}
      </ul>
    </div>
  );
}

function ReviewRow({ slug, base, review: r, boat }: { slug: string; base: string; review: Review; boat: string }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<"reply" | "hide" | null>(null);
  const [reply, setReply] = useState(r.reply ?? "");
  const [reason, setReason] = useState("");
  const run = (job: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const res = await job();
      if (res.error) return toast.error(res.error);
      toast.success(ok);
      setOpen(null);
      router.refresh();
    });
  const parts = REVIEW_PARTS.filter((p) => r[p.key] != null);
  return (
    <li className={`${cardClass} p-4 ${r.hidden ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <Stars value={r.rating} />
            <span className="font-semibold text-navy">{r.name}</span>
            <span className="text-sm text-muted">
              {boat} · trip in {when.format(new Date(`${r.tripDate}T00:00:00Z`))} ·{" "}
              <Link href={`${base}/${r.bookingId}`} className="text-brand hover:underline">
                {r.number}
              </Link>
            </span>
          </p>
          {parts.length > 0 && (
            <p className="mt-1 text-xs text-muted">
              {parts.map((p) => `${p.label} ${r[p.key]}/5`).join(" · ")}
            </p>
          )}
        </div>
        <span className="flex items-center gap-2 text-xs text-muted">
          {r.hidden && <Badge tone="gray">Hidden: {r.hiddenReason}</Badge>}
          {sent.format(new Date(r.createdAt))}
        </span>
      </div>
      {r.text ? <p className="mt-2 whitespace-pre-line text-sm text-navy">{r.text}</p> : <p className="mt-2 text-sm italic text-muted">Stars only, no words.</p>}
      {r.reply && open !== "reply" && (
        <div className="mt-3 rounded-lg border-l-2 border-brand bg-surface-2 px-3 py-2 text-sm">
          <p className="text-xs font-medium text-muted">Your answer</p>
          <p className="whitespace-pre-line text-navy">{r.reply}</p>
        </div>
      )}
      {open === "reply" && (
        <div className="mt-3 space-y-2">
          <textarea
            aria-label="Your answer"
            rows={3}
            maxLength={1000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Thank them, or answer what went wrong. Shown under the review on the boat's page."
            className={inputClass}
          />
          <div className="flex gap-2">
            <button type="button" disabled={pending} className={primaryButton} onClick={() => run(() => replyRentalReview(slug, r.id, reply), reply.trim() ? "Answer saved" : "Answer removed")}>
              {pending ? "Saving…" : "Save the answer"}
            </button>
            <button type="button" className={secondaryButtonSm} onClick={() => (setOpen(null), setReply(r.reply ?? ""))}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {open === "hide" && (
        <div className="mt-3 space-y-2">
          <label className="block text-sm text-navy">
            Why hide it? Only for abuse, personal data or a review about something else; customers trust reviews that stay.
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Gives a phone number" className={inputClass} />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={pending} className={primaryButton} onClick={() => run(() => hideRentalReview(slug, r.id, true, reason), "Review hidden")}>
              {pending ? "Saving…" : "Hide the review"}
            </button>
            <button type="button" className={secondaryButtonSm} onClick={() => setOpen(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {!open && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={`${secondaryButtonSm} gap-1`} onClick={() => setOpen("reply")}>
            <MessageSquareReply className="size-4" aria-hidden /> {r.reply ? "Change the answer" : "Answer"}
          </button>
          {r.hidden ? (
            <button type="button" disabled={pending} className={`${secondaryButtonSm} gap-1`} onClick={() => run(() => hideRentalReview(slug, r.id, false, ""), "Review shown again")}>
              <Eye className="size-4" aria-hidden /> Show again
            </button>
          ) : (
            <button type="button" className={`${secondaryButtonSm} gap-1`} onClick={() => setOpen("hide")}>
              <EyeOff className="size-4" aria-hidden /> Hide
            </button>
          )}
        </div>
      )}
    </li>
  );
}
