"use client";

import { useActionState, useRef, useState } from "react";
import { Sailboat } from "lucide-react";
import { freeOn, searchBoats, type BoatSearch } from "@/lib/rental-search";
import { BoatSearchBar, emptySearch } from "./search";
import { DatePick, type DayState } from "./date-pick";
import { requestRental, type RentalRequestState } from "@/lib/actions/rentals";
import type { PublicRentals } from "@/lib/data/rentals";
import { MAX_RENTAL_DAYS, byTheHour, clash, closedDayProblem, hoursOn, freeStarts, hm, hourChoices, hoursPrice, minutesOf, quote, rentalDays, rentalUsd, timeOf } from "@/lib/rentals";

// The website's rental fleet and booking form (D-083, D-085, D-086). The price is worked out with the company's rules
// (weekend price, seasons, longer-rental discount, hours and packages, extras). With direct booking on, a free boat is
// booked at once; otherwise the company confirms by phone. Nothing is paid online.

const field = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-[var(--site-accent)] focus:ring-4 focus:ring-[var(--site-accent-soft)]";
const label = "block text-sm font-medium text-slate-700";
const usd = rentalUsd;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const wk = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const show = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const plus = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const STRIP = 14;

/** Who is signed in to the customer app (D-090): the form is filled in and the booking goes on their account. */
export type RentalMe = { token: string; name: string; phone: string | null; email: string | null };

