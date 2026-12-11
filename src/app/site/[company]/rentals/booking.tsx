"use client";

import { useActionState, useState } from "react";
import { freeOn } from "@/lib/rental-search";
import { DatePick, type DayState } from "./date-pick";
import { requestRental, type RentalRequestState } from "@/lib/actions/rentals";
import type { PublicRentals } from "@/lib/data/rentals";
import { MAX_RENTAL_DAYS, byTheHour, clash, closedDayProblem, hoursOn, freeStarts, hm, hourChoices, hoursPrice, minutesOf, quote, rentalDays, rentalUsd, timeOf } from "@/lib/rentals";

// The booking of one rental (D-083 to D-086), shared by the boats list and a boat's own page (D-103): the state
// (boat, days or hours, extras) and the form. Prices come from the company's rules; with direct booking on, a free
// boat is booked at once, otherwise the company confirms by phone. Nothing is paid online.

const field = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-[var(--site-accent)] focus:ring-4 focus:ring-[var(--site-accent-soft)]";
const label = "block text-sm font-medium text-slate-700";
const usd = rentalUsd;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const show = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const longDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

/** Who is signed in to the customer app (D-090): the form is filled in and the booking goes on their account. */
export type RentalMe = { token: string; name: string; phone: string | null; email: string | null };

/** Everything the booking needs, worked out from what was chosen. */
export function useBooking(data: PublicRentals, firstBoat?: string, init?: { day?: string; mode?: "DAY" | "HOURS" }) {
  const { fleet: boats, extras, rules } = data;
  const [boatId, setBoatId] = useState(boats.some((b) => b.id === firstBoat) ? firstBoat! : (boats[0]?.id ?? ""));
  const [start, setStart] = useState(init?.day ?? "");
  const [end, setEnd] = useState(init?.day ?? "");
  const [mode, setMode] = useState<"DAY" | "HOURS">(init?.mode ?? "DAY");
  const [hours, setHours] = useState(0);
  const [startTime, setStartTime] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const searchRules = { openFrom: rules.openFrom, openTo: rules.openTo, week: rules.week, dates: rules.dates };
  const boat = boats.find((b) => b.id === boatId);
  const usual = { from: rules.openFrom, to: rules.openTo };
  const open = (start && hoursOn(start, rules)) || { from: 0, to: 0 };
  const hourly = mode === "HOURS" && !!boat && byTheHour(boat);
  const choices = boat ? hourChoices(boat, Math.floor((usual.to - usual.from) / 60)) : [];
  const len = choices.includes(hours) ? hours : (choices[0] ?? 0);
  const lastDay = hourly ? start : end;
  const closedNote = start && lastDay ? closedDayProblem(start, lastDay, rules, longDay) : null;
  const days = start && lastDay ? rentalDays(start, lastDay) : 0;
  const held = (b: (typeof boats)[number]) => b.taken.map((t) => ({ ...t, status: "CONFIRMED" }));
  const starts = hourly && start ? freeStarts(start, len * 60, boat.taken, open) : [];
  const t0 = minutesOf(startTime);
  const chosen = hourly && t0 !== null && starts.includes(t0) ? t0 : null;
  const time = chosen !== null ? { start: chosen, end: chosen + len * 60 } : null;
  const taken = boat && days && !hourly ? clash({ start, end }, held(boat)) : undefined;
  const ready = closedNote ? false : hourly ? time !== null && hoursPrice(boat, len) !== null : days > 0 && days <= MAX_RENTAL_DAYS && !taken;
  const q =
    boat && ready
      ? quote({ start, end: lastDay, time, boat, seasons: rules.seasons, discounts: rules.discounts, extras: extras.map((e) => ({ ...e, quantity: picked[e.id] ? 1 : 0 })) })
      : null;
  /** In a calendar: closed days, and days this boat cannot be had (by the hour, a day with some free hours is fine). */
  const boatDay = (d: string): DayState => {
    if (!boat) return undefined;
    const f = freeOn(boat, d, searchRules);
    return f === "closed" ? "closed" : f === "taken" || (f === "some-hours" && mode !== "HOURS") ? "taken" : undefined;
  };
  return {
    boats, extras, rules, searchRules, boat, boatId, setBoatId, start, setStart, end, setEnd, mode, setMode, hours: len, setHours,
    startTime, setStartTime, picked, setPicked, open, hourly, choices, lastDay, closedNote, days, held, starts, chosen, time, taken, ready, q, boatDay,
  };
}
export type Booking = ReturnType<typeof useBooking>;

