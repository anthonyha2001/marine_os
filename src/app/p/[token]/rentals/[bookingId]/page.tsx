import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CalendarPlus, ChevronLeft } from "lucide-react";
import { Badge, cardClass, secondaryButton } from "@/components/ui";
import { businessToday } from "@/lib/dates";
import { portalCustomer } from "@/lib/data/portal";
import { customerTrip } from "@/lib/data/rentals";
import { COMPANIES } from "@/lib/permissions";
import { RENTAL_STATUS, RENTAL_TONE, balance, checkinWindow, rentalUsd as usd, rentalWhen, timeOf } from "@/lib/rentals";
import { APP_META } from "../../../_app/meta";
import { Loading } from "../../../_app/motion";
import { ChangeForm, CheckInForm, ReviewForm } from "../../../_app/trip-forms";
import { REVIEW_PARTS, reviewOpen, reviewUntil } from "@/lib/rental-reviews";
import { StarRow } from "../../../_app/stars";
import { seaForecast } from "@/lib/data/forecast";
import { SeaDayCard } from "../../../../site/[company]/rentals/sea";
import "../../../../site/[company]/rentals/rentals.css";

// One trip in the customer app (D-091): when and where, what it costs, check-in, the boarding pass for the dock,
// and a change or cancel request. Parts the company has not written (meeting point, rules) are left out.

export const metadata: Metadata = { ...APP_META, title: "Your trip" };

const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const day = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const STATUS = { ...RENTAL_STATUS, REQUESTED: "Waiting for our call" } as const;

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className={`${cardClass} scroll-mt-24 p-5`}>
      <h2 className="mb-3 text-base font-semibold text-navy">{title}</h2>
      {children}
    </section>
  );
}

