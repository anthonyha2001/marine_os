"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Eraser, Trash2, XCircle } from "lucide-react";
import {
  addRentalCharge,
  addRentalPayment,
  closeRental,
  confirmRental,
  createRentalBooking,
  invoiceRental,
  removeRentalBlock,
  removeRentalCharge,
  removeRentalPayment,
  rentalOut,
  rentalReturned,
  saveRentalBoat,
  type RentalFormState,
} from "@/lib/actions/rentals";
import type { RentalBoatRow, RentalExtraRow, RentalSettingsData } from "@/lib/data/rentals";
import { FUEL_LEVELS, CHARGE_KIND, PAYMENT_KIND, PAYMENT_METHOD, SLOTS, quote, rentalDays, type Slot, rentalUsd } from "@/lib/rentals";
import { useFeedback } from "@/components/feedback";
import { useFocusOnShow } from "@/components/use-focus-on-show";
import { FormMessage, Kbd, inputClass, labelClass, primaryButton, secondaryButton } from "@/components/ui";
import { ImagePicker } from "../marketing/website/editor";

const usd = rentalUsd;

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button type="submit" disabled={pending} className={`${primaryButton} w-full gap-2`}>
      {pending ? "Saving…" : label}
      <Kbd className="border-white/30 bg-white/10 text-white">Ctrl S</Kbd>
    </button>
  );
}

/** Add or edit a boat of the rental fleet. */
export function BoatForm({ companySlug, boat }: { companySlug: string; boat?: RentalBoatRow }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(saveRentalBoat.bind(null, companySlug, boat?.id ?? null), {});
  const first = useFocusOnShow<HTMLInputElement>();
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Name *
          <input ref={first} name="name" required maxLength={120} defaultValue={boat?.name} className={inputClass} />
        </label>
        <label className={labelClass}>
          Kind
          <input name="kind" maxLength={80} defaultValue={boat?.kind ?? ""} placeholder="e.g. Motor yacht, Speedboat" className={inputClass} />
        </label>
        <label className={labelClass}>
          Length
          <input name="length" maxLength={40} defaultValue={boat?.length ?? ""} placeholder="e.g. 12 m" className={inputClass} />
        </label>
        <label className={labelClass}>
          Guests
          <input name="guests" type="number" min={1} max={999} defaultValue={boat?.guests ?? ""} className={inputClass} />
        </label>
        <label className={labelClass}>
          Price for one day (USD) *
          <input name="dayPrice" required inputMode="decimal" defaultValue={boat?.dayPrice ?? ""} className={inputClass} />
        </label>
        <label className={labelClass}>
          Weekend day price (USD)
          <input name="weekendPrice" inputMode="decimal" defaultValue={boat?.weekendPrice ?? ""} placeholder="Empty: same as a weekday" className={inputClass} />
        </label>
        <label className={labelClass}>
          Half-day price (USD)
          <input name="halfDayPrice" inputMode="decimal" defaultValue={boat?.halfDayPrice ?? ""} placeholder="Empty: full days only" className={inputClass} />
        </label>
        <label className={labelClass}>
          Deposit (USD)
          <input name="deposit" inputMode="decimal" defaultValue={boat?.deposit ?? 0} className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Description (shown on the website)
        <textarea name="description" rows={3} maxLength={2000} defaultValue={boat?.description ?? ""} className={inputClass} />
      </label>
      <ImagePicker companySlug={companySlug} name="imageId" initial={boat?.imageId ?? null} label="Photo" aspect="aspect-[16/10]" />
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="published" defaultChecked={boat?.published ?? true} className="size-4 accent-brand" /> Show on the website
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={boat?.active ?? true} className="size-4 accent-brand" /> In service (can be booked)
        </label>
      </div>
      <FormMessage error={state.error} />
      <Submit pending={pending} label={boat ? "Save the boat" : "Add the boat"} />
    </form>
  );
}

