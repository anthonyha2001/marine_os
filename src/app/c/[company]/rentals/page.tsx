import { Suspense } from "react";
import Link from "next/link";
import { CalendarRange, ChevronLeft, ChevronRight, Plus, Sailboat } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listRentals, rentalsEnabled, type RentalBookingRow } from "@/lib/data/rentals";
import { listCustomers } from "@/lib/data/sales";
import { mediaUrl } from "@/lib/data/website";
import { COMPANIES } from "@/lib/permissions";
import { RENTAL_STATUS, overlaps } from "@/lib/rentals";
import { Modal } from "@/components/modal";
import { MetricStrip } from "@/components/kit";
import { Badge, ButtonLink, EmptyState, PageHeader, cardClass, secondaryButton, secondaryButtonSm } from "@/components/ui";
import { BoatForm, BookingActions, CheckForm, NewBookingForm } from "./rental-forms";

// Boat rental (D-083): requests from the website, an availability board, pick-up and return checks, the fleet.

type Search = { tab?: string; from?: string; new?: string; boat?: string; check?: string };
const TONE = { REQUESTED: "amber", CONFIRMED: "blue", OUT: "green", RETURNED: "gray", DECLINED: "gray", CANCELLED: "gray" } as const;
const short = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const dayNum = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" });
const dayName = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));
const fmt = (s: string) => short.format(new Date(`${s}T00:00:00Z`));
const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const BOARD_DAYS = 14;