async function Trip({ params }: { params: Promise<{ token: string; bookingId: string }> }) {
  const { token, bookingId } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const trip = await customerTrip(customer.id, bookingId);
  if (!trip) notFound();
  const today = businessToday();
  const bal = balance({ total: trip.total, extrasTotal: trip.extrasTotal, charges: trip.charges, payments: trip.payments });
  const live = trip.status === "CONFIRMED" || trip.status === "OUT";
  const window = checkinWindow(trip.start, today);
  const showPass = live && trip.start <= new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) && trip.end >= today;
  const host = (await headers()).get("host");
  const proto = host?.startsWith("localhost") ? "http" : "https";
  // The dock staff scan this with their phone: it opens the booking in Marine OS (they are signed in there; nobody else gets in).
  const qr = showPass ? await QRCode.toString(`${proto}://${host}/c/${trip.company}/rentals/${trip.id}`, { type: "svg", margin: 1, color: { dark: "#0a1929", light: "#ffffff" } }) : null;
  const r = trip.rules;
  // D-105: the sea on the day of the trip, once it is within the 7-day forecast
  const sea = live && trip.start >= today ? ((await seaForecast(r.seaLat, r.seaLng))?.find((d) => d.date === trip.start) ?? null) : null;
  return (
    <div className="space-y-4">
      <Link href={`/p/${token}/rentals`} className="mo-press inline-flex items-center gap-1 text-sm font-medium text-brand">
        <ChevronLeft className="size-4" aria-hidden /> Trips
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy">{trip.boat.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {trip.number} · {COMPANIES[trip.company].name}
          </p>
        </div>
        <Badge tone={RENTAL_TONE[trip.status]}>{STATUS[trip.status]}</Badge>
      </div>

      {qr && (
        <section className="mo-ticket rounded-2xl bg-navy p-5 text-white" aria-label="Boarding pass">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-white/60">Boarding pass</p>
              <p className="text-lg font-semibold">{trip.number}</p>
              <p className="mt-2 text-sm">{rentalWhen(trip, day)}</p>
            </div>
            <div className="mo-qr w-36 shrink-0 overflow-hidden rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
          <p className="mt-3 text-xs text-white/70">Show this at the dock.</p>
        </section>
      )}

      <Section title="When and where">
        <p className="text-sm text-navy">
          {rentalWhen(trip, day)}
          {!timeOf(trip) && <span className="text-muted"> · {trip.days} day{trip.days === 1 ? "" : "s"}</span>}
        </p>
        {r.meetingPoint && <p className="mt-2 whitespace-pre-line text-sm text-navy">{r.meetingPoint}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {live && (
            <a href={`/p/${token}/rentals/${trip.id}/ics`} className={`${secondaryButton} mo-press gap-2`}>
              <CalendarPlus className="size-4" aria-hidden /> Add to calendar
            </a>
          )}
          {r.mapQuery && (
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.mapQuery)}`} target="_blank" rel="noreferrer" className={`${secondaryButton} mo-press mo-compass gap-2`}>
              <svg viewBox="-12 -12 24 24" width="16" height="16" aria-hidden="true">
                <circle r="10" fill="none" stroke="currentColor" strokeWidth="2" />
                <g className="mo-compass__needle">
                  <path d="M0-7L3 0H-3Z" fill="#c9a24a" />
                  <path d="M0 7L3 0H-3Z" fill="currentColor" />
                </g>
              </svg>
              Directions
            </a>
          )}
        </div>
      </Section>

      {sea && (
        <Section title="The sea on your day">
          <SeaDayCard d={sea} />
        </Section>
      )}

      {trip.status === "CONFIRMED" && (
        <Section title="Check-in">
          {window === "early" ? (
            <p className="text-sm text-muted">Check-in opens three days before your trip.</p>
          ) : window === "closed" ? (
            <p className="text-sm text-muted">Check-in is closed.</p>
          ) : (
            <>
              {trip.checkinAt && <p className="mb-3 text-sm text-success">You are checked in{trip.guests ? ` for ${trip.guests} ${trip.guests === 1 ? "person" : "people"}` : ""}. You can still change it.</p>}
              <CheckInForm token={token} bookingId={trip.id} signAhead={r.signAhead && !trip.signed} askIdPhoto={r.askIdPhoto} hasPhotos={trip.idPhotos > 0} defaults={{ guests: trip.guests, dayContact: trip.dayContact }} />
            </>
          )}
        </Section>
      )}

      {r.whatToBring && live && (
        <Section title="What to bring">
          <p className="whitespace-pre-line text-sm text-navy">{r.whatToBring}</p>
        </Section>
      )}

      <Section title="Price">
        <ul className="divide-y divide-border text-sm">
          {trip.priceLines.map((l) => (
            <li key={l.label} className="flex justify-between gap-3 py-2">
              <span>{l.label}</span>
              <span className="tabular-nums">{usd(l.amount)}</span>
            </li>
          ))}
          {trip.extras.map((e) => (
            <li key={e.name} className="flex justify-between gap-3 py-2">
              <span>{e.name}</span>
              <span className="tabular-nums">{usd(e.amount)}</span>
            </li>
          ))}
          {trip.charges.map((c) => (
            <li key={c.label} className="flex justify-between gap-3 py-2">
              <span>{c.label} (after the return)</span>
              <span className="tabular-nums">{usd(c.amount)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 py-2 font-semibold text-navy">
            <span>Total</span>
            <span className="tabular-nums">{usd(bal.due)}</span>
          </li>
          <li className="flex justify-between gap-3 py-2">
            <span>Paid</span>
            <span className="tabular-nums">{usd(bal.paid)}</span>
          </li>
          {bal.left > 0 && trip.status !== "CANCELLED" && (
            <li className="flex justify-between gap-3 py-2 text-danger">
              <span>Left to pay{trip.status === "RETURNED" ? "" : " at pick-up"}</span>
              <span className="tabular-nums">{usd(bal.left)}</span>
            </li>
          )}
        </ul>
        {trip.deposit > 0 && (
          <p className="mt-3 text-xs text-muted">
            Deposit {usd(trip.deposit)}: {bal.depositHeld > 0 ? "with us, given back after the return" : trip.status === "RETURNED" ? "given back" : "at pick-up, given back after the return"}.
          </p>
        )}
        {trip.invoiceId && (
          <Link href={`/p/${token}/invoices/${trip.invoiceId}/pdf`} className={`${secondaryButton} mo-press mt-4`}>
            Download the invoice
          </Link>
        )}
      </Section>

      {/* D-103: once the boat is back, a review (one per trip, for 30 days); after, what was sent */}
      {trip.review ? (
        <Section title="Your review">
          <StarRow value={trip.review.rating} />
          {REVIEW_PARTS.some((p) => trip.review![p.key] != null) && (
            <p className="mt-1 text-xs text-muted">
              {REVIEW_PARTS.filter((p) => trip.review![p.key] != null)
                .map((p) => `${p.label} ${trip.review![p.key]}/5`)
                .join(" · ")}
            </p>
          )}
          {trip.review.text && <p className="mt-2 whitespace-pre-line text-sm text-navy">{trip.review.text}</p>}
          {trip.review.reply && (
            <div className="mt-3 rounded-lg border-l-2 border-brand bg-surface-2 px-3 py-2 text-sm">
              <p className="text-xs font-medium text-muted">{COMPANIES[trip.company].name} answered</p>
              <p className="whitespace-pre-line text-navy">{trip.review.reply}</p>
            </div>
          )}
          <p className="mt-3 text-xs text-muted">{trip.review.hidden ? "Not shown on the boat's page." : "Shown on the boat's page under your first name and initial. Thank you."}</p>
        </Section>
      ) : (
        reviewOpen(trip, today) && (
          <Section title="How was your trip?" id="review">
            <p className="mb-4 text-sm text-muted">
              Your review goes on {trip.boat.name}&apos;s page, under your first name and initial, to help the next renters. Open until {day(reviewUntil(trip.end))}.
            </p>
            <ReviewForm token={token} bookingId={trip.id} />
          </Section>
        )
      )}

      {(trip.status === "REQUESTED" || trip.status === "CONFIRMED") && (
        <Section title="Change or cancel">
          {r.cancelRules && <p className="mb-3 whitespace-pre-line rounded-lg bg-surface-2 p-3 text-sm text-slate-700">{r.cancelRules}</p>}
          <p className="mb-3 text-sm text-muted">Your request goes to our rentals desk. Nothing changes until they answer you.</p>
          <ChangeForm token={token} bookingId={trip.id} />
        </Section>
      )}
    </div>
  );
}

export default function TripPage({ params }: PageProps<"/p/[token]/rentals/[bookingId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Trip params={params} />
    </Suspense>
  );
}
