import { Suspense } from "react";
import Link from "next/link";
import { CalendarRange, ChevronLeft, ChevronRight, Lock, Plus, Sailboat, Settings2 } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listRentals, rentalsEnabled, type RentalBookingRow } from "@/lib/data/rentals";
import { listCustomers } from "@/lib/data/sales";
import { mediaUrl } from "@/lib/data/website";
import { COMPANIES } from "@/lib/permissions";
import { HOLDING, hoursOn, looksLikeTest, RENTAL_STATUS, RENTAL_TONE, balance, hm, overlaps, rentalUsd, rentalWhen, timeOf, utilisation, type Range } from "@/lib/rentals";
import { Modal } from "@/components/modal";
import { MetricStrip } from "@/components/kit";
import { Badge, ButtonLink, EmptyState, PageHeader, cardClass, secondaryButton, secondaryButtonSm } from "@/components/ui";
import { BoatForm, BookingActions, NewBookingForm, RemoveButton } from "./rental-forms";
import { BlockForm, ExtraForm, SettingsForm } from "./rental-setup";
import { DayCell, RentalCalendar } from "./calendar";
import { DateHoursForm } from "./day-lock";
import { DockToday } from "./dock";
import { RentalReviews } from "./reviews";
import { CalendarFeed } from "./calendar-feed";

// Boat rental (D-083, D-085, D-086): requests, an availability board with hours and closed days, a month calendar
// to close and open days, the fleet, extras and price rules, and a report of use and revenue per boat.

type Search = { tab?: string; from?: string; new?: string; boat?: string; extra?: string; block?: string; period?: string; month?: string; cb?: string; start?: string; nb?: string; hours?: string };
const short = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const dayNum = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" });
const dayName = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));
const fmt = (s: string) => short.format(new Date(`${s}T00:00:00Z`));
const usd = rentalUsd;
const BOARD_DAYS = 14;
const TABS = [
  ["bookings", "Bookings"],
  ["dock", "Today at the dock"],
  ["calendar", "Calendar"],
  ["fleet", "Fleet"],
  ["setup", "Extras and prices"],
  ["reports", "Reports"],
  ["reviews", "Reviews"],
] as const;
type Tab = (typeof TABS)[number][0];

const when = (r: RentalBookingRow) => rentalWhen(r, fmt);

function BookingRow({ r, slug, base }: { r: RentalBookingRow; slug: string; base: string }) {
  const bal = balance(r);
  const live = ["CONFIRMED", "OUT", "RETURNED"].includes(r.status);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 hover:bg-surface-2/60">
      <Link href={`${base}/${r.id}`} className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-navy">{r.boat.name}</span>
          <span className="tabular text-navy">{when(r)}</span>
          <span className="font-medium text-navy">· {r.customerName}</span>
          <Badge tone={RENTAL_TONE[r.status]}>{RENTAL_STATUS[r.status]}</Badge>
          {r.source === "WEBSITE" && <span className="text-xs text-muted">website</span>}
        </p>
        <p className="text-xs text-muted">
          {r.number} · {timeOf(r) ? `${(timeOf(r)![1] - timeOf(r)![0]) / 60} hours` : `${r.days} day${r.days === 1 ? "" : "s"}`} · {usd(bal.due)}
          {r.extras.length > 0 && ` · ${r.extras.map((e) => e.name).join(", ")}`}
          {live && (bal.left > 0 ? ` · ${usd(bal.left)} to pay` : " · paid")}
          {r.deposit > 0 && live && (bal.depositHeld > 0 ? ` · deposit ${usd(bal.depositHeld)} held` : r.status === "RETURNED" ? "" : " · deposit not taken")}
          {r.phone && ` · ${r.phone}`}
        </p>
        {(r.customerNote || r.staffNote) && <p className="mt-0.5 line-clamp-2 text-sm text-slate-700">{[r.customerNote, r.staffNote].filter(Boolean).join(" · ")}</p>}
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        {(r.status === "CONFIRMED" || r.status === "OUT") && (
          <Link href={`${base}/${r.id}?${r.status === "CONFIRMED" ? "out" : "back"}=1`} className={secondaryButtonSm}>
            {r.status === "CONFIRMED" ? "Pick-up" : "Return"}
          </Link>
        )}
        <BookingActions companySlug={slug} id={r.id} status={r.status} label={r.number} compact />
      </div>
    </li>
  );
}