function BookingRow({ r, slug, base }: { r: RentalBookingRow; slug: string; base: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-navy">{r.boat.name}</span>
          <span className="tabular text-navy">
            {fmt(r.start)}
            {r.end !== r.start && ` – ${fmt(r.end)}`}
          </span>
          <span className="font-medium text-navy">· {r.customerName}</span>
          <Badge tone={TONE[r.status]}>{RENTAL_STATUS[r.status]}</Badge>
          {r.source === "WEBSITE" && <span className="text-xs text-muted">website</span>}
        </p>
        <p className="text-xs text-muted">
          {r.number} · {r.days} day{r.days === 1 ? "" : "s"} · {usd(r.total)}
          {r.deposit > 0 && ` · deposit ${usd(r.deposit)}${r.depositReceived ? " received" : ""}`}
          {r.phone && ` · ${r.phone}`}
          {r.email && ` · ${r.email}`}
        </p>
        {(r.customerNote || r.staffNote) && <p className="mt-0.5 text-sm text-slate-700">{[r.customerNote, r.staffNote].filter(Boolean).join(" · ")}</p>}
        {r.outNote && <p className="mt-0.5 text-xs text-muted">Out: {r.outNote}</p>}
        {r.returnNote && <p className="text-xs text-muted">Back: {r.returnNote}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {r.status === "CONFIRMED" && (
          <Link href={`${base}?check=${r.id}`} scroll={false} className={secondaryButtonSm}>
            Pick-up
          </Link>
        )}
        {r.status === "OUT" && (
          <Link href={`${base}?check=${r.id}`} scroll={false} className={secondaryButtonSm}>
            Return
          </Link>
        )}
        <BookingActions companySlug={slug} id={r.id} status={r.status} label={r.number} deposit={r.deposit} depositReceived={r.depositReceived} />
      </div>
    </li>
  );
}

async function RentalsContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "workshop");
  const base = `/c/${slug}/rentals`;
  const today = businessToday();
  const [enabled, { boats, bookings }] = await Promise.all([rentalsEnabled(slug), listRentals(slug)]);
  const tab = search.tab === "fleet" ? "fleet" : "bookings";
  const from = search.from && /^\d{4}-\d{2}-\d{2}$/.test(search.from) ? search.from : today;
  const days = Array.from({ length: BOARD_DAYS }, (_, i) => addDays(from, i));
  const active = boats.filter((b) => b.active);
  const requests = bookings.filter((r) => r.status === "REQUESTED");
  const out = bookings.filter((r) => r.status === "OUT");
  const upcoming = bookings.filter((r) => r.status === "CONFIRMED" || r.status === "OUT");
  const past = bookings.filter((r) => ["RETURNED", "DECLINED", "CANCELLED"].includes(r.status)).slice(-20).reverse();
  const next30 = bookings.filter((r) => (r.status === "CONFIRMED" || r.status === "OUT") && overlaps(r, { start: today, end: addDays(today, 29) }));
  const editing = search.boat ? (search.boat === "new" ? "new" : boats.find((b) => b.id === search.boat)) : undefined;
  const checking = search.check ? bookings.find((r) => r.id === search.check && (r.status === "CONFIRMED" || r.status === "OUT")) : undefined;
  const customers = search.new ? await listCustomers() : [];

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Rentals`}
        title="Boat rentals"
        description="Requests from the website, bookings by phone, the boats out today and the fleet. A boat can never be booked twice for the same day."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}?tab=fleet&boat=new`} className={secondaryButton}>
              <Sailboat className="size-4" aria-hidden /> Add a boat
            </Link>
            {active.length > 0 && (
              <ButtonLink icon={Plus} href={`${base}?new=1`}>
                New booking
              </ButtonLink>
            )}
          </div>
        }
      />

      {!enabled && (
        <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Rentals are off for this company: tick <strong>Boat rentals</strong> in{" "}
          <Link href={`/c/${slug}/marketing/website`} className="font-medium underline">
            Marketing → Website
          </Link>{" "}
          to show Rentals in the menu and a Rentals page on the website.
        </p>
      )}

      <div className="mt-5">
        <MetricStrip
          metrics={[
            { label: "Requests to answer", value: String(requests.length), hint: "from the website", tone: requests.length ? "danger" : "default" },
            { label: "Out now", value: String(out.length), hint: out.length ? out.map((r) => r.boat.name).slice(0, 2).join(", ") : "every boat is in" },
            { label: "Next 30 days", value: String(next30.length), hint: usd(next30.reduce((s, r) => s + r.total, 0)) + " booked" },
            { label: "Fleet in service", value: String(active.length), hint: `${boats.length - active.length} out of service` },
          ]}
        />
      </div>

      <nav className="mt-6 flex gap-1 border-b border-border" aria-label="Rentals">
        {(
          [
            ["bookings", "Bookings"],
            ["fleet", `Fleet (${boats.length})`],
          ] as const
        ).map(([key, label]) => (
          <Link key={key} href={key === "fleet" ? `${base}?tab=fleet` : base} aria-current={tab === key ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${tab === key ? "border-brand text-brand" : "border-transparent text-muted hover:text-navy"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {tab === "bookings" ? (
        boats.length === 0 ? (
          <div className={`${cardClass} mt-6`}>
            <EmptyState icon={Sailboat} title="No boats yet" description="Add the boats you rent out, with their price for one day and the deposit." />
          </div>
        ) : (
          <>
            {requests.length > 0 && (
              <section className={`${cardClass} mt-6 overflow-hidden border-amber-200`}>
                <h2 className="border-b border-border bg-amber-50 px-4 py-3 font-semibold text-amber-900">
                  {requests.length} request{requests.length === 1 ? "" : "s"} to answer
                </h2>
                <ul className="divide-y divide-border">
                  {requests.map((r) => (
                    <BookingRow key={r.id} r={r} slug={slug} base={base} />
                  ))}
                </ul>
              </section>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-navy">
                Availability · {fmt(days[0])} – {fmt(days[BOARD_DAYS - 1])}
              </h2>
              <div className="flex gap-2">
                <Link href={`${base}?from=${addDays(from, -BOARD_DAYS)}`} className={secondaryButton} aria-label="Earlier">
                  <ChevronLeft className="size-4" aria-hidden />
                </Link>
                <Link href={base} className={secondaryButton}>
                  Today
                </Link>
                <Link href={`${base}?from=${addDays(from, BOARD_DAYS)}`} className={secondaryButton} aria-label="Later">
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
            <div className={`${cardClass} mt-4 overflow-x-auto`}>
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-surface px-4 py-2 text-left font-medium text-muted">Boat</th>
                    {days.map((d) => (
                      <th key={d} className={`px-1 py-2 text-center text-xs font-medium ${d === today ? "text-brand" : "text-muted"}`}>
                        <span className="block">{dayName.format(new Date(`${d}T00:00:00Z`))}</span>
                        <span className="tabular">{dayNum.format(new Date(`${d}T00:00:00Z`))}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {active.map((b) => (
                    <tr key={b.id} className="border-t border-border">
                      <th scope="row" className="sticky left-0 bg-surface px-4 py-2 text-left font-medium text-navy">
                        {b.name}
                      </th>
                      {days.map((d) => {
                        const r = bookings.find((x) => x.boat.id === b.id && ["CONFIRMED", "OUT", "REQUESTED"].includes(x.status) && x.start <= d && x.end >= d && (x.status !== "REQUESTED" || !bookings.some((y) => y.boat.id === b.id && (y.status === "CONFIRMED" || y.status === "OUT") && y.start <= d && y.end >= d)));
                        const cls = !r ? "" : r.status === "OUT" ? "bg-success" : r.status === "CONFIRMED" ? "bg-brand" : "bg-amber-400";
                        return (
                          <td key={d} className="px-0.5 py-2">
                            <span className={`block h-7 rounded ${cls || "bg-surface-2"}`} title={r ? `${r.number} · ${r.customerName} · ${RENTAL_STATUS[r.status]}` : "Free"}>
                              <span className="sr-only">{r ? `${r.customerName}, ${RENTAL_STATUS[r.status]}` : "Free"}</span>
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="flex flex-wrap gap-4 border-t border-border px-4 py-2 text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <i className="size-3 rounded bg-brand" /> Confirmed
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="size-3 rounded bg-success" /> Out
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="size-3 rounded bg-amber-400" /> Request (not held yet)
                </span>
              </p>
            </div>

            <section className={`${cardClass} mt-6 overflow-hidden`}>
              <h2 className="border-b border-border px-4 py-3 font-semibold text-navy">Confirmed and out</h2>
              {upcoming.length ? (
                <ul className="divide-y divide-border">
                  {upcoming.map((r) => (
                    <BookingRow key={r.id} r={r} slug={slug} base={base} />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={CalendarRange} title="No bookings ahead" />
              )}
            </section>

            {past.length > 0 && (
              <details className={`${cardClass} mt-6 overflow-hidden`}>
                <summary className="cursor-pointer px-4 py-3 font-semibold text-navy">Past and closed ({past.length})</summary>
                <ul className="divide-y divide-border border-t border-border">
                  {past.map((r) => (
                    <BookingRow key={r.id} r={r} slug={slug} base={base} />
                  ))}
                </ul>
              </details>
            )}
          </>
        )
      ) : boats.length === 0 ? (
        <div className={`${cardClass} mt-6`}>
          <EmptyState icon={Sailboat} title="No boats yet" description="Add the boats you rent out." />
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {boats.map((b) => {
            const photo = mediaUrl(b.imageId);
            return (
              <li key={b.id} className={`${cardClass} overflow-hidden ${b.active ? "" : "opacity-60"}`}>
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- website picture
                  <img src={photo} alt="" className="aspect-[16/10] w-full object-cover" />
                ) : (
                  <span className="flex aspect-[16/10] items-center justify-center bg-surface-2">
                    <Sailboat className="size-10 text-muted" aria-hidden />
                  </span>
                )}
                <div className="p-4">
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy">{b.name}</span>
                    {!b.active ? <Badge tone="gray">Out of service</Badge> : !b.published ? <Badge tone="gray">Not on website</Badge> : <Badge tone="green">On website</Badge>}
                  </p>
                  <p className="mt-1 text-sm text-muted">{[b.kind, b.length, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ") || "—"}</p>
                  <p className="mt-2 text-sm text-navy">
                    {usd(b.dayPrice)} a day{b.deposit > 0 && <span className="text-muted"> · deposit {usd(b.deposit)}</span>}
                  </p>
                  <Link href={`${base}?tab=fleet&boat=${b.id}`} scroll={false} className={`${secondaryButtonSm} mt-3`}>
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {search.new && active.length > 0 && (
        <Modal title="New booking" closeHref={base} size="lg">
          <NewBookingForm key={crypto.randomUUID()} companySlug={slug} boats={active} customers={customers.map((c) => ({ id: c.id, name: c.name }))} start={addDays(today, 1)} />
        </Modal>
      )}
      {editing && (
        <Modal title={editing === "new" ? "Add a boat" : `Edit ${editing.name}`} closeHref={`${base}?tab=fleet`} size="lg">
          <BoatForm key={editing === "new" ? "new" : editing.id} companySlug={slug} boat={editing === "new" ? undefined : editing} />
        </Modal>
      )}
      {checking && (
        <Modal title={`${checking.status === "CONFIRMED" ? "Pick-up" : "Return"} · ${checking.number} · ${checking.boat.name}`} closeHref={base} size="md">
          <p className="mb-4 text-sm text-muted">
            {checking.customerName} · {fmt(checking.start)}
            {checking.end !== checking.start && ` – ${fmt(checking.end)}`} · {usd(checking.total)}
          </p>
          <CheckForm key={checking.id} companySlug={slug} bookingId={checking.id} kind={checking.status === "CONFIRMED" ? "out" : "back"} deposit={checking.deposit} depositReceived={checking.depositReceived} />
        </Modal>
      )}
    </>
  );
}

export default function RentalsPage({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading rentals…</p>}>
      <RentalsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
