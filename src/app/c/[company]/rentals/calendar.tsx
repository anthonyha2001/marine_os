import Link from "next/link";
import { ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import type { RentalBookingRow, RentalData } from "@/lib/data/rentals";
import { RENTAL_STATUS, WEEKDAYS, hm, hoursOn, timeOf, weekdayOf, type OpenRules } from "@/lib/rentals";
import { cardClass, secondaryButton } from "@/components/ui";
import { DayLockButton } from "./day-lock";

// The rental calendar (D-086): a month of one boat or of every boat; close a day or open it again with one click,
// see the bookings of each day, start a booking on a day. Closing is refused where a confirmed booking holds the day.
// D-087: each day shows its opening hours; "Hours" sets other hours on that date only.

type Block = RentalData["blocks"][number];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LIVE = ["REQUESTED", "CONFIRMED", "OUT", "RETURNED"];

const color = (r: RentalBookingRow) => (r.status === "OUT" ? "bg-success" : r.status === "CONFIRMED" ? "bg-brand" : r.status === "RETURNED" ? "bg-slate-400" : "bg-amber-400");

/** One boat on one day for the 14-day board: closed, held all day, or the hours held drawn inside the opening hours. */
export function DayCell({ base, boatId, day, bookings, blocks, open }: { base: string; boatId: string; day: string; bookings: RentalBookingRow[]; blocks: Block[]; open: { from: number; to: number } | null }) {
  const block = blocks.find((k) => (!k.boat || k.boat.id === boatId) && k.start <= day && k.end >= day);
  if (block)
    return (
      <span className="block h-7 rounded bg-slate-300" title={`Closed: ${block.reason}`}>
        <span className="sr-only">Closed: {block.reason}</span>
      </span>
    );
  const on = bookings.filter((x) => x.boat.id === boatId && ["CONFIRMED", "OUT", "REQUESTED"].includes(x.status) && x.start <= day && x.end >= day);
  const whole = on.filter((x) => !timeOf(x));
  const full = whole.find((x) => x.status !== "REQUESTED") ?? whole[0];
  const label = (r: RentalBookingRow) => `${r.number} · ${r.customerName} · ${RENTAL_STATUS[r.status]}${timeOf(r) ? ` · ${hm(timeOf(r)![0])} - ${hm(timeOf(r)![1])}` : ""}`;
  if (full)
    return (
      <Link href={`${base}/${full.id}`} className={`block h-7 rounded ${color(full)} hover:opacity-80`} title={label(full)}>
        <span className="sr-only">{label(full)}</span>
      </Link>
    );
  if (!open && !on.length)
    return (
      <span className="block h-7 rounded bg-[repeating-linear-gradient(135deg,var(--color-surface-2)_0_6px,transparent_6px_12px)]" title="Closed that weekday">
        <span className="sr-only">Closed that weekday</span>
      </span>
    );
  const hours = open ?? { from: 480, to: 1200 };
  const span = Math.max(hours.to - hours.from, 60);
  return (
    <span className="relative block h-7 overflow-hidden rounded bg-surface-2" title={on.length ? on.map(label).join("\n") : "Free"}>
      {on.map((r) => {
        const [a, b] = timeOf(r)!;
        const left = Math.max(0, ((a - hours.from) / span) * 100);
        const width = Math.max(4, ((Math.min(b, hours.to) - Math.max(a, hours.from)) / span) * 100);
        return (
          <Link key={r.id} href={`${base}/${r.id}`} className={`absolute inset-y-0 ${color(r)} hover:opacity-80`} style={{ left: `${left}%`, width: `${width}%` }}>
            <span className="sr-only">{label(r)}</span>
          </Link>
        );
      })}
      {!on.length && <span className="sr-only">Free</span>}
    </span>
  );
}

/** The month calendar. */
export function RentalCalendar({
  slug,
  base,
  month,
  boatId,
  boats,
  bookings,
  blocks,
  today,
  hours,
}: {
  slug: string;
  base: string;
  month: string; // "2026-12"
  boatId: string | null; // null: every boat
  boats: { id: string; name: string }[];
  bookings: RentalBookingRow[];
  blocks: Block[];
  today: string;
  hours: OpenRules;
}) {
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const start = addDays(first, -lead);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const prev = iso(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 2, 1))).slice(0, 7);
  const next = iso(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1))).slice(0, 7);
  const link = (m: string, b: string | null) => `${base}?tab=calendar&month=${m}${b ? `&cb=${b}` : ""}`;
  const boatName = (id: string) => boats.find((b) => b.id === id)?.name ?? "";
  const mine = bookings.filter((r) => LIVE.includes(r.status) && (!boatId || r.boat.id === boatId));
  const rows = cells.slice(35).every((d) => d.slice(0, 7) !== month) ? cells.slice(0, 35) : cells;

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={link(prev, boatId)} className={secondaryButton} aria-label="Previous month">
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
          <h2 className="min-w-36 text-center sm:min-w-44 text-lg font-semibold text-navy">{monthName.format(new Date(`${first}T00:00:00Z`))}</h2>
          <Link href={link(next, boatId)} className={secondaryButton} aria-label="Next month">
            <ChevronRight className="size-4" aria-hidden />
          </Link>
          <Link href={link(today.slice(0, 7), boatId)} className={secondaryButton}>
            This month
          </Link>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Boat">
          {[{ id: null as string | null, name: "Every boat" }, ...boats].map((b) => (
            <Link
              key={b.id ?? "all"}
              href={link(month, b.id)}
              aria-current={boatId === b.id ? "true" : undefined}
              className={`rounded-full border px-3 py-1.5 text-sm ${boatId === b.id ? "border-brand bg-brand-soft font-medium text-navy" : "border-border text-muted hover:text-navy"}`}
            >
              {b.name}
            </Link>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted">
        {boatId ? `${boatName(boatId)}: ` : "Every boat: "}
        <strong className="font-medium text-navy">Close</strong> a day so nobody can book it, <strong className="font-medium text-navy">Open</strong> it again when you change your mind. <strong className="font-medium text-navy">Hours</strong> changes the opening hours of one date; the usual week is in Extras and prices.
        {!boatId && " Closing here closes the business that day, for every boat."}
      </p>

      <div className={`${cardClass} overflow-x-auto`}>
        <div className="grid min-w-[760px] grid-cols-7">
          {WEEK.map((d) => (
            <div key={d} className="border-b border-border px-3 py-2 text-xs font-medium text-muted">
              {d}
            </div>
          ))}
          {rows.map((day) => {
            const inMonth = day.slice(0, 7) === month;
            const past = day < today;
            const closedAll = blocks.find((k) => !k.boat && k.start <= day && k.end >= day);
            const closedBoat = boatId ? blocks.find((k) => k.boat?.id === boatId && k.start <= day && k.end >= day) : undefined;
            const closedSome = !boatId ? blocks.filter((k) => k.boat && k.start <= day && k.end >= day) : [];
            const closed = closedAll ?? closedBoat;
            const list = mine.filter((r) => r.start <= day && r.end >= day);
            const h = hoursOn(day, hours);
            const special = !!hours.dates?.[day];
            const hoursHref = `${link(month, boatId)}&hours=${day}`;
            return (
              <div key={day} className={`flex min-h-32 flex-col gap-1 border-b border-r border-border p-2 ${closed ? "bg-slate-100" : ""} ${inMonth ? "" : "opacity-45"}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className={`tabular text-sm ${day === today ? "flex size-6 items-center justify-center rounded-full bg-brand font-semibold text-white" : "text-navy"}`}>{Number(day.slice(8))}</span>
                  {!past && !closed && h && (
                    <Link href={`${base}?tab=calendar&month=${month}${boatId ? `&cb=${boatId}` : ""}&new=1&start=${day}${boatId ? `&nb=${boatId}` : ""}`} scroll={false} aria-label={`New booking on ${day}`} title="New booking" className="inline-flex size-6 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-navy">
                      <Plus className="size-3.5" aria-hidden />
                    </Link>
                  )}
                </div>
                {!closed && (
                  <p className={`text-[11px] ${special ? "font-medium text-brand" : "text-muted"}`} title={special ? "Hours for this date only" : undefined}>
                    {h ? `${hm(h.from)}-${hm(h.to)}` : `Closed on ${WEEKDAYS[weekdayOf(day)]}s`}
                    {special && <span className="sr-only"> (this date only)</span>}
                  </p>
                )}
                {closed ? (
                  <p className="text-xs font-medium text-slate-600">
                    Closed{closedAll && boatId ? " (every boat)" : ""}
                    <span className="block font-normal text-muted">{closed.reason}</span>
                  </p>
                ) : (
                  <>
                    {closedSome.length > 0 && <p className="text-[11px] text-slate-600">Closed: {closedSome.map((k) => k.boat!.name).join(", ")}</p>}
                    <ul className="space-y-0.5">
                      {list.slice(0, 3).map((r) => {
                        const t = timeOf(r);
                        return (
                          <li key={r.id}>
                            <Link href={`${base}/${r.id}`} className="flex items-center gap-1.5 truncate rounded px-1 py-0.5 text-[11px] text-navy hover:bg-surface-2" title={`${r.number} · ${r.customerName} · ${RENTAL_STATUS[r.status]}`}>
                              <i className={`size-2 shrink-0 rounded-full ${color(r)}`} aria-hidden />
                              <span className="truncate">
                                {t ? `${hm(t[0])}-${hm(t[1])} ` : ""}
                                {boatId ? r.customerName : r.boat.name}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                      {list.length > 3 && <li className="px-1 text-[11px] text-muted">+{list.length - 3} more</li>}
                    </ul>
                  </>
                )}
                {!past && (
                  <div className="mt-auto flex gap-1">
                    {(!closedAll || !boatId) && (h || closed) && (
                      <div className="min-w-0 flex-1">
                        <DayLockButton companySlug={slug} boatId={boatId} day={day} closed={!!closed} label={boatId ? boatName(boatId) : "every boat"} />
                      </div>
                    )}
                    {!closed && (
                      <Link href={hoursHref} scroll={false} aria-label={`Opening hours on ${day}`} title="Opening hours on this date" className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border border-border px-2 text-[11px] text-muted hover:bg-surface-2 hover:text-navy ${h ? "" : "flex-1"}`}>
                        <Clock className="size-3" aria-hidden />
                        {h ? "Hours" : "Open this date"}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-amber-400" /> Request
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-brand" /> Confirmed
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-success" /> Out
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-slate-400" /> Returned
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded bg-slate-200" /> Closed
        </span>
      </p>
    </div>
  );
}
