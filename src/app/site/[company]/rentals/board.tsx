"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Sailboat, Star } from "lucide-react";
import { freeOn, searchBoats, type BoatSearch } from "@/lib/rental-search";
import { BoatSearchBar, emptySearch } from "./search";
import { BookingForm, SailIn, show, useBooking, type RentalMe } from "./booking";
import { SaveHeart, useSaved } from "./saved";
import type { PublicRentals } from "@/lib/data/rentals";
import { clash, hoursOn, hm, rentalUsd, timeOf } from "@/lib/rentals";

// The website's rental fleet and booking form (D-083, D-085, D-086), also in the customer app. A boat's card opens
// its own page (D-103) when `boatBase` is given; "Book this boat" fills the form below.

const usd = rentalUsd;
const wk = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const plus = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const STRIP = 14;

export type { RentalMe };

export function RentalBoard({ slug, data, tomorrow, boat: firstBoat, me, boatBase }: { slug: string; data: PublicRentals; tomorrow: string; boat?: string; me?: RentalMe; boatBase?: string }) {
  const bk = useBooking(data, firstBoat);
  const { boats, rules, searchRules, held } = bk;
  const formRef = useRef<HTMLDivElement>(null);
  // D-101: the search above the boats; a chosen day also fills in the booking form
  const [search, setSearch] = useState<BoatSearch>(emptySearch);
  // D-103: boats saved on this device (the heart); "Saved" shows only them
  const { saved } = useSaved();
  const [savedOnly, setSavedOnly] = useState(false);
  const mine = boats.filter((b) => saved.includes(b.id));
  const shown = searchBoats(boats, search, searchRules).filter((b) => !savedOnly || saved.includes(b.id));
  const book = rules.instantBook;
  const pick = (id: string) => {
    bk.setBoatId(id);
    if (search.day) {
      bk.setStart(search.day);
      bk.setEnd(search.day);
    }
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const strip = Array.from({ length: STRIP }, (_, i) => plus(tomorrow, i));

  return (
    <>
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
          const page = boatBase ? `${boatBase}/${b.id}${search.day ? `?day=${search.day}` : ""}` : null;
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
              {page ? (
                <Link href={page} className="rn-boat__media" aria-label={`See ${b.name}: photos, hours free and reviews`} data-cursor="View">
                  {media}
                </Link>
              ) : (
                <div className="rn-boat__media">{media}</div>
              )}
              <div className="rn-boat__body">
                <p className="rn-boat__meta">{[b.kind, b.length, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ")}</p>
                <h3 className="rn-boat__name">{page ? <Link href={page}>{b.name}</Link> : b.name}</h3>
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
                <div className="rn-boat__acts">
                  <button type="button" className="cx-btn cx-btn--accent" onClick={() => pick(b.id)} data-magnetic="0.3">
                    <span className="cx-roll">
                      <span>{book ? "Book this boat" : "Request this boat"}</span>
                      <span aria-hidden="true">{book ? "Book this boat" : "Request this boat"}</span>
                    </span>
                  </button>
                  {page && (
                    <Link href={page} className="rn-more">
                      See the boat
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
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
        <BookingForm slug={slug} bk={bk} tomorrow={tomorrow} me={me} />
      </div>
    </>
  );
}