/**
 * The booking form. `fixed`: on a boat's own page the boat is not chosen again. `steps`: in the booking card the
 * contact fields come second, after the days and the price, so the card stays short.
 */
export function BookingForm({ slug, bk, tomorrow, me, fixed, steps, onSent }: { slug: string; bk: Booking; tomorrow: string; me?: RentalMe; fixed?: boolean; steps?: boolean; onSent?: () => void }) {
  const [state, action, pending] = useActionState<RentalRequestState, FormData>(async (prev, fd) => {
    const res = await requestRental(slug, prev, fd);
    if (res.sent) onSent?.();
    return res;
  }, {});
  // Controlled so a refused request keeps what the visitor typed.
  const [who, setWho] = useState({ name: me?.name ?? "", phone: me?.phone ?? "", email: me?.email ?? "", note: "" });
  const bind = (k: keyof typeof who) => ({ value: who[k], onChange: (e: { target: { value: string } }) => setWho((w) => ({ ...w, [k]: e.target.value })) });
  const [step, setStep] = useState<1 | 2>(1);
  const { boat, boats, extras, start, end, hourly, choices, starts, chosen, time, taken, closedNote, days, lastDay, q, picked } = bk;
  const book = bk.rules.instantBook;
  const cta = book ? "Book now" : "Send my request";
  const second = !steps || step === 2;
  const canGoOn = !!q && !taken && !closedNote;

  if (state.sent)
    return (
      <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-900">
        <SailIn />
        <p className="mt-3 text-lg font-semibold">
          {state.booked ? "Booked" : "Request sent"}
          {state.number ? `: ${state.number}` : ""}
        </p>
        <p className="mt-1 text-green-800">
          {state.booked
            ? `Thank you. The boat is yours${state.total ? ` (${usd(state.total)}, paid at pick-up)` : ""}. Keep this number; we may call you before the day.`
            : `Thank you. We'll call you shortly to confirm the boat and the days${state.total ? ` (${usd(state.total)})` : ""}.`}
        </p>
        {me && (
          <a href={`/p/${me.token}/rentals`} className="mt-3 inline-block font-medium text-green-900 underline underline-offset-4">
            See it in my trips
          </a>
        )}
      </div>
    );

  return (
    <form action={action} className="relative space-y-4">
      {me && <input type="hidden" name="portal" value={me.token} />}
      <div className="absolute -left-[9999px]" aria-hidden>
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {/* Step one: the boat, the days or hours, the extras (kept in the form, only hidden, on step two) */}
      <div className="space-y-4" hidden={steps && step === 2}>
        {fixed ? (
          <input type="hidden" name="boatId" value={bk.boatId} />
        ) : (
          <label className={label}>
            Boat *
            <select name="boatId" value={bk.boatId} onChange={(e) => bk.setBoatId(e.target.value)} className={field}>
              {boats.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {usd(b.dayPrice)} a day{b.hourPrice != null ? ` · ${usd(b.hourPrice)} an hour` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {boat && byTheHour(boat) && (
          <fieldset>
            <legend className={label}>Rent</legend>
            <div className="rn-choice mt-1.5">
              {(["DAY", "HOURS"] as const).map((k) => (
                <label key={k}>
                  <input type="radio" name="mode" value={k} checked={bk.mode === k} onChange={() => bk.setMode(k)} className="accent-[var(--site-accent)]" />
                  {k === "DAY" ? "By the day" : "By the hour"}
                  {k === "HOURS" && start && bk.open.to > 0 && (
                    <small>
                      {hm(bk.open.from)} to {hm(bk.open.to)}
                    </small>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <DatePick
            label={hourly ? "Day *" : "First day *"}
            name="start"
            min={tomorrow}
            value={start}
            dayState={bk.boatDay}
            onChange={(d) => {
              bk.setStart(d);
              if (!end || d > end) bk.setEnd(d);
            }}
          />
          {hourly ? (
            <input type="hidden" name="end" value={start} />
          ) : (
            <DatePick label="Last day *" name="end" min={start || tomorrow} value={end} onChange={bk.setEnd} dayState={bk.boatDay} />
          )}
        </div>
        {hourly && boat && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              How long *
              <select name="hours" value={bk.hours} onChange={(e) => bk.setHours(Number(e.target.value))} className={field}>
                {choices.map((h) => (
                  <option key={h} value={h}>
                    {h} hour{h === 1 ? "" : "s"} · {usd(hoursPrice(boat, h) ?? 0)}
                    {boat.packages.some((p) => p.hours === h) ? " (package)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Start *
              <select name="startTime" required value={chosen !== null ? hm(chosen) : ""} onChange={(e) => bk.setStartTime(e.target.value)} className={field} disabled={!start}>
                <option value="">{!start ? "Choose the day first" : starts.length ? "Choose a time" : "No free time that day"}</option>
                {starts.map((t) => (
                  <option key={t} value={hm(t)}>
                    {hm(t)} - {hm(t + bk.hours * 60)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {extras.length > 0 && (
          <fieldset>
            <legend className={label}>Extras</legend>
            <div className="rn-choice mt-1.5">
              {extras.map((e) => (
                <label key={e.id}>
                  <input type="checkbox" name={`extra:${e.id}`} value="1" checked={!!picked[e.id]} onChange={(ev) => bk.setPicked((p) => ({ ...p, [e.id]: ev.target.checked }))} className="accent-[var(--site-accent)]" />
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
      </div>
      {steps && step === 2 && (
        <p className="rn-picked">
          <span>
            <strong>{boat?.name}</strong>
            {time ? `${longDay(start)}, ${hm(time.start)} - ${hm(time.end)}` : days === 1 ? longDay(start) : `${show(start)} to ${show(lastDay)}, ${days} days`}
          </span>
          <button type="button" onClick={() => setStep(1)}>
            Change
          </button>
        </p>
      )}
      {second && (
        <div className="space-y-4">
          <div className={`grid gap-4 ${steps ? "" : "sm:grid-cols-2"}`}>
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
        </div>
      )}
      {q && boat && (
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
              <span key={q.total} className="rn-quote__amt">{usd(q.total)}</span>
            </li>
          </ul>
          {boat.deposit > 0 && <small>Plus a deposit of {usd(boat.deposit)} at pick-up, given back after the return.</small>}
        </div>
      )}
      {taken && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {boat?.name} is not free {taken.start === taken.end ? `on ${show(taken.start)}` : `from ${show(taken.start)} to ${show(taken.end)}`}
          {timeOf(taken) ? ` (${hm(timeOf(taken)![0])} - ${hm(timeOf(taken)![1])} is booked)` : ""}. Please choose other days
          {boat && byTheHour(boat) ? ", rent by the hour" : ""}
          {fixed ? "" : " or another boat"}.
        </p>
      )}
      {closedNote && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{closedNote}</p>}
      {days > MAX_RENTAL_DAYS && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">For more than {MAX_RENTAL_DAYS} days, please call us.</p>}
      {start && lastDay && !days && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">The last day cannot be before the first day.</p>}
      {state.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      {second ? (
        <button key="send" type="submit" disabled={pending || !!taken || !boat || !!closedNote || (hourly && !time)} className="cx-btn cx-btn--accent disabled:opacity-50">
          <span className="cx-roll">
            <span>{pending ? "Sending…" : cta}</span>
            <span aria-hidden="true">{pending ? "Sending…" : cta}</span>
          </span>
        </button>
      ) : (
        <button key="next" type="button" disabled={!canGoOn} onClick={() => setStep(2)} className="cx-btn cx-btn--accent disabled:opacity-50">
          <span className="cx-roll">
            <span>{canGoOn ? "Continue" : hourly ? "Choose a day and a time" : "Choose your days"}</span>
            <span aria-hidden="true">{canGoOn ? "Continue" : hourly ? "Choose a day and a time" : "Choose your days"}</span>
          </span>
        </button>
      )}
      {steps && step === 1 && <p className="text-center text-xs text-slate-500">{book ? "You won't pay anything now: you pay at pick-up." : "Nothing is paid online. We call you to confirm."}</p>}
    </form>
  );
}

/** Booking saved: a boat sails in along the water line and a tick appears (the "booking confirmed" moment). */
export function SailIn() {
  return (
    <svg className="mo-sail" viewBox="-100 -40 200 80" width="160" height="64" aria-hidden="true">
      <path d="M-100 22q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" stroke="currentColor" strokeOpacity=".45" strokeWidth="2" fill="none" />
      <g className="mo-sail__boat">
        <path d="M-40 6H32L22 22H-32Z" fill="#0a1929" />
        <path d="M-16 6V-22L12 6Z" fill="#c9a24a" />
      </g>
      <g transform="translate(62 -18)">
        <g className="mo-sail__tick">
          <circle r="13" fill="#16a34a" />
          <path d="M-6 0l4 4 8-8" stroke="#fff" strokeWidth="3" fill="none" />
        </g>
      </g>
    </svg>
  );
}
