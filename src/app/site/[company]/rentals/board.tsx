"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Sailboat, Star } from "lucide-react";
import { freeOn, searchBoats, type BoatSearch } from "@/lib/rental-search";
import { BoatSearchBar, emptySearch } from "./search";
import { SailIn, show, type RentalMe } from "./booking";
import { SaveHeart, SavedSync, useSaved } from "./saved";
import type { PublicRentals } from "@/lib/data/rentals";
import { byTheHour, clash, hoursOn, hm, rentalUsd, timeOf } from "@/lib/rentals";

// The website's rental fleet (D-083, D-085, D-086), also in the customer app: the search, then a card per boat.
// Booking happens only on the boat's own page (D-103, D-104): the card opens it, with the day searched for.

const usd = rentalUsd;
const wk = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const plus = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const STRIP = 14;

export type { RentalMe };

export function RentalBoard({ data, tomorrow, boatBase, account }: { data: PublicRentals; tomorrow: string; boatBase: string; account?: string }) {
  const { fleet: boats, rules } = data;
  const searchRules = { openFrom: rules.openFrom, openTo: rules.openTo, week: rules.week, dates: rules.dates };
  const held = (b: (typeof boats)[number]) => b.taken.map((t) => ({ ...t, status: "CONFIRMED" }));
  // D-101: the search above the boats; a chosen day goes with the boat to its page
  const [search, setSearch] = useState<BoatSearch>(emptySearch);
  // D-103: boats saved on this device (the heart); "Saved" shows only them
  const { saved } = useSaved();
  const [savedOnly, setSavedOnly] = useState(false);
  const mine = boats.filter((b) => saved.includes(b.id));
  const shown = searchBoats(boats, search, searchRules).filter((b) => !savedOnly || saved.includes(b.id));
  const strip = Array.from({ length: STRIP }, (_, i) => plus(tomorrow, i));

  return (
    <>
      {account && <SavedSync token={account} />}
      {boats.length > 0 && <BoatSearchBar boats={boats} search={search} setSearch={setSearch} shown={shown.length} tomorrow={tomorrow} isOpen={(d) => !!hoursOn(d, rules)} saved={{ count: mine.length, only: savedOnly, setOnly: setSavedOnly }} />}
      {shown.length === 0 && (
        <div className="rn-none">
          <SailIn />
          <p>{savedOnly && !mine.length ? "No saved boat yet. Tap the heart on a boat to keep it here." : "No boat fits all of that. Try another day, fewer guests or a higher price."}</p>
          <button
            type="button"
            className="rn-reset"
            onClick={() => {
              setSearch(emptySearch);
              setSavedOnly(false);
            }}
          >
            Clear the search
          </button>
        </div>
      )}
      <div className="rn-fleet" data-stagger="">
        {shown.map((b) => {
          const dayFree = search.day ? freeOn(b, search.day, searchRules) : null;
          const free = strip.filter((d) => hoursOn(d, rules) && !clash({ start: d, end: d }, held(b))).length;
          const page = `${boatBase}/${b.id}${search.day ? `?day=${search.day}` : ""}`;
          const hourly = byTheHour(b);
          const media = (
            <>
              {b.imageId ? (
                // eslint-disable-next-line @next/next/no-img-element -- the company's own website picture
                <img src={`/site-media/${b.imageId}`} alt={b.name} loading="lazy" />
              ) : (
                <span className="rn-boat__none">
                  <Sailboat aria-hidden />
                </span>
              )}
              {b.photos.length > 1 && <span className="rn-boat__count">{b.photos.length} photos</span>}
            </>
          );
          return (
            <article key={b.id} className="rn-boat rn-boat--in">
              <SaveHeart id={b.id} name={b.name} className="rn-heart--card" />
              <Link href={page} className="rn-boat__media" aria-label={`See ${b.name}: photos, free days and hours, reviews`} data-cursor="View">
                {media}
              </Link>
              <div className="rn-boat__body">
                <p className="rn-boat__meta">{[b.kind, b.length, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ")}</p>
                <h3 className="rn-boat__name">
                  <Link href={page}>{b.name}</Link>
                </h3>
                {/* How it can be rented, said plainly: by the hour is chosen on the boat's page */}
                <p className={`rn-how ${hourly ? "rn-how--hours" : ""}`}>
                  <Clock aria-hidden />
                  {hourly ? "By the hour or the day: choose your hours on the boat's page" : "By the day"}
                </p>
                {b.rating.count > 0 && (
                  <p className="rn-rating">
                    <Star aria-hidden /> <strong>{b.rating.average?.toFixed(1)}</strong>
                    <span>
                      {b.rating.count} review{b.rating.count === 1 ? "" : "s"}
                    </span>
                  </p>
                )}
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
                <Link href={page} className="cx-btn cx-btn--accent" data-magnetic="0.3">
                  <span className="cx-roll">
                    <span>{hourly ? "See hours and book" : "See days and book"}</span>
                    <span aria-hidden="true">{hourly ? "See hours and book" : "See days and book"}</span>
                  </span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>

    </>
  );
}

