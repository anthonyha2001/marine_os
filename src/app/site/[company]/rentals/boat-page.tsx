"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Backpack, CalendarX2, ChevronLeft, ChevronRight, Clock, Images, MapPin, Ruler, Sailboat, Share2, ShieldCheck, Star, Users, X, Zap } from "lucide-react";
import { byTheHour, hm, rentalUsd, weekOf, type Season } from "@/lib/rentals";
import { freeOn } from "@/lib/rental-search";
import { REVIEW_PARTS } from "@/lib/rental-reviews";
import type { PublicBoatPage } from "@/lib/data/rentals";
import { BookingForm, useBooking, type RentalMe } from "./booking";
import { BoatCalendar } from "./boat-calendar";
import { SaveHeart, SavedSync } from "./saved";
import { SeaWeek } from "./sea";

// One boat's own page (D-103), on the website and in the customer app: built like the listing pages of Airbnb,
// Click&Boat and Samboat. Photos first, then what the boat is, its prices and rules, the calendar with hours, what to
// know before the day, and reviews from people who rented it. The booking card stays beside the page (a bar at the
// bottom on a phone). Only what the company entered is shown: no part appears empty, nothing is made up.

const usd = rentalUsd;
const tripMonth = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const mmdd = (s: string) => dayMonth.format(new Date(`2026-${s}T00:00:00Z`));
const photo = (id: string) => `/site-media/${id}`;

type Props = { slug: string; page: PublicBoatPage; tomorrow: string; me?: RentalMe; listHref: string; boatBase: string; day?: string; companyName: string };

