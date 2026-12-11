"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { freeOn } from "@/lib/rental-search";
import { MAX_RENTAL_DAYS, byTheHour, hm, hoursOn, hoursPrice, rentalUsd, timeOf } from "@/lib/rentals";
import type { Booking } from "./booking";

// A boat's availability on its own page (D-103), like Airbnb's two months (first click the first day, second click
// the last; days already booked stop the range) with the hours of the boat-rental apps (GetMyBoat lists set start
// times): every day shows a thin line of its opening hours with the booked hours dark. By the hour, a day opens its
// timeline: choose how long, then a start; a small boat sails to the chosen time. Shares its state with the booking
// card, so choosing here fills the form and the price.

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const asDate = (s: string) => new Date(`${s}T00:00:00Z`);
const plus = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const usd = rentalUsd;

type Look = "past" | "closed" | "booked" | "part" | "free";

export function BoatCalendar({ bk, tomorrow }: { bk: Booking; tomorrow: string }) {
  const boat = bk.boat!;
  const hourly = bk.mode === "HOURS";
  const first = asDate(bk.start || tomorrow);
  const [view, setView] = useState({ y: first.getUTCFullYear(), m: first.getUTCMonth() });
  const [hover, setHover] = useState("");
  const now = asDate(tomorrow);
  const atStart = view.y === now.getUTCFullYear() && view.m === now.getUTCMonth();
  const atEnd = (view.y - now.getUTCFullYear()) * 12 + view.m - now.getUTCMonth() >= 11; // a year ahead
  const move = (n: number) => setView(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));

  const look = (d: string): { look: Look; parts: [number, number][]; open: { from: number; to: number } | null } => {
    const open = hoursOn(d, bk.rules);
    if (d < tomorrow) return { look: "past", parts: [], open };
    if (!open) return { look: "closed", parts: [], open };
    const here = boat.taken.filter((t) => t.start <= d && t.end >= d);
    if (here.some((t) => !timeOf(t))) return { look: "booked", parts: [], open };
    const parts = here.map(timeOf).filter((t): t is [number, number] => !!t);
    if (!parts.length) return { look: "free", parts, open };
    return { look: freeOn(boat, d, bk.searchRules) === "taken" ? "booked" : "part", parts, open };
  };

  // By the day: once a first day is chosen, the last day can't jump over a booked day or past the longest rental.
  const choosingEnd = !hourly && !!bk.start && bk.start === bk.end;
  let limit = "";
  if (choosingEnd) {
    for (let i = 1; i < MAX_RENTAL_DAYS; i++) {
      const d = plus(bk.start, i);
      const l = look(d).look;
      if (l === "booked" || l === "part") {
        limit = d;
        break;
      }
    }
    if (!limit) limit = plus(bk.start, MAX_RENTAL_DAYS);
  }
  // by the day only whole free days (pick-up and return can't fall on a closed day); by the hour, any day with free hours
  const canPick = (l: Look) => (hourly ? l === "free" || l === "part" : l === "free");
  const reach = (d: string) => !choosingEnd || d <= bk.start || d < limit;
  const lastShown = choosingEnd && hover && hover > bk.start && hover < limit ? hover : bk.end;

  const pick = (d: string) => {
    if (hourly) {
      bk.setStart(d);
      bk.setEnd(d);
      bk.setStartTime("");
      return;
    }
    if (choosingEnd && d > bk.start && d < limit) bk.setEnd(d);
    else {
      bk.setStart(d);
      bk.setEnd(d);
    }
  };
  const clear = () => {
    bk.setStart("");
    bk.setEnd("");
    bk.setStartTime("");
  };
  const switchMode = (m: "DAY" | "HOURS") => {
    if (m === bk.mode) return;
    bk.setMode(m);
    bk.setStartTime("");
    // a day with some hours booked can be had by the hour, not for the whole day
    if (m === "DAY" && bk.start && look(bk.start).look !== "free") clear();
    if (m === "HOURS" && bk.start) bk.setEnd(bk.start);
  };

  const month = (y: number, m: number, second: boolean) => {
    const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return (
      <div className={`rn-bc__month ${second ? "rn-bc__month--2" : ""}`} key={`${y}-${m}`}>
        <p className="rn-bc__title">{monthName.format(new Date(Date.UTC(y, m, 1)))}</p>
        <div className="rn-bc__grid" role="grid" aria-label={monthName.format(new Date(Date.UTC(y, m, 1)))}>
          {WEEK.map((w) => (
            <span key={w} className="rn-bc__wd" aria-hidden="true">
              {w}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`x${i}`} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const d = iso(y, m, i + 1);
            const { look: l, parts, open } = look(d);
            const ok = canPick(l) && reach(d);
            const inRange = !!bk.start && d >= bk.start && d <= (lastShown || bk.start);
            const edge = d === bk.start || d === lastShown;
            const width = open ? open.to - open.from : 1;
            const status = l === "past" ? "past" : l === "closed" ? "closed" : l === "booked" ? "booked" : l === "part" ? `some hours booked: ${parts.map(([a, z]) => `${hm(a)} to ${hm(z)}`).join(", ")}` : "free";
            return (
              <button
                key={d}
                type="button"
                className={`rn-bc__day is-${l} ${inRange ? "is-in" : ""} ${edge ? "is-edge" : ""} ${!reach(d) ? "is-far" : ""}`}
                disabled={!ok}
                aria-pressed={edge}
                aria-label={`${fullDay.format(asDate(d))}, ${status}`}
                onClick={() => pick(d)}
                onMouseEnter={() => setHover(d)}
                onMouseLeave={() => setHover("")}
              >
                <span className="rn-bc__n">{i + 1}</span>
                {open && l !== "past" && (
                  <span className="rn-bc__hours" aria-hidden="true">
                    {l === "booked" ? (
                      <b style={{ left: 0, width: "100%" }} />
                    ) : (
                      parts.map(([a, z]) => (
                        <b key={a} style={{ left: `${(Math.max(a - open.from, 0) / width) * 100}%`, width: `${(Math.max(Math.min(z, open.to) - Math.max(a, open.from), 0) / width) * 100}%` }} />
                      ))
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const second = { y: view.y + Math.floor((view.m + 1) / 12), m: (view.m + 1) % 12 };
  const total = bk.q?.total;
  return (
    <div className="rn-bc">
      <div className="rn-bc__top">
        {byTheHour(boat) ? (
          <div className="rn-seg" role="group" aria-label="Rent">
            <button type="button" aria-pressed={!hourly} onClick={() => switchMode("DAY")}>
              By the day
            </button>
            <button type="button" aria-pressed={hourly} onClick={() => switchMode("HOURS")}>
              By the hour
            </button>
          </div>
        ) : (
          <p className="rn-bc__hint">Rented by the day</p>
        )}
        <div className="rn-bc__nav">
          <button type="button" onClick={() => move(-1)} disabled={atStart} aria-label="Previous month">
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" onClick={() => move(1)} disabled={atEnd} aria-label="Next month">
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>
      <p className="rn-bc__ask" aria-live="polite">
        {hourly
          ? bk.start
            ? "Now choose how long, and a start time below."
            : "Tap a day: days with a line have some hours booked."
          : !bk.start
            ? "Tap your first day."
            : choosingEnd
              ? "Tap your last day, or keep one day."
              : "Tap a day to start again."}
      </p>
      <div className="rn-bc__months">
        {month(view.y, view.m, false)}
        {month(second.y, second.m, true)}
      </div>
      <p className="rn-legend rn-bc__legend">
        <span>
          <i /> Free
        </span>
        <span>
          <i className="is-part" /> Some hours booked
        </span>
        <span>
          <i className="is-taken" /> Booked
        </span>
        <span>
          <i className="is-closed" /> Closed
        </span>
      </p>

      {hourly && bk.start && <DayHours bk={bk} />}

      {bk.start && (
        <div className="rn-bc__sum">
          <p>
            <strong>
              {bk.time
                ? `${shortDay.format(asDate(bk.start))}, ${hm(bk.time.start)} - ${hm(bk.time.end)}`
                : hourly
                  ? shortDay.format(asDate(bk.start))
                  : bk.days === 1
                    ? shortDay.format(asDate(bk.start))
                    : `${shortDay.format(asDate(bk.start))} to ${shortDay.format(asDate(bk.end))}`}
            </strong>
            {!hourly && bk.days > 0 && (
              <span>
                {" "}
                · {bk.days} day{bk.days === 1 ? "" : "s"}
              </span>
            )}
            {total != null && <span> · {usd(total)}</span>}
          </p>
          <button type="button" onClick={clear}>
            Clear dates
          </button>
        </div>
      )}
    </div>
  );
}

/** One day by the hour: the lengths with their price, the day's timeline (booked hours dark), and the free starts. */
function DayHours({ bk }: { bk: Booking }) {
  const boat = bk.boat!;
  const open = bk.open;
  const span = Math.max(open.to - open.from, 60);
  const here = boat.taken.filter((t) => t.start <= bk.start && t.end >= bk.start).map(timeOf).filter((t): t is [number, number] => !!t);
  const at = (min: number) => `${((min - open.from) / span) * 100}%`;
  const ticks: number[] = [];
  for (let t = Math.ceil(open.from / 60) * 60; t <= open.to; t += 60) ticks.push(t);
  // labels never touch on a phone: every third hour on a long day, every second on a medium one
  const every = ticks.length > 9 ? 3 : ticks.length > 6 ? 2 : 1;
  // A tap on the line picks the free start nearest to it.
  const tapLine = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!bk.starts.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const min = open.from + ((e.clientX - r.left) / r.width) * span - (bk.hours * 60) / 2;
    const best = bk.starts.reduce((a, b) => (Math.abs(b - min) < Math.abs(a - min) ? b : a));
    bk.setStartTime(hm(best));
  };
  return (
    <div className="rn-tl">
      <p className="rn-tl__head">
        <strong>{fullDay.format(asDate(bk.start))}</strong>
        <span>
          Open {hm(open.from)} to {hm(open.to)}
        </span>
      </p>
      <div className="rn-tl__lens" role="group" aria-label="How long">
        {bk.choices.map((h) => (
          <button key={h} type="button" aria-pressed={h === bk.hours} onClick={() => (bk.setHours(h), bk.setStartTime(""))}>
            {h} h<small>{usd(hoursPrice(boat, h) ?? 0)}</small>
          </button>
        ))}
      </div>
      <div className="rn-tl__line" onClick={tapLine} aria-hidden="true">
        {here.map(([a, z]) => (
          <b key={a} className="rn-tl__taken" style={{ left: at(Math.max(a, open.from)), width: `${((Math.min(z, open.to) - Math.max(a, open.from)) / span) * 100}%` }} />
        ))}
        {bk.time && (
          <>
            <b className="rn-tl__pick" style={{ left: at(bk.time.start), width: `${((bk.time.end - bk.time.start) / span) * 100}%` }} />
            <span className="rn-tl__float" style={{ left: at((bk.time.start + bk.time.end) / 2) }}>
              <i className="rn-tl__wake" />
              <svg className="rn-tl__boat" viewBox="-16 -19 32 27" width="36" height="30">
                <path d="M0 3V-17" stroke="currentColor" strokeWidth="1.4" />
                <path d="M1.5 -16L12 1H1.5Z" fill="var(--site-accent)" />
                <path d="M-1.5 -12L-10 1H-1.5Z" fill="#fff" stroke="currentColor" strokeWidth="0.8" />
                <path d="M0 -17L5 -15.5L0 -14Z" fill="#e11d48" />
                <path d="M-15 2H15L10.5 8H-11Z" fill="currentColor" />
                <path d="M-13 3.6H13" stroke="#fff" strokeWidth="0.9" opacity="0.7" />
              </svg>
            </span>
          </>
        )}
        {ticks.map((t, i) => (
          <span key={t} className="rn-tl__tick" style={{ left: at(t) }}>
            {i % every === 0 && <em>{hm(t)}</em>}
          </span>
        ))}
      </div>
      {bk.starts.length ? (
        <div className="rn-tl__starts" role="group" aria-label="Start time">
          {bk.starts.map((t) => (
            <button key={t} type="button" aria-pressed={bk.chosen === t} onClick={() => bk.setStartTime(hm(t))}>
              {hm(t)}
            </button>
          ))}
        </div>
      ) : (
        <p className="rn-tl__none">
          No {bk.hours}-hour slot is free that day. Try {bk.choices[0] < bk.hours ? "a shorter time or " : ""}another day.
        </p>
      )}
    </div>
  );
}
