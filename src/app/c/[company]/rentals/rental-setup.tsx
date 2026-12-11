"use client";

import { useActionState, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { addRentalBlock, saveRentalExtra, saveRentalSettings, type RentalFormState } from "@/lib/actions/rentals";
import type { RentalBoatRow, RentalExtraRow, RentalSettingsData } from "@/lib/data/rentals";
import { WEEKDAYS, hm, minutesOf, type Discount, type Season } from "@/lib/rentals";
import { useFeedback } from "@/components/feedback";
import { useFocusOnShow } from "@/components/use-focus-on-show";
import { FormMessage, Kbd, inputClass, labelClass, primaryButton, secondaryButtonSm } from "@/components/ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button type="submit" disabled={pending} className={`${primaryButton} w-full gap-2`}>
      {pending ? "Saving…" : label}
      <Kbd className="border-white/30 bg-white/10 text-white">Ctrl S</Kbd>
    </button>
  );
}

/** Add or edit an extra rented with a boat. */
export function ExtraForm({ companySlug, extra }: { companySlug: string; extra?: RentalExtraRow }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(saveRentalExtra.bind(null, companySlug, extra?.id ?? null), {});
  const first = useFocusOnShow<HTMLInputElement>();
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <label className={labelClass}>
        Name *
        <input ref={first} name="name" required maxLength={120} defaultValue={extra?.name} placeholder="e.g. Skipper, Fuel package, Paddle board" className={inputClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Price (USD) *
          <input name="price" required inputMode="decimal" defaultValue={extra?.price ?? ""} className={inputClass} />
        </label>
        <label className={labelClass}>
          Charged *
          <select name="per" defaultValue={extra?.per ?? "BOOKING"} className={inputClass}>
            <option value="BOOKING">Once a booking</option>
            <option value="DAY">Each day</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="published" defaultChecked={extra?.published ?? true} className="size-4 accent-brand" /> Offered on the website
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={extra?.active ?? true} className="size-4 accent-brand" /> In use
        </label>
      </div>
      <FormMessage error={state.error} />
      <Submit pending={pending} label={extra ? "Save the extra" : "Add the extra"} />
    </form>
  );
}

/** Block days of a boat: maintenance, owner use, haul-out. */
export function BlockForm({ companySlug, boats, start }: { companySlug: string; boats: RentalBoatRow[]; start: string }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(addRentalBlock.bind(null, companySlug), {});
  const [boatId, setBoatId] = useState(boats[0]?.id ?? "");
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(start);
  const [reason, setReason] = useState("");
  const first = useFocusOnShow<HTMLSelectElement>();
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <label className={labelClass}>
        Boat *
        <select ref={first} name="boatId" value={boatId} onChange={(e) => setBoatId(e.target.value)} className={inputClass}>
          <option value="ALL">Every boat (the business is closed)</option>
          {boats.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          First day *
          <input name="start" type="date" required value={from} onChange={(e) => (setFrom(e.target.value), e.target.value > to && setTo(e.target.value))} className={inputClass} />
        </label>
        <label className={labelClass}>
          Last day *
          <input name="end" type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Why *
        <input name="reason" required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Engine service, Owner's week" className={inputClass} />
      </label>
      <p className="text-xs text-muted">The website shows these days as taken, and no booking can be made on them.</p>
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Close the days" />
    </form>
  );
}