export function BoatPage({ slug, page, tomorrow, me, listHref, boatBase, day, companyName }: Props) {
  const { boat, data, reviews, summary, info, forecast } = page;
  const okDay = day && day >= tomorrow ? freeOn(boat, day, { openFrom: data.rules.openFrom, openTo: data.rules.openTo, week: data.rules.week, dates: data.rules.dates }) : null;
  const bk = useBooking(data, boat.id, okDay === "all-day" ? { day } : okDay === "some-hours" && byTheHour(boat) ? { day, mode: "HOURS" } : undefined);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const others = data.fleet.filter((b) => b.id !== boat.id);
  const hourly = byTheHour(boat);
  // the shortest rental by the hour: the smallest package, or the hour price's minimum
  const shortest = Math.min(...boat.packages.map((p) => p.hours), boat.hourPrice != null ? Math.max(boat.minHours ?? 1, 1) : Infinity);
  const from = hourly && boat.hourPrice != null ? { amount: boat.hourPrice, per: "an hour" } : { amount: boat.dayPrice, per: "a day" };
  const week = weekOf({ openFrom: data.rules.openFrom, openTo: data.rules.openTo, week: data.rules.week });
  const sameAll = week.every((w) => w.open === week[0].open && w.from === week[0].from && w.to === week[0].to);
  const toCard = () => card.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="rn-page">
      {me && <SavedSync token={me.token} />}
      {/* Top: where we are, the name, the facts in one line, share and save; then the photos */}
      <section className="rn-top" aria-labelledby="rn-boat-title">
        <div className="cx-wrap">
          <nav className="rn-crumbs" aria-label="Breadcrumb">
            <Link href={listHref}>
              <ChevronLeft aria-hidden /> All boats
            </Link>
          </nav>
          <div className="rn-top__head">
            <div>
              {boat.kind && <span className="er-eyebrow">{boat.kind}</span>}
              <h1 id="rn-boat-title" className="rn-top__title">
                {boat.name}
              </h1>
              <p className="rn-top__meta">
                {summary.count > 0 && (
                  <a href="#reviews" className="rn-top__stars">
                    <Star aria-hidden /> {summary.average?.toFixed(1)} · {summary.count} review{summary.count === 1 ? "" : "s"}
                  </a>
                )}
                {[boat.length, boat.guests && `Up to ${boat.guests} guests`, companyName].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="rn-top__acts">
              <ShareButton title={`${boat.name} · ${companyName}`} />
              <SaveHeart id={boat.id} name={boat.name} className="rn-heart--line" />
            </div>
          </div>
          <Gallery photos={boat.photos} name={boat.name} open={setViewer} />
        </div>
      </section>

      <section className="rn-body">
        <div className="cx-wrap rn-body__grid">
          <div className="rn-main">
            {/* The facts, as icons: only those the company entered */}
            <ul className="rn-facts">
              {boat.guests != null && (
                <li>
                  <Users aria-hidden />
                  <span>
                    <strong>Up to {boat.guests} guests</strong>
                    On board
                  </span>
                </li>
              )}
              {boat.length && (
                <li>
                  <Ruler aria-hidden />
                  <span>
                    <strong>{boat.length}</strong>
                    Length
                  </span>
                </li>
              )}
              <li>
                <Clock aria-hidden />
                <span>
                  <strong>{hourly ? "By the hour or the day" : "By the day"}</strong>
                  {hourly ? `At least ${shortest} hour${shortest === 1 ? "" : "s"}` : "Whole days, pick-up to return"}
                </span>
              </li>
              <li>
                <Zap aria-hidden />
                <span>
                  <strong>{data.rules.instantBook ? "Booked at once" : "Confirmed by phone"}</strong>
                  {data.rules.instantBook ? "If it is free, it is yours" : "We call you to confirm"}
                </span>
              </li>
            </ul>

            {boat.description && (
              <div className="rn-part">
                <h2>About {boat.name}</h2>
                <p className="rn-about">{boat.description}</p>
              </div>
            )}

            <div className="rn-part">
              <h2>Prices</h2>
              <dl className="rn-prices">
                <div>
                  <dt>One day</dt>
                  <dd>{usd(boat.dayPrice)}</dd>
                </div>
                {boat.weekendPrice != null && (
                  <div>
                    <dt>A Saturday or Sunday</dt>
                    <dd>{usd(boat.weekendPrice)}</dd>
                  </div>
                )}
                {boat.hourPrice != null && (
                  <div>
                    <dt>One hour{boat.minHours && boat.minHours > 1 ? `, at least ${boat.minHours} hours` : ""}</dt>
                    <dd>{usd(boat.hourPrice)}</dd>
                  </div>
                )}
                {boat.packages.map((p) => (
                  <div key={p.hours}>
                    <dt>{p.hours} hours, set price</dt>
                    <dd>{usd(p.price)}</dd>
                  </div>
                ))}
                {boat.deposit > 0 && (
                  <div>
                    <dt>Deposit, given back after the return</dt>
                    <dd>{usd(boat.deposit)}</dd>
                  </div>
                )}
              </dl>
              {(data.rules.seasons.length > 0 || data.rules.discounts.length > 0) && (
                <ul className="rn-rules">
                  {(data.rules.seasons as Season[]).map((s) => (
                    <li key={s.name}>
                      {s.name} ({mmdd(s.from)} to {mmdd(s.to)}): {s.percent > 0 ? `${s.percent}% more` : `${-s.percent}% less`}
                    </li>
                  ))}
                  {data.rules.discounts.map((d) => (
                    <li key={d.minDays}>
                      {d.minDays} days or more: {d.percent}% off
                    </li>
                  ))}
                </ul>
              )}
              <p className="rn-note">The total is worked out as you choose. Nothing is paid online: you pay at pick-up.</p>
            </div>

            {data.extras.length > 0 && (
              <div className="rn-part">
                <h2>You can add</h2>
                <ul className="rn-extras">
                  {data.extras.map((e) => (
                    <li key={e.id}>
                      <span>{e.name}</span>
                      <span>
                        {usd(e.price)}
                        {e.per === "DAY" ? " a day" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rn-part" id="dates">
              <h2>When it is free</h2>
              <BoatCalendar bk={bk} tomorrow={tomorrow} />
            </div>

            {forecast && forecast.length > 0 && (
              <div className="rn-part">
                <h2>The sea this week</h2>
                <SeaWeek days={forecast} pick={bk.start} />
              </div>
            )}

            <div className="rn-part">
              <h2>Good to know</h2>
              <ul className="rn-know">
                <li>
                  <Clock aria-hidden />
                  <span>
                    <strong>Opening hours</strong>
                    {sameAll ? (
                      week[0].open ? `Every day, ${hm(week[0].from)} to ${hm(week[0].to)}` : "By arrangement"
                    ) : (
                      <span className="rn-week">
                        {week.map((w, i) => (
                          <span key={i}>
                            {WEEKDAYS[i]}: {w.open ? `${hm(w.from)} to ${hm(w.to)}` : "closed"}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                </li>
                {info.meetingPoint && (
                  <li>
                    <MapPin aria-hidden />
                    <span>
                      <strong>Where we meet</strong>
                      {info.meetingPoint}
                      {info.mapQuery && (
                        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.mapQuery)}`} target="_blank" rel="noreferrer">
                          Open in Maps
                        </a>
                      )}
                    </span>
                  </li>
                )}
                {info.whatToBring && (
                  <li>
                    <Backpack aria-hidden />
                    <span>
                      <strong>What to bring</strong>
                      <span className="whitespace-pre-line">{info.whatToBring}</span>
                    </span>
                  </li>
                )}
                {info.cancelRules && (
                  <li>
                    <CalendarX2 aria-hidden />
                    <span>
                      <strong>Changes and cancelling</strong>
                      <span className="whitespace-pre-line">{info.cancelRules}</span>
                    </span>
                  </li>
                )}
                <li>
                  <ShieldCheck aria-hidden />
                  <span>
                    <strong>Paying</strong>
                    {boat.deposit > 0 ? `At pick-up, with a deposit of ${usd(boat.deposit)} given back after the return.` : "At pick-up. Nothing is paid online."}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* The booking card: price, the days or hours, extras, then who you are */}
          <aside className="rn-side">
            <div ref={card} className="rn-card" id="book">
              <p className="rn-card__price">
                {hourly && boat.hourPrice != null ? "From " : ""}
                <strong>{usd(from.amount)}</strong> {from.per}
                {summary.count > 0 && (
                  <a href="#reviews">
                    <Star aria-hidden /> {summary.average?.toFixed(1)} ({summary.count})
                  </a>
                )}
              </p>
              <BookingForm slug={slug} bk={bk} tomorrow={tomorrow} me={me} fixed steps onSent={() => setSent(true)} />
            </div>
          </aside>
        </div>
      </section>

      <Reviews reviews={reviews} summary={summary} name={boat.name} companyName={companyName} />

      {others.length > 0 && (
        <section className="rn-others" aria-labelledby="rn-others-title">
          <div className="cx-wrap">
            <h2 id="rn-others-title">Other boats</h2>
            <ul>
              {others.map((b) => (
                <li key={b.id}>
                  <Link href={`${boatBase}/${b.id}`} className="rn-mini">
                    <span className="rn-mini__media">
                      {b.imageId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- the company's own website picture
                        <img src={photo(b.imageId)} alt="" loading="lazy" />
                      ) : (
                        <Sailboat aria-hidden />
                      )}
                    </span>
                    <span className="rn-mini__name">{b.name}</span>
                    <span className="rn-mini__meta">
                      {[b.kind, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ")}
                      {b.rating.count > 0 && ` · ${b.rating.average?.toFixed(1)} stars`}
                    </span>
                    <span className="rn-mini__price">
                      <strong>{usd(b.dayPrice)}</strong> a day{b.hourPrice != null ? ` · ${usd(b.hourPrice)} an hour` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Phone: the price and the next step stay at the bottom */}
      {!sent && (
        <div className="rn-bar">
          <p>
            <strong>{bk.q ? usd(bk.q.total) : usd(from.amount)}</strong> {bk.q ? "total" : from.per}
            <span>{bk.q ? (bk.time ? `${hm(bk.time.start)} - ${hm(bk.time.end)}` : bk.days === 1 ? "1 day" : `${bk.days} days`) : "Choose your days"}</span>
          </p>
          <button type="button" className="cx-btn cx-btn--accent" onClick={bk.q ? toCard : () => document.getElementById("dates")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <span className="cx-roll">
              <span>{bk.q ? "Book" : "See dates"}</span>
              <span aria-hidden="true">{bk.q ? "Book" : "See dates"}</span>
            </span>
          </button>
        </div>
      )}

      {viewer !== null && <Viewer photos={boat.photos} name={boat.name} at={viewer} setAt={setViewer} />}
    </div>
  );
}

/** Photos: one large and up to four small (Airbnb), each opens the viewer; "Show all photos" when there are more. */
function Gallery({ photos, name, open }: { photos: string[]; name: string; open: (i: number) => void }) {
  if (!photos.length)
    return (
      <div className="rn-gal rn-gal--none">
        <Sailboat aria-hidden />
      </div>
    );
  const few = photos.slice(0, 5);
  return (
    <div className={`rn-gal rn-gal--${few.length}`}>
      {few.map((id, i) => (
        <button key={id} type="button" className="rn-gal__cell" onClick={() => open(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the company's own website picture */}
          <img src={photo(id)} alt={i === 0 ? name : ""} loading={i === 0 ? "eager" : "lazy"} style={{ animationDelay: `${i * 90}ms` }} />
        </button>
      ))}
      {photos.length > 1 && (
        <button type="button" className="rn-gal__all" onClick={() => open(0)}>
          <Images aria-hidden /> Show all {photos.length} photos
        </button>
      )}
    </div>
  );
}

/** Full-screen photos: arrows, the keyboard (left, right, Escape) and a swipe on a phone. */
function Viewer({ photos, name, at, setAt }: { photos: string[]; name: string; at: number; setAt: (i: number | null) => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const x0 = useRef<number | null>(null);
  const n = photos.length;
  const go = (d: number) => setAt((at + d + n) % n);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAt(null);
      if (e.key === "ArrowRight") setAt((at + 1) % n);
      if (e.key === "ArrowLeft") setAt((at - 1 + n) % n);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [at, n, setAt]);
  return (
    <div
      className="rn-view"
      role="dialog"
      aria-modal="true"
      aria-label={`${name}, photo ${at + 1} of ${n}`}
      onPointerDown={(e) => (x0.current = e.clientX)}
      onPointerUp={(e) => {
        if (x0.current !== null && Math.abs(e.clientX - x0.current) > 50) go(e.clientX < x0.current ? 1 : -1);
        x0.current = null;
      }}
    >
      <div className="rn-view__bar">
        <span>
          {at + 1} / {n}
        </span>
        <button ref={close} type="button" onClick={() => setAt(null)} aria-label="Close the photos">
          <X aria-hidden />
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the company's own website picture */}
      <img key={photos[at]} src={photo(photos[at])} alt={`${name}, photo ${at + 1}`} className="rn-view__img" draggable={false} />
      {n > 1 && (
        <>
          <button type="button" className="rn-view__go rn-view__go--l" onClick={() => go(-1)} aria-label="Previous photo">
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" className="rn-view__go rn-view__go--r" onClick={() => go(1)} aria-label="Next photo">
            <ChevronRight aria-hidden />
          </button>
          <div className="rn-view__thumbs">
            {photos.map((id, i) => (
              <button key={id} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === at} onClick={() => setAt(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the company's own website picture */}
                <img src={photo(id)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Share the page: the phone's own share sheet, else the link is copied. */
function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // closed by the visitor
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy this link", url); // last resort where the clipboard is blocked
    }
  };
  return (
    <button type="button" className="rn-share" onClick={share}>
      <Share2 aria-hidden /> <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

type ReviewItem = PublicBoatPage["reviews"][number];

/** Reviews: only from people who rented this boat, after the trip. With none yet, it says so. */
function Reviews({ reviews, summary, name, companyName }: { reviews: ReviewItem[]; summary: PublicBoatPage["summary"]; name: string; companyName: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? reviews : reviews.slice(0, 6);
  return (
    <section className="rn-reviews" id="reviews" aria-labelledby="rn-reviews-title">
      <div className="cx-wrap">
        {summary.count === 0 ? (
          <>
            <h2 id="rn-reviews-title">Reviews</h2>
            <p className="rn-reviews__none">
              No reviews yet. Only people who rented {name} can review it, after their trip, so every review here comes from a real rental.
            </p>
          </>
        ) : (
          <>
            <div className="rn-reviews__head">
              <h2 id="rn-reviews-title">
                <Star aria-hidden /> {summary.average?.toFixed(1)} · {summary.count} review{summary.count === 1 ? "" : "s"}
              </h2>
              <div className="rn-spread" aria-label="How the reviews are spread">
                {summary.spread.map((s) => (
                  <p key={s.stars}>
                    <span>{s.stars}</span>
                    <i>
                      <b style={{ width: `${summary.count ? (s.count / summary.count) * 100 : 0}%` }} />
                    </i>
                    <span>{s.count}</span>
                  </p>
                ))}
              </div>
              {summary.parts.length > 0 && (
                <dl className="rn-parts">
                  {summary.parts.map((p) => (
                    <div key={p.key}>
                      <dt>{p.label}</dt>
                      <dd>{p.average?.toFixed(1)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            <ul className="rn-revs">
              {shown.map((r) => (
                <li key={r.id} className="rn-rev">
                  <p className="rn-rev__who">
                    <span className="rn-rev__face" aria-hidden="true">
                      {r.name.charAt(0)}
                    </span>
                    <span>
                      <strong>{r.name}</strong>
                      <small>Trip in {tripMonth.format(new Date(`${r.tripDate}T00:00:00Z`))}</small>
                    </span>
                  </p>
                  <p className="rn-rev__stars" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} aria-hidden className={n <= r.rating ? "is-on" : ""} />
                    ))}
                    {REVIEW_PARTS.some((p) => r[p.key] != null) && (
                      <small>
                        {REVIEW_PARTS.filter((p) => r[p.key] != null)
                          .map((p) => `${p.label} ${r[p.key]}`)
                          .join(" · ")}
                      </small>
                    )}
                  </p>
                  {r.text && <p className="rn-rev__text">{r.text}</p>}
                  {r.reply && (
                    <div className="rn-rev__reply">
                      <strong>{companyName} answered</strong>
                      <p>{r.reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {reviews.length > 6 && !all && (
              <button type="button" className="rn-reset" onClick={() => setAll(true)}>
                Show all {reviews.length} reviews
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
