import { Suspense } from "react";
import type { Metadata } from "next";
import { Anchor, ChevronRight, Star } from "lucide-react";
import { reviewOpen } from "@/lib/rental-reviews";
import { businessToday } from "@/lib/dates";
import { portalCustomer } from "@/lib/data/portal";
import { customerRentals } from "@/lib/data/rentals";
import { COMPANIES } from "@/lib/permissions";
import { RENTAL_STATUS, RENTAL_TONE, rentalWhen, timeOf, balance, rentalUsd, checkinWindow } from "@/lib/rentals";
import { Badge, cardClass } from "@/components/ui";
import Link from "next/link";
import { PageHead } from "../_parts";
import { APP_META } from "../../_app/meta";
import { Anchored, Loading } from "../../_app/motion";
import { primaryButton } from "@/components/ui";

// The customer's boat rentals (D-085): dates, what was booked, what is paid and the deposit. It is the home of the
// Boat rentals interface (D-098): the next trip first, then the ones after it, then the past ones.

export const metadata: Metadata = { ...APP_META, title: "Your trips" };

const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const usd = rentalUsd;
const PORTAL_STATUS = { ...RENTAL_STATUS, REQUESTED: "Waiting for our call" } as const;

type TripRow = Awaited<ReturnType<typeof customerRentals>>[number];

const inDays = (start: string, today: string) => Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
function countdown(r: TripRow, today: string) {
  const n = inDays(r.start, today);
  if (r.status === "OUT") return "You are on it now";
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

/** The trip that comes next, large: when, and what is left to do. */
function NextTrip({ r, token, today }: { r: TripRow; token: string; today: string }) {
  const todo = r.status === "REQUESTED" ? "Waiting for our call to confirm it" : r.status === "CONFIRMED" && checkinWindow(r.start, today) === "open" ? "Check in and see your boarding pass" : "See the details";
  return (
    <Link href={`/p/${token}/rentals/${r.id}`} className="app-band mo-press mb-6 block rounded-2xl p-5 transition hover:-translate-y-0.5 sm:p-7">
      <span className="flex items-center justify-between gap-3 text-sm">
        <span className="opacity-80">Your next trip</span>
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{countdown(r, today)}</span>
      </span>
      <span className="mt-2 block text-2xl font-semibold tracking-tight">{r.boat}</span>
      <span className="mt-1 block text-sm opacity-90">{rentalWhen(r, day)}</span>
      <span className="mt-5 flex items-center justify-between gap-3 border-t border-white/20 pt-4 text-sm font-medium">
        {todo}
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </span>
    </Link>
  );
}

function TripCard({ r, token, today }: { r: TripRow; token: string; today: string }) {
  const bal = balance({ total: r.total, extrasTotal: r.extrasTotal, charges: r.charges, payments: r.payments });
  const live = ["CONFIRMED", "OUT", "RETURNED"].includes(r.status);
  return (
    <Link href={`/p/${token}/rentals/${r.id}`} className={`${cardClass} mo-press block p-5 transition hover:-translate-y-0.5 hover:border-border-strong`}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Anchor className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block font-semibold text-navy">{r.boat}</span>
            <span className="block text-xs text-muted">
              {r.number} · {COMPANIES[r.company].name}
            </span>
          </span>
        </span>
        <Badge tone={RENTAL_TONE[r.status]}>{PORTAL_STATUS[r.status]}</Badge>
      </div>
      <p className="mt-3 text-sm text-navy">
        {rentalWhen(r, day)}
        {!timeOf(r) && <span className="text-muted"> · {r.days} day{r.days === 1 ? "" : "s"}</span>}
      </p>
      {r.extras.length > 0 && <p className="mt-1 text-xs text-muted">With {r.extras.map((e) => e.name).join(", ")}</p>}
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">Total</dt>
          <dd className="font-medium text-navy">{usd(bal.due)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{live ? "Left to pay" : "Paid"}</dt>
          <dd className={`font-medium ${live && bal.left > 0 ? "text-danger" : "text-navy"}`}>{usd(live ? bal.left : bal.paid)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Deposit</dt>
          <dd className="font-medium text-navy">{r.deposit > 0 ? (bal.depositHeld > 0 ? `${usd(bal.depositHeld)} with us` : r.status === "RETURNED" ? "Given back" : `${usd(r.deposit)} at pick-up`) : "None"}</dd>
        </div>
      </dl>
      {r.charges.length > 0 && <p className="mt-3 rounded-lg bg-surface-2 p-3 text-xs text-slate-700">Charges after the return: {r.charges.map((c) => `${c.label} ${usd(c.amount)}`).join(", ")}</p>}
      {!r.reviewed && reviewOpen(r, today) && (
        <p className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-sm font-medium text-brand">
          <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /> How was it? Rate your trip
        </p>
      )}
    </Link>
  );
}

async function Rentals({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const rentals = await customerRentals(customer.id);
  const today = businessToday();
  const ahead = rentals.filter((r) => r.status === "OUT" || (["REQUESTED", "CONFIRMED"].includes(r.status) && r.end >= today)).sort((a, b) => Number(b.status === "OUT") - Number(a.status === "OUT") || a.start.localeCompare(b.start) || (a.startMinute ?? 0) - (b.startMinute ?? 0));
  const [next, ...later] = ahead;
  const past = rentals.filter((r) => !ahead.includes(r));
  const groups = [
    { title: "After that", list: later },
    { title: "Past trips", list: past },
  ].filter((g) => g.list.length > 0);
  return (
    <>
      <PageHead title="Trips" sub="Your boat rentals: times, what is paid and your deposit."
        action={
          rentals.length > 0 && (
            <Link href={`/p/${token}/rent`} className={`${primaryButton} mo-press`}>
              Rent a boat
            </Link>
          )
        }
      />
      {rentals.length === 0 ? (
        <div className={cardClass}>
          <Anchored
            action={
              <Link href={`/p/${token}/rent`} className={`${primaryButton} mo-press`}>
                Rent a boat
              </Link>
            }
          >
            No trips yet.
          </Anchored>
        </div>
      ) : (
        <>
          {next && <NextTrip r={next} token={token} today={today} />}
          {groups.map((g) => (
            <section key={g.title} className="mb-6">
              <h2 className="mb-3 text-base font-semibold text-navy">{g.title}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {g.list.map((r) => (
                  <TripCard key={r.id} r={r} token={token} today={today} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}

export default function PortalRentals({ params }: PageProps<"/p/[token]/rentals">) {
  return (
    <Suspense fallback={<Loading />}>
      <Rentals params={params} />
    </Suspense>
  );
}
