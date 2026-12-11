"use client";

import { useActionState, useRef, useState } from "react";
import { CheckCircle2, Sailboat } from "lucide-react";
import { requestRental, type RentalRequestState } from "@/lib/actions/rentals";
import type { PublicRentals } from "@/lib/data/rentals";
import { MAX_RENTAL_DAYS, SLOTS, clash, quote, rentalDays, type Slot, rentalUsd } from "@/lib/rentals";

// The website's rental fleet and "Request to book" (D-083, D-085). The price is worked out with the company's rules
// (weekend price, seasons, longer-rental discount, half day, extras); nothing is paid online: the company confirms
// by phone and the boat is held from then.

const field = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-[var(--site-accent)] focus:ring-4 focus:ring-[var(--site-accent-soft)]";
const label = "block text-sm font-medium text-slate-700";
const usd = rentalUsd;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const wk = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const show = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const plus = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const STRIP = 14;

export function RentalBoard({ slug, data, tomorrow }: { slug: string; data: PublicRentals; tomorrow: string }) {
  const { fleet: boats, extras, rules } = data;
  const [state, action, pending] = useActionState<RentalRequestState, FormData>(requestRental.bind(null, slug), {});
  const [boatId, setBoatId] = useState(boats[0]?.id ?? "");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [slot, setSlot] = useState<Slot>("DAY");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  // Controlled so a refused request keeps what the visitor typed.
  const [who, setWho] = useState({ name: "", phone: "", email: "", note: "" });
  const bind = (k: keyof typeof who) => ({ value: who[k], onChange: (e: { target: { value: string } }) => setWho((w) => ({ ...w, [k]: e.target.value })) });
  const formRef = useRef<HTMLDivElement>(null);
  const boat = boats.find((b) => b.id === boatId);
  const days = start && end ? rentalDays(start, end) : 0;
  const halfOk = days === 1 && boat?.halfDayPrice != null;
  const useSlot: Slot = halfOk ? slot : "DAY";
  const held = (b: (typeof boats)[number]) => b.taken.map((t) => ({ ...t, status: "CONFIRMED" }));
  const taken = boat && days ? clash({ start, end, slot: useSlot }, held(boat)) : undefined;
  const q =
    boat && days > 0 && days <= MAX_RENTAL_DAYS
      ? quote({ start, end, slot: useSlot, boat, seasons: rules.seasons, discounts: rules.discounts, extras: extras.map((e) => ({ ...e, quantity: picked[e.id] ? 1 : 0 })) })
      : null;
  const pick = (id: string) => {
    setBoatId(id);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const strip = Array.from({ length: STRIP }, (_, i) => plus(tomorrow, i));

  return (
    <>
      <div className="rn-fleet" data-stagger="">
        {boats.map((b) => {
          const free = strip.filter((d) => !clash({ start: d, end: d }, held(b))).length;
          return (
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
                  {b.weekendPrice != null && <span> · {usd(b.weekendPrice)} on Saturday and Sunday</span>}
                  {b.halfDayPrice != null && <span> · {usd(b.halfDayPrice)} for a morning or an afternoon</span>}
                  {b.deposit > 0 && <span> · deposit {usd(b.deposit)}, given back on return</span>}
                </p>
                <div className="rn-days" role="img" aria-label={`Next two weeks: ${free} of ${STRIP} days free`}>
                  {strip.map((d) => {
                    const am = !!clash({ start: d, end: d, slot: "AM" }, held(b));
                    const pm = !!clash({ start: d, end: d, slot: "PM" }, held(b));
                    return (
                      <span key={d} className="rn-day" title={`${show(d)}: ${am && pm ? "booked" : am ? "afternoon free" : pm ? "morning free" : "free"}`}>
                        <i>
                          <b className={am ? "is-taken" : ""} />
                          <b className={pm ? "is-taken" : ""} />
                        </i>
                        {wk.format(new Date(`${d}T00:00:00Z`))}
                      </span>
                    );
                  })}
                </div>
                <p className="rn-legend">
                  <span>
                    <i /> Free
                  </span>
                  <span>
                    <i className="is-taken" /> Booked
                  </span>
                  <span>Next two weeks, from {show(tomorrow)}</span>
                </p>
                <button type="button" className="cx-btn cx-btn--accent" onClick={() => pick(b.id)} data-magnetic="0.3">
                  <span className="cx-roll">
                    <span>Request this boat</span>
                    <span aria-hidden="true">Request this boat</span>
                  </span>
                </button>
              </div>
            </article>
          );
        })}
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
            <p className="mt-1 text-green-800">Thank you. We&apos;ll call you shortly to confirm the boat and the days{state.total ? ` (${usd(state.total)})` : ""}.</p>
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
                <input
                  name="start"
                  type="date"
                  required
                  min={tomorrow}
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    if (!end || e.target.value > end) setEnd(e.target.value);
                  }}
                  className={field}
                />
              </label>
              <label className={label}>
                Last day *
                <input name="end" type="date" required min={start || tomorrow} value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
              </label>
            </div>
            {halfOk && (
              <fieldset>
                <legend className={label}>Time</legend>
                <div className="rn-choice mt-1.5">
                  {(Object.keys(SLOTS) as Slot[]).map((k) => (
                    <label key={k}>
                      <input type="radio" name="slot" value={k} checked={slot === k} onChange={() => setSlot(k)} className="accent-[var(--site-accent)]" />
                      {SLOTS[k]}
                      {k !== "DAY" && <small>{k === "AM" ? rules.morning : rules.afternoon}</small>}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {extras.length > 0 && (
              <fieldset>
                <legend className={label}>Extras</legend>
                <div className="rn-choice mt-1.5">
                  {extras.map((e) => (
                    <label key={e.id}>
                      <input type="checkbox" name={`extra:${e.id}`} value="1" checked={!!picked[e.id]} onChange={(ev) => setPicked((p) => ({ ...p, [e.id]: ev.target.checked }))} className="accent-[var(--site-accent)]" />
                      {e.name}
                      <small>
                        {usd(e.price)}
                        {e.per === "DAY" ? " a day" : ""}
                      </small>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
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
              <textarea name="note" {...bind("note")} rows={3} maxLength={1500} placeholder="Number of guests, where you want to go…" className={field} />
            </label>
            {q && boat && !taken && (
              <div className="rn-quote" aria-live="polite">
                <ul>
                  {q.lines.map((l) => (
                    <li key={l.label}>
                      <span>{l.label}</span>
                      <span>{usd(l.amount)}</span>
                    </li>
                  ))}
                  {q.extras.map((e) => (
                    <li key={e.name}>
                      <span>{e.name}</span>
                      <span>{usd(e.amount)}</span>
                    </li>
                  ))}
                  <li className="rn-quote__total">
                    <span>Total</span>
                    <span>{usd(q.total)}</span>
                  </li>
                </ul>
                {boat.deposit > 0 && <small>Plus a deposit of {usd(boat.deposit)} at pick-up, given back after the return.</small>}
              </div>
            )}
            {taken && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {boat?.name} is already booked{" "}
                {taken.start === taken.end ? `on ${show(taken.start)}${taken.slot !== "DAY" ? ` (${SLOTS[taken.slot].toLowerCase()})` : ""}` : `from ${show(taken.start)} to ${show(taken.end)}`}. Please choose other days
                {halfOk ? ", the other half of the day" : ""} or another boat.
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