export function RentalBoard({ slug, data, tomorrow, boat: firstBoat, me }: { slug: string; data: PublicRentals; tomorrow: string; boat?: string; me?: RentalMe }) {
  const { fleet: boats, extras, rules } = data;
  const [state, action, pending] = useActionState<RentalRequestState, FormData>(requestRental.bind(null, slug), {});
  const [boatId, setBoatId] = useState(boats.some((b) => b.id === firstBoat) ? firstBoat! : (boats[0]?.id ?? ""));
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [mode, setMode] = useState<"DAY" | "HOURS">("DAY");
  const [hours, setHours] = useState(0);
  const [startTime, setStartTime] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  // Controlled so a refused request keeps what the visitor typed.
  const [who, setWho] = useState({ name: me?.name ?? "", phone: me?.phone ?? "", email: me?.email ?? "", note: "" });
  const bind = (k: keyof typeof who) => ({ value: who[k], onChange: (e: { target: { value: string } }) => setWho((w) => ({ ...w, [k]: e.target.value })) });
  const formRef = useRef<HTMLDivElement>(null);
  // D-101: the search above the boats; a chosen day also fills in the booking form
  const [search, setSearch] = useState<BoatSearch>(emptySearch);
  const searchRules = { openFrom: rules.openFrom, openTo: rules.openTo, week: rules.week, dates: rules.dates };
  const shown = searchBoats(boats, search, searchRules);
  // In the booking calendar: closed days, and days this boat cannot be had (by the hour, a day with free hours is fine)
  const boatDay = (d: string): DayState => {
    if (!boat) return undefined;
    const f = freeOn(boat, d, searchRules);
    return f === "closed" ? "closed" : f === "taken" || (f === "some-hours" && mode !== "HOURS") ? "taken" : undefined;
  };
  const boat = boats.find((b) => b.id === boatId);
  const usual = { from: rules.openFrom, to: rules.openTo };
  const open = (start && hoursOn(start, rules)) || { from: 0, to: 0 };
  const longDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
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
  const book = rules.instantBook;
  const cta = book ? "Book now" : "Send my request";
  const pick = (id: string) => {
    setBoatId(id);
    if (search.day) {
      setStart(search.day);
      setEnd(search.day);
    }
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const strip = Array.from({ length: STRIP }, (_, i) => plus(tomorrow, i));

  return (
    <>
      {boats.length > 0 && <BoatSearchBar boats={boats} search={search} setSearch={setSearch} shown={shown.length} tomorrow={tomorrow} isOpen={(d) => !!hoursOn(d, rules)} />}
      {shown.length === 0 && (
        <div className="rn-none">
          <SailIn />
          <p>No boat fits all of that. Try another day, fewer guests or a higher price.</p>
          <button type="button" className="rn-reset" onClick={() => setSearch(emptySearch)}>
            Clear the search
          </button>
        </div>
      )}
      <div className="rn-fleet" data-stagger="">
        {shown.map((b) => {
          const dayFree = search.day ? freeOn(b, search.day, searchRules) : null;
          const free = strip.filter((d) => hoursOn(d, rules) && !clash({ start: d, end: d }, held(b))).length;
          return (
            <article key={b.id} className="rn-boat rn-boat--in">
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
                {dayFree && <p className={`rn-free rn-free--${dayFree}`}>{dayFree === "all-day" ? `Free all day, ${show(search.day!)}` : `Some hours free, ${show(search.day!)}`}</p>}
                {b.description && <p className="rn-boat__text">{b.description}</p>}
                <p className="rn-boat__price">
                  <strong>{usd(b.dayPrice)}</strong> a day
                  {b.weekendPrice != null && <span> · {usd(b.weekendPrice)} on Saturday and Sunday</span>}
                  {b.hourPrice != null && <span> · {usd(b.hourPrice)} an hour{b.minHours && b.minHours > 1 ? `, at least ${b.minHours} hours` : ""}</span>}
                  {b.packages.length > 0 && <span> · {b.packages.map((p) => `${p.hours} hours ${usd(p.price)}`).join(", ")}</span>}
                  {b.deposit > 0 && <span> · deposit {usd(b.deposit)}, given back on return</span>}
                </p>
                <div className="rn-days" role="img" aria-label={`Next two weeks: ${free} of ${STRIP} days free`}>
                  {strip.map((d) => {
                    const here = b.taken.filter((t) => t.start <= d && t.end >= d);
                    const full = here.some((t) => !timeOf(t));
                    const parts = full ? [] : here.map(timeOf).filter((t): t is [number, number] => !!t);
                    const dayOpen = hoursOn(d, rules);
                    const width = dayOpen ? dayOpen.to - dayOpen.from : 1;
                    const status = !dayOpen ? "closed" : full ? "booked" : parts.length ? `free except ${parts.map(([a, z]) => `${hm(a)}-${hm(z)}`).join(", ")}` : "free";
                    return (
                      <span key={d} className="rn-day" title={`${show(d)}: ${status}`}>
                        <i className={full ? "is-taken" : !dayOpen ? "is-closed" : ""}>
                          {dayOpen &&
                            parts.map(([a, z]) => (
                              <b key={a} style={{ left: `${(Math.max(a - dayOpen.from, 0) / width) * 100}%`, width: `${(Math.max(Math.min(z, dayOpen.to) - Math.max(a, dayOpen.from), 0) / width) * 100}%` }} />
                            ))}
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
                  <span>
                    <i className="is-part" /> Some hours booked
                  </span>
                  {strip.some((d) => !hoursOn(d, rules)) && (
                    <span>
                      <i className="is-closed" /> Closed
                    </span>
                  )}
                  <span>Next two weeks, from {show(tomorrow)}</span>
                </p>
                <button type="button" className="cx-btn cx-btn--accent" onClick={() => pick(b.id)} data-magnetic="0.3">
                  <span className="cx-roll">
                    <span>{book ? "Book this boat" : "Request this boat"}</span>
                    <span aria-hidden="true">{book ? "Book this boat" : "Request this boat"}</span>
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div ref={formRef} id="request" className="rn-request" data-reveal="">
        <div>
          <h2 className="rn-request__title">{book ? "Book a boat" : "Request to book"}</h2>
          <p className="rn-request__lead">
            {book
              ? "Choose the boat, the day or the hours. If it is free, it is booked for you at once. Nothing is paid online: you pay at pick-up."
              : "Choose the boat and your days. We call you to confirm; the boat is yours from then. Nothing is paid online."}
          </p>
        </div>
        {state.sent ? (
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
          </div>
        ) : (
          <form action={action} className="relative space-y-4">
            {me && <input type="hidden" name="portal" value={me.token} />}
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
                    {b.name} · {usd(b.dayPrice)} a day{b.hourPrice != null ? ` · ${usd(b.hourPrice)} an hour` : ""}
                  </option>
                ))}
              </select>
            </label>
            {boat && byTheHour(boat) && (
              <fieldset>
                <legend className={label}>Rent</legend>
                <div className="rn-choice mt-1.5">
                  {(["DAY", "HOURS"] as const).map((k) => (
                    <label key={k}>
                      <input type="radio" name="mode" value={k} checked={mode === k} onChange={() => setMode(k)} className="accent-[var(--site-accent)]" />
                      {k === "DAY" ? "By the day" : "By the hour"}
                      {k === "HOURS" && start && open.to > 0 && (
                        <small>
                          {hm(open.from)} to {hm(open.to)}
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
                dayState={boatDay}
                onChange={(d) => {
                  setStart(d);
                  if (!end || d > end) setEnd(d);
                }}
              />
              {hourly ? (
                <input type="hidden" name="end" value={start} />
              ) : (
                <DatePick label="Last day *" name="end" min={start || tomorrow} value={end} onChange={setEnd} dayState={boatDay} />
              )}
            </div>
            {hourly && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={label}>
                  How long *
                  <select name="hours" value={len} onChange={(e) => setHours(Number(e.target.value))} className={field}>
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
                  <select name="startTime" required value={chosen !== null ? hm(chosen) : ""} onChange={(e) => setStartTime(e.target.value)} className={field} disabled={!start}>
                    <option value="">{!start ? "Choose the day first" : starts.length ? "Choose a time" : "No free time that day"}</option>
                    {starts.map((t) => (
                      <option key={t} value={hm(t)}>
                        {hm(t)} - {hm(t + len * 60)}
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
                    <span>{usd(q.total)}</span>
                  </li>
                </ul>
                {boat.deposit > 0 && <small>Plus a deposit of {usd(boat.deposit)} at pick-up, given back after the return.</small>}
              </div>
            )}
            {taken && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {boat?.name} is not free {taken.start === taken.end ? `on ${show(taken.start)}` : `from ${show(taken.start)} to ${show(taken.end)}`}
                {timeOf(taken) ? ` (${hm(timeOf(taken)![0])} - ${hm(timeOf(taken)![1])} is booked)` : ""}. Please choose other days
                {boat && byTheHour(boat) ? ", rent by the hour" : ""} or another boat.
              </p>
            )}
            {closedNote && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{closedNote}</p>}
            {days > MAX_RENTAL_DAYS && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">For more than {MAX_RENTAL_DAYS} days, please call us.</p>}
            {start && lastDay && !days && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">The last day cannot be before the first day.</p>}
            {state.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
            <button type="submit" disabled={pending || !!taken || !boat || !!closedNote || (hourly && !time)} className="cx-btn cx-btn--accent disabled:opacity-50">
              <span className="cx-roll">
                <span>{pending ? "Sending…" : cta}</span>
                <span aria-hidden="true">{pending ? "Sending…" : cta}</span>
              </span>
            </button>
          </form>
        )}
      </div>
    </>
  );
}

/** Booking saved: a boat sails in along the water line and a tick appears (the "booking confirmed" moment). */
function SailIn() {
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