async function RentalsContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "workshop");
  const base = `/c/${slug}/rentals`;
  const today = businessToday();
  const [enabled, { boats, bookings, extras, blocks, settings, reviews }] = await Promise.all([rentalsEnabled(slug), listRentals(slug)]);
  const tab: Tab = TABS.some(([k]) => k === search.tab) ? (search.tab as Tab) : "bookings";
  const from = search.from && /^\d{4}-\d{2}-\d{2}$/.test(search.from) ? search.from : today;
  const days = Array.from({ length: BOARD_DAYS }, (_, i) => addDays(from, i));
  const active = boats.filter((b) => b.active);
  const requests = bookings.filter((r) => r.status === "REQUESTED");
  const out = bookings.filter((r) => r.status === "OUT");
  const upcoming = bookings.filter((r) => r.status === "CONFIRMED" || r.status === "OUT");
  const past = bookings
    .filter((r) => ["RETURNED", "DECLINED", "CANCELLED"].includes(r.status))
    .slice(-30)
    .reverse();
  const next30 = bookings.filter((r) => (r.status === "CONFIRMED" || r.status === "OUT") && overlaps(r, { start: today, end: addDays(today, 29) }));
  const leavingToday = bookings.filter((r) => r.status === "CONFIRMED" && r.start === today);
  const dueBack = out.filter((r) => r.end <= today);
  const editing = search.boat ? (search.boat === "new" ? "new" : boats.find((b) => b.id === search.boat)) : undefined;
  const editingExtra = search.extra ? (search.extra === "new" ? "new" : extras.find((e) => e.id === search.extra)) : undefined;
  const customers = search.new ? await listCustomers() : [];
  const futureBlocks = blocks.filter((k) => k.end >= today);
  const open = { from: settings.openFrom, to: settings.openTo };
  const openRules = { openFrom: settings.openFrom, openTo: settings.openTo, week: settings.weekHours, dates: settings.dateHours };
  const hoursDay = search.hours && /^\d{4}-\d{2}-\d{2}$/.test(search.hours) && search.hours >= today ? search.hours : null;
  const month = search.month && /^\d{4}-\d{2}$/.test(search.month) ? search.month : today.slice(0, 7);
  const calBoat = search.cb && boats.some((b) => b.id === search.cb) ? search.cb : null;
  // what holds each boat, for the free start times of the booking form
  const taken: Record<string, Range[]> = Object.fromEntries(
    active.map((b) => [
      b.id,
      [
        ...bookings.filter((r) => r.boat.id === b.id && HOLDING.includes(r.status)).map((r) => ({ start: r.start, end: r.end, startMinute: r.startMinute, endMinute: r.endMinute })),
        ...blocks.filter((k) => !k.boat || k.boat.id === b.id).map((k) => ({ start: k.start, end: k.end })),
      ],
    ]),
  );
  const newStart = search.start && /^\d{4}-\d{2}-\d{2}$/.test(search.start) && search.start >= today ? search.start : addDays(today, 1);
  const closeHref = tab === "calendar" ? `${base}?tab=calendar&month=${month}${calBoat ? `&cb=${calBoat}` : ""}` : base;

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Rentals`}
        title="Boat rentals"
        description="Requests from the website, bookings by phone, pick-up and return with the customer's signature, payments and deposits. A boat can never be booked twice for the same time."
        action={
          <div className="flex flex-wrap gap-2">
            {active.length > 0 && (
              <Link href={`${base}?block=1`} scroll={false} className={secondaryButton}>
                <Lock className="size-4" aria-hidden /> Close days
              </Link>
            )}
            {active.length > 0 ? (
              <ButtonLink icon={Plus} href={`${base}?new=1`}>
                New booking
              </ButtonLink>
            ) : (
              <ButtonLink icon={Sailboat} href={`${base}?tab=fleet&boat=new`}>
                Add a boat
              </ButtonLink>
            )}
          </div>
        }
      />

      {!enabled && (
        <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Rentals are off on the website for this company: turn on <strong>Boat rentals</strong> in{" "}
          <Link href={`/c/${slug}/marketing/website`} className="font-medium underline">
            Marketing → Website
          </Link>{" "}
          to show a Rentals page where customers ask to book.
        </p>
      )}

      <div className="mt-5">
        <MetricStrip
          metrics={[
            { label: "Requests to answer", value: String(requests.length), hint: "from the website", tone: requests.length ? "danger" : "default" },
            { label: "Leaving today", value: String(leavingToday.length), hint: leavingToday.length ? leavingToday.map((r) => r.boat.name).slice(0, 2).join(", ") : "no pick-up today" },
            {
              label: "Out now",
              value: String(out.length),
              hint: dueBack.length ? `${dueBack.length} due back` : out.length ? out.map((r) => r.boat.name).slice(0, 2).join(", ") : "every boat is in",
              tone: dueBack.some((r) => r.end < today) ? "danger" : "default",
            },
            { label: "Next 30 days", value: String(next30.length), hint: usd(next30.reduce((s, r) => s + r.total + r.extrasTotal, 0)) + " booked" },
          ]}
        />
      </div>

      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-border" aria-label="Rentals">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "bookings" ? base : `${base}?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium ${tab === key ? "border-brand text-brand" : "border-transparent text-muted hover:text-navy"}`}
          >
            {label}
            {key === "fleet" && ` (${boats.length})`}
            {key === "reviews" && reviews.length > 0 && ` (${reviews.length})`}
          </Link>
        ))}
      </nav>

      {tab === "bookings" &&
        (boats.length === 0 ? (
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
                        return (
                          <td key={d} className="px-0.5 py-2">
                            <DayCell base={base} boatId={b.id} day={d} bookings={bookings} blocks={blocks} open={hoursOn(d, openRules)} />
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
                <span className="flex items-center gap-1.5">
                  <i className="size-3 rounded bg-slate-300" /> Closed
                </span>
                <span>
                  Bars inside a day: hours booked within that day&apos;s opening hours (usually {hm(open.from)} to {hm(open.to)}). Striped: closed that weekday
                </span>
              </p>
            </div>

            {futureBlocks.length > 0 && (
              <section className={`${cardClass} mt-6 overflow-hidden`}>
                <h2 className="border-b border-border px-4 py-3 font-semibold text-navy">Closed days</h2>
                <ul className="divide-y divide-border">
                  {futureBlocks.map((k) => (
                    <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                      <span>
                        <span className="font-medium text-navy">{k.boat?.name ?? "Every boat"}</span> · {k.start === k.end ? fmt(k.start) : `${fmt(k.start)} – ${fmt(k.end)}`} · <span className="text-muted">{k.reason}</span>
                      </span>
                      <RemoveButton companySlug={slug} id={k.id} what="block" label={`the closure of ${k.boat?.name ?? "every boat"}`} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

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
        ))}

      {tab === "fleet" &&
        (boats.length === 0 ? (
          <div className={`${cardClass} mt-6`}>
            <EmptyState icon={Sailboat} title="No boats yet" description="Add the boats you rent out." />
          </div>
        ) : (
          <>
            <div className="mt-6 flex justify-end">
              <Link href={`${base}?tab=fleet&boat=new`} scroll={false} className={secondaryButton}>
                <Sailboat className="size-4" aria-hidden /> Add a boat
              </Link>
            </div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
                        {!b.active ? <Badge tone="gray">Out of service</Badge> : !b.published ? <Badge tone="gray">Not on website</Badge> : looksLikeTest(b.name) ? <span title="Rename the boat to show it on the website"><Badge tone="amber">Hidden: name looks like a test</Badge></span> : <Badge tone="green">On website</Badge>}
                      </p>
                      <p className="mt-1 text-sm text-muted">{[b.kind, b.length, b.guests && `${b.guests} guests`].filter(Boolean).join(" · ") || "—"}</p>
                      <p className="mt-2 text-sm text-navy">
                        {usd(b.dayPrice)} a day
                        {b.weekendPrice != null && <span className="text-muted"> · {usd(b.weekendPrice)} weekend</span>}
                        {b.hourPrice != null && <span className="text-muted"> · {usd(b.hourPrice)} an hour</span>}
                        {b.packages.length > 0 && <span className="text-muted"> · {b.packages.map((p) => `${p.hours} h ${usd(p.price)}`).join(", ")}</span>}
                        {b.deposit > 0 && <span className="text-muted"> · deposit {usd(b.deposit)}</span>}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {(() => {
                          const photos = (b.imageId ? 1 : 0) + b.photoIds.length;
                          const mine = reviews.filter((v) => v.boatId === b.id && !v.hidden);
                          const stars = mine.length ? `${(mine.reduce((s, v) => s + v.rating, 0) / mine.length).toFixed(1)} stars from ${mine.length} review${mine.length === 1 ? "" : "s"}` : "No reviews yet";
                          return `${photos ? `${photos} photo${photos === 1 ? "" : "s"}` : "No photo yet"} · ${stars}`;
                        })()}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link href={`${base}?tab=fleet&boat=${b.id}`} scroll={false} className={secondaryButtonSm}>
                          Edit
                        </Link>
                        <CalendarFeed slug={slug} boatId={b.id} boatName={b.name} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ))}

      {tab === "setup" && (
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section className={`${cardClass} h-fit overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h2 className="font-semibold text-navy">Extras</h2>
              <Link href={`${base}?tab=setup&extra=new`} scroll={false} className={`${secondaryButtonSm} gap-1`}>
                <Plus className="size-4" aria-hidden /> Add an extra
              </Link>
            </div>
            {extras.length ? (
              <ul className="divide-y divide-border">
                {extras.map((e) => (
                  <li key={e.id} className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${e.active ? "" : "opacity-60"}`}>
                    <span>
                      <span className="font-medium text-navy">{e.name}</span>
                      <span className="block text-xs text-muted">
                        {usd(e.price)} {e.per === "DAY" ? "a day" : "a booking"} · {!e.active ? "not in use" : e.published ? "on the website" : "desk only"}
                      </span>
                    </span>
                    <Link href={`${base}?tab=setup&extra=${e.id}`} scroll={false} className={secondaryButtonSm}>
                      Edit
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Plus} title="No extras yet" description="Skipper, fuel package, water toys, catering: priced once a booking or each day." />
            )}
          </section>
          <section className={`${cardClass} p-5`}>
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy">
              <Settings2 className="size-4" aria-hidden /> Prices, checklist and agreement
            </h2>
            <SettingsForm companySlug={slug} settings={settings} />
          </section>
        </div>
      )}

      {tab === "calendar" && <RentalCalendar slug={slug} base={base} month={month} boatId={calBoat} boats={active} bookings={bookings} blocks={blocks} today={today} hours={openRules} />}

      {tab === "dock" && <DockToday bookings={bookings} today={today} base={base} />}

      {tab === "reviews" && <RentalReviews slug={slug} base={base} reviews={reviews} boats={boats.map((b) => ({ id: b.id, name: b.name }))} />}

      {tab === "reports" && <Reports base={base} boats={boats} bookings={bookings} today={today} period={search.period} />}

      {search.new && active.length > 0 && (
        <Modal title="New booking" closeHref={closeHref} size="lg">
          <NewBookingForm
            key={crypto.randomUUID()}
            companySlug={slug}
            boats={active}
            customers={customers.map((c) => ({ id: c.id, name: c.name }))}
            extras={extras}
            settings={settings}
            start={newStart}
            boat={search.nb}
            taken={taken}
          />
        </Modal>
      )}
      {hoursDay && (
        <Modal title={`Opening hours on ${new Date(`${hoursDay}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}`} closeHref={closeHref} size="md">
          <DateHoursForm
            key={hoursDay}
            companySlug={slug}
            day={hoursDay}
            current={hoursOn(hoursDay, openRules)}
            usual={hoursOn(hoursDay, { ...openRules, dates: null })}
            special={!!settings.dateHours[hoursDay]}
            closeHref={closeHref}
          />
        </Modal>
      )}

      {search.block && active.length > 0 && (
        <Modal title="Close days" closeHref={base} size="md">
          <BlockForm companySlug={slug} boats={active} start={addDays(today, 1)} />
        </Modal>
      )}
      {editing && (
        <Modal title={editing === "new" ? "Add a boat" : `Edit ${editing.name}`} closeHref={`${base}?tab=fleet`} size="lg">
          <BoatForm key={editing === "new" ? "new" : editing.id} companySlug={slug} boat={editing === "new" ? undefined : editing} />
        </Modal>
      )}
      {editingExtra && (
        <Modal title={editingExtra === "new" ? "Add an extra" : `Edit ${editingExtra.name}`} closeHref={`${base}?tab=setup`} size="md">
          <ExtraForm key={editingExtra === "new" ? "new" : editingExtra.id} companySlug={slug} extra={editingExtra === "new" ? undefined : editingExtra} />
        </Modal>
      )}
    </>
  );
}

const PERIODS = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["365", "Last 12 months"],
] as const;

/** Use and revenue of each boat over a period: days held, share of the period, money booked, payments taken at the desk. */
function Reports({ base, boats, bookings, today, period }: { base: string; boats: { id: string; name: string }[]; bookings: RentalBookingRow[]; today: string; period?: string }) {
  const p = PERIODS.find(([k]) => k === period)?.[0] ?? "30";
  const from = addDays(today, -Number(p) + 1);
  const held = bookings.filter((r) => ["CONFIRMED", "OUT", "RETURNED"].includes(r.status));
  const inPeriod = held.filter((r) => r.start >= from && r.start <= today);
  const rows = boats.map((b) => {
    const started = inPeriod.filter((r) => r.boat.id === b.id);
    return {
      id: b.id,
      name: b.name,
      use: utilisation(
        held.filter((r) => r.boat.id === b.id),
        from,
        today,
      ),
      bookings: started.length,
      revenue: started.reduce((s, r) => s + balance(r).due, 0),
    };
  });
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const count = rows.reduce((s, r) => s + r.bookings, 0);
  const taken = bookings.flatMap((r) => r.payments).filter((x) => x.date >= from && x.date <= today);
  const cash = taken.reduce((s, x) => s + (x.kind === "PAYMENT" && x.method !== "DEPOSIT" ? x.amount : x.kind === "REFUND" ? -x.amount : 0), 0);
  const depositsHeld = bookings.reduce((s, r) => s + balance(r).depositHeld, 0);
  const asked = bookings.filter((r) => r.source === "WEBSITE" && iso(r.createdAt) >= from);
  const won = asked.filter((r) => ["CONFIRMED", "OUT", "RETURNED"].includes(r.status)).length;
  const extras = new Map<string, number>();
  for (const r of inPeriod) for (const e of r.extras) extras.set(e.name, (extras.get(e.name) ?? 0) + e.amount);
  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Period">
        {PERIODS.map(([k, label]) => (
          <Link
            key={k}
            href={`${base}?tab=reports&period=${k}`}
            aria-current={p === k ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${p === k ? "border-brand bg-brand-soft font-medium text-navy" : "border-border text-muted hover:text-navy"}`}
          >
            {label}
          </Link>
        ))}
      </div>
      <MetricStrip
        metrics={[
          { label: "Booked", value: usd(revenue), hint: `${count} rental${count === 1 ? "" : "s"} starting in the period` },
          { label: "Average rental", value: count ? usd(revenue / count) : "—", hint: "rental, extras and charges" },
          { label: "Taken at the desk", value: usd(cash), hint: "payments less refunds" },
          { label: "Website requests", value: String(asked.length), hint: asked.length ? `${Math.round((won / asked.length) * 100)}% became bookings` : "none in the period" },
        ]}
      />
      <section className={`${cardClass} overflow-hidden`}>
        <h2 className="border-b border-border px-4 py-3 font-semibold text-navy">Use of each boat</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-4 py-2 font-medium">Boat</th>
                <th className="px-4 py-2 font-medium">Days used</th>
                <th className="px-4 py-2 text-right font-medium">Rentals</th>
                <th className="px-4 py-2 text-right font-medium">Booked</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <th scope="row" className="px-4 py-2.5 text-left font-medium text-navy">
                    {r.name}
                  </th>
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-3">
                      <span className="h-2 w-40 max-w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(r.use * 100)}%` }} />
                      </span>
                      <span className="tabular text-navy">{(r.use * 100).toFixed(r.use > 0 && r.use < 0.1 ? 1 : 0)}%</span>
                    </span>
                  </td>
                  <td className="tabular px-4 py-2.5 text-right text-navy">{r.bookings}</td>
                  <td className="tabular px-4 py-2.5 text-right text-navy">{usd(r.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border px-4 py-2 text-xs text-muted">
          Days used: share of the last {p} days each boat was confirmed, out or rented (hours count as a share of a 10-hour day). Deposits held now: {usd(depositsHeld)}.
        </p>
      </section>
      {extras.size > 0 && (
        <section className={`${cardClass} overflow-hidden`}>
          <h2 className="border-b border-border px-4 py-3 font-semibold text-navy">Extras sold</h2>
          <ul className="divide-y divide-border text-sm">
            {[...extras]
              .sort((a, b) => b[1] - a[1])
              .map(([name, amount]) => (
                <li key={name} className="flex justify-between px-4 py-2">
                  <span className="text-navy">{name}</span>
                  <span className="tabular text-navy">{usd(amount)}</span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function RentalsPage({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading rentals…</p>}>
      <RentalsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
