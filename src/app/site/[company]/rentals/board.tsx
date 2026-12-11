"use client";

import { useActionState, useRef, useState } from "react";
import { CheckCircle2, Sailboat } from "lucide-react";
import { requestRental, type RentalRequestState } from "@/lib/actions/rentals";
import type { PublicBoat } from "@/lib/data/rentals";
import { MAX_RENTAL_DAYS, clash, rentalDays, rentalTotal } from "@/lib/rentals";

// The website's rental fleet and "Request to book" (D-083). Prices are full prices for the days chosen;
// nothing is paid online: the company confirms by phone and the boat is held from then.

const field = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-[var(--site-accent)] focus:ring-4 focus:ring-[var(--site-accent-soft)]";
const label = "block text-sm font-medium text-slate-700";
const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const show = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));

export function RentalBoard({ slug, boats, tomorrow }: { slug: string; boats: PublicBoat[]; tomorrow: string }) {
  const [state, action, pending] = useActionState<RentalRequestState, FormData>(requestRental.bind(null, slug), {});
  const [boatId, setBoatId] = useState(boats[0]?.id ?? "");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  // Controlled so a refused request keeps what the visitor typed.
  const [who, setWho] = useState({ name: "", phone: "", email: "", note: "" });
  const bind = (k: keyof typeof who) => ({ value: who[k], onChange: (e: { target: { value: string } }) => setWho((w) => ({ ...w, [k]: e.target.value })) });
  const formRef = useRef<HTMLDivElement>(null);
  const boat = boats.find((b) => b.id === boatId);
  const days = start && end ? rentalDays(start, end) : 0;
  const taken = boat && days ? clash({ start, end }, boat.taken.map((t) => ({ ...t, status: "CONFIRMED" }))) : undefined;
  const pick = (id: string) => {
    setBoatId(id);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="rn-fleet" data-stagger="">
        {boats.map((b) => (
          <article key={b.id} className="rn-boat">
            <div className="rn-boat__media">
              {b.imageId ? (
                // eslint-disable-next-line @next/next/no-img-element -- the company's own website picture
                <img src={`/site-media/${b.imageId}`} alt={b.name} loading="lazy" />
              ) : (
                <span className="rn-boat__none">
                  <Sailboat aria-hidden />
                </span>
              )}
            </div>
            <div className="rn-boat__body">
              <p className="rn-boat__meta">{[b.kind, b.length, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ")}</p>
              <h3 className="rn-boat__name">{b.name}</h3>
              {b.description && <p className="rn-boat__text">{b.description}</p>}
              <p className="rn-boat__price">
                <strong>{usd(b.dayPrice)}</strong> a day
                {b.deposit > 0 && <span> · deposit {usd(b.deposit)}, given back on return</span>}
              </p>
              <p className="rn-boat__taken">
                {b.taken.length ? (
                  <>
                    Booked:{" "}
                    {b.taken
                      .slice(0, 6)
                      .map((t) => (t.start === t.end ? show(t.start) : `${show(t.start)}–${show(t.end)}`))
                      .join(", ")}
                    {b.taken.length > 6 && "…"}
                  </>
                ) : (
                  "Free on every day ahead"
                )}
              </p>
              <button type="button" className="cx-btn cx-btn--accent" onClick={() => pick(b.id)} data-magnetic="0.3">
                <span className="cx-roll">
                  <span>Request this boat</span>
                  <span aria-hidden="true">Request this boat</span>
                </span>
              </button>
            </div>
          </article>
        ))}
      </div>

      <div ref={formRef} id="request" className="rn-request" data-reveal="">
        <div>
          <h2 className="rn-request__title">Request to book</h2>
          <p className="rn-request__lead">Choose the boat and your days. We call you to confirm; the boat is yours from then. Nothing is paid online.</p>
        </div>
        {state.sent ? (
          <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-900">
            <CheckCircle2 className="size-8 text-green-600" aria-hidden />
            <p className="mt-3 text-lg font-semibold">Request sent{state.number ? `: ${state.number}` : ""}</p>
            <p className="mt-1 text-green-800">Thank you. We&apos;ll call you shortly to confirm the boat and the days.</p>
          </div>
        ) : (
          <form action={action} className="relative space-y-4">
            <div className="absolute -left-[9999px]" aria-hidden>
              <label>
                Website <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className={label}>
              Boat *
              <select name="boatId" value={boatId} onChange={(e) => setBoatId(e.target.value)} className={field}>
                {boats.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {usd(b.dayPrice)} a day
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>
                First day *
                <input name="start" type="date" required min={tomorrow} value={start} onChange={(e) => setStart(e.target.value)} className={field} />
              </label>
              <label className={label}>
                Last day *
                <input name="end" type="date" required min={start || tomorrow} value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
              </label>
              <label className={label}>
                Your name *
                <input name="name" {...bind("name")} required maxLength={120} autoComplete="name" className={field} />
              </label>
              <label className={label}>
                Phone *
                <input name="phone" {...bind("phone")} type="tel" required maxLength={60} autoComplete="tel" className={field} />
              </label>
            </div>
            <label className={label}>
              Email
              <input name="email" {...bind("email")} type="email" maxLength={200} autoComplete="email" className={field} />
            </label>
            <label className={label}>
              Anything we should know?
              <textarea name="note" {...bind("note")} rows={3} maxLength={1500} placeholder="Number of guests, skipper needed, where you want to go…" className={field} />
            </label>
            {boat && days > 0 && !taken && days <= MAX_RENTAL_DAYS && (
              <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-800">
                {days} day{days === 1 ? "" : "s"} × {usd(boat.dayPrice)} = <strong>{usd(rentalTotal(days, boat.dayPrice))}</strong>
                {boat.deposit > 0 && ` · deposit ${usd(boat.deposit)}`}
              </p>
            )}
            {taken && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {boat?.name} is already booked {taken.start === taken.end ? `on ${show(taken.start)}` : `from ${show(taken.start)} to ${show(taken.end)}`}. Please choose other days or another boat.
              </p>
            )}
            {days > MAX_RENTAL_DAYS && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">For more than {MAX_RENTAL_DAYS} days, please call us.</p>}
            {start && end && !days && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">The last day cannot be before the first day.</p>}
            {state.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
            <button type="submit" disabled={pending || !!taken || !boat} className="cx-btn cx-btn--accent disabled:opacity-50">
              <span className="cx-roll">
                <span>{pending ? "Sending…" : "Send my request"}</span>
                <span aria-hidden="true">{pending ? "Sending…" : "Send my request"}</span>
              </span>
            </button>
          </form>
        )}
      </div>
    </>
  );
}