/** The price lines of a quote, as a small receipt. */
export function QuoteBox({ q, deposit }: { q: ReturnType<typeof quote>; deposit: number }) {
  return (
    <div className="rounded-lg bg-surface-2 px-4 py-3 text-sm text-navy">
      <ul className="space-y-1">
        {q.lines.map((l) => (
          <li key={l.label} className="flex justify-between gap-4">
            <span>{l.label}</span>
            <span className="tabular">{usd(l.amount)}</span>
          </li>
        ))}
        {q.extras.map((e) => (
          <li key={e.name} className="flex justify-between gap-4">
            <span>
              {e.name}
              {e.per === "DAY" ? `, ${e.quantity > 1 ? `${e.quantity} × ` : ""}${usd(e.price)} a day` : e.quantity > 1 ? ` × ${e.quantity}` : ""}
            </span>
            <span className="tabular">{usd(e.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between gap-4 border-t border-border pt-2 font-semibold">
        <span>Total</span>
        <span className="tabular">{usd(q.total)}</span>
      </p>
      {deposit > 0 && <p className="mt-1 text-xs text-muted">Security deposit at pick-up: {usd(deposit)} (given back after the return)</p>}
    </div>
  );
}

/** A booking taken by phone or at the desk, priced with the company's rules as it is typed. */
export function NewBookingForm({
  companySlug,
  boats,
  customers,
  extras,
  settings,
  start,
}: {
  companySlug: string;
  boats: RentalBoatRow[];
  customers: { id: string; name: string }[];
  extras: RentalExtraRow[];
  settings: RentalSettingsData;
  start: string;
}) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(createRentalBooking.bind(null, companySlug), {});
  const [customerId, setCustomerId] = useState("");
  const [boatId, setBoatId] = useState(boats[0]?.id ?? "");
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(start);
  const [slot, setSlot] = useState<Slot>("DAY");
  const [qty, setQty] = useState<Record<string, number>>({});
  // Controlled so a refused booking (a clash) keeps what was typed.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const boat = boats.find((b) => b.id === boatId);
  const days = rentalDays(from, to);
  const halfOk = days === 1 && boat?.halfDayPrice != null;
  const first = useFocusOnShow<HTMLSelectElement>();
  const live = extras.filter((e) => e.active);
  const q =
    boat && days > 0
      ? quote({
          start: from,
          end: to,
          slot: halfOk ? slot : "DAY",
          boat,
          seasons: settings.seasons,
          discounts: settings.discounts,
          extras: live.map((e) => ({ id: e.id, name: e.name, price: e.price, per: e.per, quantity: qty[e.id] ?? 0 })),
        })
      : null;
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Boat *
          <select ref={first} name="boatId" value={boatId} onChange={(e) => setBoatId(e.target.value)} className={inputClass}>
            {boats.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {usd(b.dayPrice)} a day
                {b.halfDayPrice != null ? ` · ${usd(b.halfDayPrice)} a half day` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          First day *
          <input name="start" type="date" required value={from} onChange={(e) => (setFrom(e.target.value), e.target.value > to && setTo(e.target.value))} className={inputClass} />
        </label>
        <label className={labelClass}>
          Last day *
          <input name="end" type="date" required value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </label>
        {halfOk && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium text-navy">Time</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SLOTS) as Slot[]).map((k) => (
                <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${slot === k ? "border-brand bg-brand-soft text-navy" : "border-border text-muted"}`}>
                  <input type="radio" name="slot" value={k} checked={slot === k} onChange={() => setSlot(k)} className="accent-brand" />
                  {SLOTS[k]}
                  {k !== "DAY" && <span className="text-xs">{k === "AM" ? settings.morning : settings.afternoon}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className={labelClass}>
          Customer *
          <select name="customerId" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
            <option value="">— Not saved: type the name —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {!customerId && (
          <label className={labelClass}>
            Customer name *
            <input name="customerName" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </label>
        )}
        <label className={labelClass}>
          Phone
          <input name="phone" type="tel" maxLength={60} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Email
          <input name="email" type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </label>
      </div>
      {live.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-navy">Extras</legend>
          <ul className="grid gap-2 sm:grid-cols-2">
            {live.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                <span>
                  {e.name}
                  <span className="block text-xs text-muted">
                    {usd(e.price)} {e.per === "DAY" ? "a day" : "a booking"}
                  </span>
                </span>
                <input
                  name={`extra:${e.id}`}
                  type="number"
                  min={0}
                  max={99}
                  value={qty[e.id] ?? 0}
                  onChange={(ev) => setQty({ ...qty, [e.id]: Math.max(0, Math.min(99, Number(ev.target.value) || 0)) })}
                  aria-label={`${e.name}: how many`}
                  className={`${inputClass} w-16 text-center`}
                />
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <label className={labelClass}>
        Note for the team
        <input name="staffNote" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. pick-up at Jounieh marina" className={inputClass} />
      </label>
      {q && boat && <QuoteBox q={q} deposit={boat.deposit} />}
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Book the boat" />
    </form>
  );
}

/** A canvas the customer signs on with a finger, a pen or the mouse. Gives a PNG data URL (empty until signed). */
function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const c = ref.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const g = c.getContext("2d")!;
    g.scale(ratio, ratio);
    g.lineWidth = 2;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#0b1f3a";
  }, []);
  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const clear = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setSigned(false);
    onChange("");
  };
  return (
    <div>
      <canvas
        ref={ref}
        aria-label="Customer signature: sign here"
        className="h-36 w-full touch-none rounded-lg border border-dashed border-border bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const g = e.currentTarget.getContext("2d")!;
          const [x, y] = at(e);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 0.1, y + 0.1);
          g.stroke();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const g = e.currentTarget.getContext("2d")!;
          const [x, y] = at(e);
          g.lineTo(x, y);
          g.stroke();
        }}
        onPointerUp={(e) => {
          if (!drawing.current) return;
          drawing.current = false;
          setSigned(true);
          onChange(e.currentTarget.toDataURL("image/png"));
        }}
      />
      <p className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>{signed ? "Signed" : "The customer signs here to accept the agreement and the check."}</span>
        {signed && (
          <button type="button" onClick={clear} className="inline-flex items-center gap-1 font-medium text-navy hover:underline">
            <Eraser className="size-3.5" aria-hidden /> Clear
          </button>
        )}
      </p>
    </div>
  );
}

function FuelAndHours({ fuel, setFuel, hoursLabel, minHours }: { fuel: string; setFuel: (v: string) => void; hoursLabel: string; minHours?: number | null }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className={labelClass}>
        Fuel level *
        <select name="fuel" required value={fuel} onChange={(e) => setFuel(e.target.value)} className={inputClass}>
          <option value="">Choose</option>
          {FUEL_LEVELS.map((l, i) => (
            <option key={l} value={i}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        {hoursLabel}
        <input name="hours" inputMode="decimal" min={minHours ?? 0} placeholder={minHours != null ? `${minHours} at pick-up` : "e.g. 412.5"} className={inputClass} />
      </label>
    </div>
  );
}

function Checklist({ items, label }: { items: string[]; label: string }) {
  if (!items.length) return null;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-navy">{label}</legend>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="check" value={item} className="size-4 accent-brand" /> {item}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** Pick-up: fuel, engine hours, the checklist, the customer's signature, the deposit. */
export function OutForm({ companySlug, bookingId, checklist, deposit, depositHeld, customerName }: { companySlug: string; bookingId: string; checklist: string[]; deposit: number; depositHeld: number; customerName: string }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(rentalOut.bind(null, companySlug, bookingId), {});
  const [fuel, setFuel] = useState("8");
  const [signature, setSignature] = useState("");
  const [signedBy, setSignedBy] = useState(customerName);
  const owed = Math.max(deposit - depositHeld, 0);
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <FuelAndHours fuel={fuel} setFuel={setFuel} hoursLabel="Engine hours" />
      <Checklist items={checklist} label="Checked before leaving" />
      <label className={labelClass}>
        Notes
        <textarea name="note" rows={2} maxLength={2000} placeholder="Scratches already there, equipment on board…" className={inputClass} />
      </label>
      {owed > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Deposit taken now (USD)
            <input name="depositAmount" inputMode="decimal" defaultValue={owed} className={inputClass} />
          </label>
          <label className={labelClass}>
            Paid by
            <select name="depositMethod" defaultValue="CASH" className={inputClass}>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="TRANSFER">Bank transfer</option>
            </select>
          </label>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-sm font-medium text-navy">Customer signature</p>
        <SignaturePad onChange={setSignature} />
        <input type="hidden" name="signature" value={signature} />
      </div>
      {signature && (
        <label className={labelClass}>
          Signed by *
          <input name="signedBy" required maxLength={120} value={signedBy} onChange={(e) => setSignedBy(e.target.value)} className={inputClass} />
        </label>
      )}
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Boat goes out" />
    </form>
  );
}

/** Return: fuel, engine hours, the checklist and what to charge (suggested from the fuel and the late days). */
export function BackForm({
  companySlug,
  bookingId,
  checklist,
  outFuel,
  outHours,
  fuelEighthPrice,
  lateSuggested,
  lateDays,
}: {
  companySlug: string;
  bookingId: string;
  checklist: string[];
  outFuel: number | null;
  outHours: number | null;
  fuelEighthPrice: number;
  lateSuggested: number;
  lateDays: number;
}) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(rentalReturned.bind(null, companySlug, bookingId), {});
  const [fuel, setFuel] = useState("");
  const missing = outFuel !== null && fuel !== "" ? Math.max(outFuel - Number(fuel), 0) : 0;
  // suggested from the fuel missing until the user types an amount
  const [typed, setTyped] = useState<string | null>(null);
  const fuelCharge = typed ?? (missing && fuelEighthPrice ? String(missing * fuelEighthPrice) : "");
  const setFuelCharge = setTyped;
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <FuelAndHours fuel={fuel} setFuel={(v) => (setFuel(v), setTyped(null))} hoursLabel="Engine hours" minHours={outHours} />
      {outFuel !== null && fuel !== "" && (
        <p className="text-xs text-muted">
          Out with {FUEL_LEVELS[outFuel]}, back with {FUEL_LEVELS[Number(fuel)]}
          {missing > 0 ? `: ${missing}/8 missing.` : "."}
        </p>
      )}
      <Checklist items={checklist} label="Checked at the return" />
      <label className={labelClass}>
        Notes
        <textarea name="note" rows={2} maxLength={2000} placeholder="Condition, equipment back, anything to repair" className={inputClass} />
      </label>
      <fieldset className="rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-medium text-navy">Charges (leave empty for none)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            Fuel (USD)
            <input name="fuelCharge" inputMode="decimal" value={fuelCharge} onChange={(e) => setFuelCharge(e.target.value)} className={inputClass} />
          </label>
          <label className={labelClass}>
            Late return (USD){lateDays > 0 && <span className="text-xs font-normal text-danger"> {lateDays} day{lateDays === 1 ? "" : "s"} late</span>}
            <input name="lateCharge" inputMode="decimal" defaultValue={lateSuggested || ""} className={inputClass} />
          </label>
          <label className={labelClass}>
            Damage (USD)
            <input name="damageCharge" inputMode="decimal" className={inputClass} />
          </label>
          <label className={labelClass}>
            Damage found
            <input name="damageNote" maxLength={300} placeholder="e.g. propeller bent" className={inputClass} />
          </label>
          <label className={labelClass}>
            Cleaning (USD)
            <input name="cleaningCharge" inputMode="decimal" className={inputClass} />
          </label>
        </div>
      </fieldset>
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Boat is back" />
    </form>
  );
}

/** Money at the desk: payment, refund, deposit taken or given back. */
export function PaymentForm({ companySlug, bookingId, today, left, depositHeld, deposit }: { companySlug: string; bookingId: string; today: string; left: number; depositHeld: number; deposit: number }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(addRentalPayment.bind(null, companySlug, bookingId), {});
  const [kind, setKind] = useState<keyof typeof PAYMENT_KIND>(left > 0 ? "PAYMENT" : depositHeld > 0 ? "DEPOSIT_BACK" : "DEPOSIT");
  const [method, setMethod] = useState<keyof typeof PAYMENT_METHOD>("CASH");
  const suggested = kind === "PAYMENT" ? (method === "DEPOSIT" ? Math.min(left, depositHeld) : left) : kind === "DEPOSIT_BACK" ? depositHeld : kind === "DEPOSIT" ? Math.max(deposit - depositHeld, 0) : 0;
  // suggested from what is owed or held until the user types an amount
  const [typed, setTyped] = useState<string | null>(null);
  const amount = typed ?? String(Math.max(suggested, 0) || "");
  const setAmount = setTyped;
  const router = useRouter();
  useEffect(() => {
    if (state.saved) router.replace(window.location.pathname, { scroll: false });
  }, [state, router]);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          What *
          <select name="kind" value={kind} onChange={(e) => {
              setKind(e.target.value as keyof typeof PAYMENT_KIND);
              if (method === "DEPOSIT") setMethod("CASH");
              setTyped(null);
            }} className={inputClass}>
            {(Object.keys(PAYMENT_KIND) as (keyof typeof PAYMENT_KIND)[]).map((k) => (
              <option key={k} value={k}>
                {PAYMENT_KIND[k]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          How *
          <select name="method" value={method} onChange={(e) => (setMethod(e.target.value as keyof typeof PAYMENT_METHOD), setTyped(null))} className={inputClass}>
            {(Object.keys(PAYMENT_METHOD) as (keyof typeof PAYMENT_METHOD)[])
              .filter((m) => m !== "DEPOSIT" || (kind === "PAYMENT" && depositHeld > 0))
              .map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD[m]}
                </option>
              ))}
          </select>
        </label>
        <label className={labelClass}>
          Amount (USD) *
          <input name="amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Date *
          <input name="date" type="date" required defaultValue={today} max={today} className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Note
        <input name="note" maxLength={300} className={inputClass} />
      </label>
      <p className="text-xs text-muted">Kept on the booking for the desk. To put the money in the books, make the invoice and take the payment on it in Finance.</p>
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

/** A charge added after the return (or any time before the invoice). */
export function ChargeForm({ companySlug, bookingId }: { companySlug: string; bookingId: string }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(addRentalCharge.bind(null, companySlug, bookingId), {});
  const router = useRouter();
  const [kind, setKind] = useState<keyof typeof CHARGE_KIND>("DAMAGE");
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (state.saved) router.replace(window.location.pathname, { scroll: false });
  }, [state, router]);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Kind *
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as keyof typeof CHARGE_KIND)} className={inputClass}>
            {(Object.keys(CHARGE_KIND) as (keyof typeof CHARGE_KIND)[]).map((k) => (
              <option key={k} value={k}>
                {CHARGE_KIND[k]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Amount (USD) *
          <input name="amount" required inputMode="decimal" className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Description *
        <input name="label" required maxLength={200} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === "DAMAGE" ? "e.g. Damage: cracked windscreen" : CHARGE_KIND[kind]} className={inputClass} />
      </label>
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? "Saving…" : "Add the charge"}
      </button>
    </form>
  );
}

/** Make the invoice of a booking, with or without VAT, then open it. */
export function InvoiceForm({ companySlug, bookingId, total }: { companySlug: string; bookingId: string; total: number }) {
  const [pending, startTransition] = useTransition();
  const [vat, setVat] = useState(true);
  const [error, setError] = useState<string>();
  const router = useRouter();
  return (
    <div className="space-y-4">
      <p className="text-sm text-navy">
        One sales invoice with the rental, the extras and the charges ({usd(total)} before VAT). It is numbered and posted to the books like any invoice; take the payment on it in Finance.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} className="size-4 accent-brand" /> Add VAT (11%)
      </label>
      <FormMessage error={error} />
      <button
        type="button"
        disabled={pending}
        className={`${primaryButton} w-full`}
        onClick={() =>
          startTransition(async () => {
            const res = await invoiceRental(companySlug, bookingId, vat);
            if (res.error) setError(res.error);
            else router.push(`/c/${companySlug}/invoices/${res.id}`);
          })
        }
      >
        {pending ? "Making the invoice…" : "Make the invoice"}
      </button>
    </div>
  );
}

/** Confirm, decline and cancel on one booking. */
export function BookingActions({ companySlug, id, status, label, compact = false }: { companySlug: string; id: string; status: string; label: string; compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  const { confirm, toast } = useFeedback();
  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    startTransition(async () => {
      const res = await fn();
      if (res.error) toast.error(res.error);
      else toast.success(ok);
    });
  const btn = compact ? "inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-navy" : `${secondaryButton} gap-1.5`;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {status === "REQUESTED" && (
        <>
          <button type="button" disabled={pending} title="Confirm" aria-label={`Confirm ${label}`} className={`${btn} hover:text-success`} onClick={() => run(() => confirmRental(companySlug, id), "Confirmed: the boat is held for these days.")}>
            <CheckCircle2 className="size-4" aria-hidden />
            {!compact && "Confirm"}
          </button>
          <button
            type="button"
            disabled={pending}
            title="Decline"
            aria-label={`Decline ${label}`}
            className={`${btn} hover:text-danger`}
            onClick={async () => {
              if (await confirm({ title: `Decline ${label}?`, message: "Call the customer to offer other dates or another boat.", confirmLabel: "Decline", tone: "danger" })) run(() => closeRental(companySlug, id, "decline"), "Declined.");
            }}
          >
            <XCircle className="size-4" aria-hidden />
            {!compact && "Decline"}
          </button>
        </>
      )}
      {status === "CONFIRMED" && (
        <button
          type="button"
          disabled={pending}
          title="Cancel the booking"
          aria-label={`Cancel ${label}`}
          className={`${btn} hover:text-danger`}
          onClick={async () => {
            if (await confirm({ title: `Cancel ${label}?`, message: "The days become free again for other customers. Payments taken stay on the booking: give them back with a refund.", confirmLabel: "Cancel booking", tone: "danger" }))
              run(() => closeRental(companySlug, id, "cancel"), "Cancelled.");
          }}
        >
          <Ban className="size-4" aria-hidden />
          {!compact && "Cancel booking"}
        </button>
      )}
    </span>
  );
}

/** Remove a payment, a charge or a blocked period, after asking. */
export function RemoveButton({ companySlug, id, what, label }: { companySlug: string; id: string; what: "payment" | "charge" | "block"; label: string }) {
  const [pending, startTransition] = useTransition();
  const { confirm, toast } = useFeedback();
  const fn = what === "payment" ? removeRentalPayment : what === "charge" ? removeRentalCharge : removeRentalBlock;
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ${label}`}
      title="Remove"
      className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-danger"
      onClick={async () => {
        if (!(await confirm({ title: `Remove ${label}?`, message: what === "block" ? "The days become bookable again." : "Use this for a mistake only.", confirmLabel: "Remove", tone: "danger" }))) return;
        startTransition(async () => {
          const res = await fn(companySlug, id);
          if (res.error) toast.error(res.error);
          else toast.success("Removed.");
        });
      }}
    >
      <Trash2 className="size-4" aria-hidden />
    </button>
  );
}