function MonthDay({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [m, d] = value.split("-").map(Number);
  return (
    <span className="flex gap-1">
      <select aria-label={`${label}: month`} value={m} onChange={(e) => onChange(`${pad(Number(e.target.value))}-${pad(d)}`)} className={`${inputClass} w-20`}>
        {MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
      <input aria-label={`${label}: day`} type="number" min={1} max={31} value={d} onChange={(e) => onChange(`${pad(m)}-${pad(Math.max(1, Math.min(31, Number(e.target.value) || 1)))}`)} className={`${inputClass} w-16`} />
    </span>
  );
}

/** Seasons, longer-rental discounts, opening hours, direct booking, fuel price, the pick-up checklist and the agreement terms. */
export function SettingsForm({ companySlug, settings }: { companySlug: string; settings: RentalSettingsData }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(saveRentalSettings.bind(null, companySlug), {});
  const { toast } = useFeedback();
  const [seasons, setSeasons] = useState<Season[]>(settings.seasons);
  const [discounts, setDiscounts] = useState<Discount[]>(settings.discounts);
  const [checklist, setChecklist] = useState<string[]>(settings.checklist);
  const [terms, setTerms] = useState(settings.terms ?? "");
  const [week, setWeek] = useState(settings.weekHours.map((w) => ({ open: w.open, from: hm(w.from), to: hm(w.to) })));
  const [instantBook, setInstantBook] = useState(settings.instantBook);
  const [fuel, setFuel] = useState(String(settings.fuelEighthPrice || ""));
  const [item, setItem] = useState("");
  const [app, setApp] = useState({
    meetingPoint: settings.meetingPoint ?? "",
    mapQuery: settings.mapQuery ?? "",
    cancelRules: settings.cancelRules ?? "",
    whatToBring: settings.whatToBring ?? "",
    signAhead: settings.signAhead,
    askIdPhoto: settings.askIdPhoto,
    reminderHour: String(settings.reminderHour),
    seaSpot: settings.seaLat != null && settings.seaLng != null ? `${settings.seaLat}, ${settings.seaLng}` : "",
  });
  const appText = (k: "meetingPoint" | "mapQuery" | "cancelRules" | "whatToBring") => ({ value: app[k], onChange: (e: { target: { value: string } }) => setApp((a) => ({ ...a, [k]: e.target.value })) });
  useEffect(() => {
    if (state.saved) toast.success("Rental rules saved.");
  }, [state, toast]);
  const openWeek = week.map((w, i) => ({ open: w.open, from: minutesOf(w.from) ?? settings.weekHours[i].from, to: minutesOf(w.to) ?? settings.weekHours[i].to }));
  const setDay = (i: number, v: Partial<(typeof week)[number]>) => setWeek(week.map((x, j) => (j === i ? { ...x, ...v } : x)));
  const payload = JSON.stringify({
    seasons: seasons.map((s) => ({ ...s, percent: Number(s.percent) || 0 })),
    discounts: discounts.map((d) => ({ minDays: Number(d.minDays) || 0, percent: Number(d.percent) || 0 })),
    checklist,
    terms: terms.trim() || null,
    // the usual day (used where no weekday applies): the widest hours of the open days
    openFrom: Math.min(...openWeek.filter((w) => w.open).map((w) => w.from), 1440),
    openTo: Math.max(...openWeek.filter((w) => w.open).map((w) => w.to), 0),
    weekHours: openWeek,
    instantBook,
    fuelEighthPrice: Number(fuel.replace(",", ".")) || 0,
    meetingPoint: app.meetingPoint.trim() || null,
    mapQuery: app.mapQuery.trim() || null,
    cancelRules: app.cancelRules.trim() || null,
    whatToBring: app.whatToBring.trim() || null,
    signAhead: app.signAhead,
    askIdPhoto: app.askIdPhoto,
    reminderHour: Number(app.reminderHour) || 18,
    seaSpot: app.seaSpot.trim() || null,
  });
  const addItem = () => {
    const t = item.trim();
    if (t && !checklist.includes(t)) setChecklist([...checklist, t]);
    setItem("");
  };
  return (
    <form action={formAction} data-save-shortcut className="space-y-6">
      <input type="hidden" name="payload" value={payload} />
      <section>
        <h3 className="font-semibold text-navy">Seasons</h3>
        <p className="text-sm text-muted">Day prices go up (or down) by a percent between two dates, every year.</p>
        <ul className="mt-3 space-y-2">
          {seasons.map((s, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <input aria-label="Season name" value={s.name} maxLength={60} onChange={(e) => setSeasons(seasons.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="e.g. Summer" className={`${inputClass} w-36`} />
              <span className="text-sm text-muted">from</span>
              <MonthDay label="From" value={s.from} onChange={(v) => setSeasons(seasons.map((x, j) => (j === i ? { ...x, from: v } : x)))} />
              <span className="text-sm text-muted">to</span>
              <MonthDay label="To" value={s.to} onChange={(v) => setSeasons(seasons.map((x, j) => (j === i ? { ...x, to: v } : x)))} />
              <input aria-label="Percent" type="number" min={-90} max={500} value={s.percent} onChange={(e) => setSeasons(seasons.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) } : x)))} className={`${inputClass} w-20`} />
              <span className="text-sm text-muted">%</span>
              <button type="button" aria-label={`Remove ${s.name || "season"}`} onClick={() => setSeasons(seasons.filter((_, j) => j !== i))} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:text-danger">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setSeasons([...seasons, { name: "", from: "07-01", to: "08-31", percent: 20 }])} className={`${secondaryButtonSm} mt-2 gap-1`}>
          <Plus className="size-4" aria-hidden /> Add a season
        </button>
      </section>

      <section>
        <h3 className="font-semibold text-navy">Longer rentals</h3>
        <p className="text-sm text-muted">A discount on the rental price from a number of days on. The best one that applies is used.</p>
        <ul className="mt-3 space-y-2">
          {discounts.map((d, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">From</span>
              <input aria-label="Days" type="number" min={2} max={365} value={d.minDays} onChange={(e) => setDiscounts(discounts.map((x, j) => (j === i ? { ...x, minDays: Number(e.target.value) } : x)))} className={`${inputClass} w-20`} />
              <span className="text-muted">days:</span>
              <input aria-label="Percent off" type="number" min={1} max={90} value={d.percent} onChange={(e) => setDiscounts(discounts.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) } : x)))} className={`${inputClass} w-20`} />
              <span className="text-muted">% off</span>
              <button type="button" aria-label="Remove discount" onClick={() => setDiscounts(discounts.filter((_, j) => j !== i))} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:text-danger">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setDiscounts([...discounts, { minDays: 7, percent: 10 }])} className={`${secondaryButtonSm} mt-2 gap-1`}>
          <Plus className="size-4" aria-hidden /> Add a discount
        </button>
      </section>

      <section>
        <h3 className="font-semibold text-navy">Opening hours</h3>
        <p className="text-sm text-muted">
          Each day of the week: open or closed, and the hours boats go out and come back. Pick-up and return happen on open days; rentals by the hour start within these
          hours. To change one date only, use <strong className="font-medium text-navy">Hours</strong> on that day in the Calendar.
        </p>
        <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
          {WEEKDAYS.map((name, i) => (
            <li key={name} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
              <label className="flex w-36 items-center gap-2 font-medium text-navy">
                <input type="checkbox" checked={week[i].open} onChange={(e) => setDay(i, { open: e.target.checked })} className="size-4 accent-brand" />
                {name}
              </label>
              {week[i].open ? (
                <span className="flex items-center gap-2">
                  <input aria-label={`${name} from`} type="time" step={1800} value={week[i].from} onChange={(e) => setDay(i, { from: e.target.value })} className={`${inputClass} w-32`} />
                  <span className="text-muted">to</span>
                  <input aria-label={`${name} to`} type="time" step={1800} value={week[i].to} onChange={(e) => setDay(i, { to: e.target.value })} className={`${inputClass} w-32`} />
                </span>
              ) : (
                <span className="text-muted">Closed</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <label className={labelClass}>
          Fuel, each 1/8 missing (USD)
          <input value={fuel} inputMode="decimal" onChange={(e) => setFuel(e.target.value)} placeholder="Suggested at the return" className={inputClass} />
        </label>
      </section>

      <label className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm">
        <input type="checkbox" checked={instantBook} onChange={(e) => setInstantBook(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
        <span>
          <span className="font-medium text-navy">Customers book directly on the website</span>
          <span className="block text-muted">On: a free boat is booked at once and held for the customer. Off: the website sends a request and you confirm it here.</span>
        </span>
      </label>

      <section>
        <h3 className="font-semibold text-navy">Pick-up and return checklist</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {checklist.map((c) => (
            <li key={c} className="flex items-center gap-1 rounded-full bg-surface-2 py-1 pl-3 pr-1 text-sm text-navy">
              {c}
              <button type="button" aria-label={`Remove ${c}`} onClick={() => setChecklist(checklist.filter((x) => x !== c))} className="inline-flex size-6 items-center justify-center rounded-full text-muted hover:text-danger">
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input
            aria-label="New checklist item"
            value={item}
            maxLength={120}
            onChange={(e) => setItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder="e.g. Life jackets for every guest"
            className={inputClass}
          />
          <button type="button" onClick={addItem} className={`${secondaryButtonSm} shrink-0 gap-1`}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-border p-4">
        <div>
          <h3 className="font-semibold text-navy">Customer app</h3>
          <p className="text-sm text-muted">What customers see with their trip. Anything left empty is not shown. Customers who turned on notifications get a reminder the evening before.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Meeting point (where to come on the day)
            <textarea {...appText("meetingPoint")} rows={3} maxLength={1000} placeholder="Marina, dock, what to look for" className={inputClass} />
          </label>
          <label className={labelClass}>
            Address for the Directions button
            <input {...appText("mapQuery")} maxLength={300} placeholder="Name or address as you would type it in Google Maps" className={inputClass} />
          </label>
          <label className={labelClass}>
            Sea forecast spot
            <input value={app.seaSpot} onChange={(e) => setApp((a) => ({ ...a, seaSpot: e.target.value }))} maxLength={60} placeholder="e.g. 33.8938, 35.5018" inputMode="decimal" className={inputClass} />
            <span className="mt-1 block text-xs font-normal text-muted">
              Where the boats go out. In Google Maps, right-click the spot and click the numbers to copy them. Then the boat pages and trips show the wind, waves and sky for the next 7 days (Open-Meteo). Empty: no forecast.
            </span>
          </label>
          <label className={labelClass}>
            Change and cancel rules
            <textarea {...appText("cancelRules")} rows={4} maxLength={4000} className={inputClass} />
          </label>
          <label className={labelClass}>
            What to bring
            <textarea {...appText("whatToBring")} rows={4} maxLength={2000} className={inputClass} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={app.signAhead} onChange={(e) => setApp((a) => ({ ...a, signAhead: e.target.checked }))} className="mt-0.5 size-4 accent-brand" />
            <span>
              <span className="font-medium text-navy">Customers may sign the agreement in the app</span>
              <span className="block text-muted">At check-in, up to three days before. You still check the boat with them at pick-up.</span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={app.askIdPhoto} onChange={(e) => setApp((a) => ({ ...a, askIdPhoto: e.target.checked }))} className="mt-0.5 size-4 accent-brand" />
            <span>
              <span className="font-medium text-navy">Ask for a photo of an ID at check-in</span>
              <span className="block text-muted">Kept private: only staff who open rentals can see it.</span>
            </span>
          </label>
        </div>
      </section>

      <label className={labelClass}>
        Agreement terms (one per line; empty: standard terms)
        <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={6} maxLength={8000} className={inputClass} />
      </label>

      <FormMessage error={state.error} />
      <Submit pending={pending} label="Save the rental rules" />
    </form>
  );
}
