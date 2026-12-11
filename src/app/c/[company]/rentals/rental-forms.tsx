"use client";

import { useActionState, useState, useTransition } from "react";
import { Ban, CheckCircle2, XCircle } from "lucide-react";
import { closeRental, confirmRental, createRentalBooking, rentalOut, rentalReturned, saveRentalBoat, setDepositReceived, type RentalFormState } from "@/lib/actions/rentals";
import type { RentalBoatRow } from "@/lib/data/rentals";
import { rentalDays, rentalTotal } from "@/lib/rentals";
import { useFeedback } from "@/components/feedback";
import { useFocusOnShow } from "@/components/use-focus-on-show";
import { FormMessage, Kbd, inputClass, labelClass, primaryButton } from "@/components/ui";
import { ImagePicker } from "../marketing/website/editor";

const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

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

/** A booking taken by phone or at the desk. */
export function NewBookingForm({ companySlug, boats, customers, start }: { companySlug: string; boats: RentalBoatRow[]; customers: { id: string; name: string }[]; start: string }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(createRentalBooking.bind(null, companySlug), {});
  const [customerId, setCustomerId] = useState("");
  const [boatId, setBoatId] = useState(boats[0]?.id ?? "");
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(start);
  // Controlled so a refused booking (a clash) keeps what was typed.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const boat = boats.find((b) => b.id === boatId);
  const days = rentalDays(from, to);
  const first = useFocusOnShow<HTMLSelectElement>();
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Boat *
          <select ref={first} name="boatId" value={boatId} onChange={(e) => setBoatId(e.target.value)} className={inputClass}>
            {boats.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {usd(b.dayPrice)} a day
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          First day *
          <input name="start" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Last day *
          <input name="end" type="date" required value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </label>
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
          <input name="phone" maxLength={60} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Note for the team
        <input name="staffNote" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. skipper needed, pick-up at Jounieh" className={inputClass} />
      </label>
      {boat && days > 0 && (
        <p className="rounded-lg bg-surface-2 px-4 py-3 text-sm text-navy">
          {days} day{days === 1 ? "" : "s"} × {usd(boat.dayPrice)} = <strong>{usd(rentalTotal(days, boat.dayPrice))}</strong>
          {boat.deposit > 0 && <span className="text-muted"> · deposit {usd(boat.deposit)}</span>}
        </p>
      )}
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Book the boat" />
    </form>
  );
}

/** Pick-up or return check: what was seen, then the boat goes out or comes back. */
export function CheckForm({ companySlug, bookingId, kind, deposit, depositReceived }: { companySlug: string; bookingId: string; kind: "out" | "back"; deposit: number; depositReceived: boolean }) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>((kind === "out" ? rentalOut : rentalReturned).bind(null, companySlug, bookingId), {});
  const first = useFocusOnShow<HTMLTextAreaElement>();
  return (
    <form action={formAction} data-save-shortcut className="space-y-4">
      <label className={labelClass}>
        {kind === "out" ? "Pick-up check *" : "Return check *"}
        <textarea
          ref={first}
          name="note"
          required
          rows={4}
          maxLength={2000}
          placeholder={kind === "out" ? "Fuel level, hull and engine condition, equipment on board (life jackets, anchor…)" : "Fuel level, damage found or none, equipment back"}
          className={inputClass}
        />
      </label>
      {kind === "out" && deposit > 0 && !depositReceived && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="depositReceived" className="size-4 accent-brand" /> Deposit of {usd(deposit)} received
        </label>
      )}
      <FormMessage error={state.error} />
      <Submit pending={pending} label={kind === "out" ? "Boat goes out" : "Boat is back"} />
    </form>
  );
}

/** Confirm, decline, cancel and the deposit tick, on one booking row. */
export function BookingActions({ companySlug, id, status, label, deposit, depositReceived }: { companySlug: string; id: string; status: string; label: string; deposit: number; depositReceived: boolean }) {
  const [pending, startTransition] = useTransition();
  const { confirm, toast } = useFeedback();
  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    startTransition(async () => {
      const res = await fn();
      if (res.error) toast.error(res.error);
      else toast.success(ok);
    });
  const btn = "inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-navy";
  return (
    <span className="inline-flex items-center gap-1">
      {deposit > 0 && (status === "CONFIRMED" || status === "OUT" || status === "RETURNED") && (
        <label className="mr-1 flex items-center gap-1.5 text-xs text-muted" title="Deposit received">
          <input type="checkbox" checked={depositReceived} disabled={pending} onChange={(e) => run(() => setDepositReceived(companySlug, id, e.target.checked), e.target.checked ? "Deposit received." : "Deposit marked as not received.")} className="size-3.5 accent-brand" />
          Deposit
        </label>
      )}
      {status === "REQUESTED" && (
        <>
          <button type="button" disabled={pending} title="Confirm" aria-label={`Confirm ${label}`} className={`${btn} hover:text-success`} onClick={() => run(() => confirmRental(companySlug, id), "Confirmed: the boat is held for these days.")}>
            <CheckCircle2 className="size-4" aria-hidden />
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
          </button>
        </>
      )}
      {status === "CONFIRMED" && (
        <button
          type="button"
          disabled={pending}
          title="Cancel"
          aria-label={`Cancel ${label}`}
          className={`${btn} hover:text-danger`}
          onClick={async () => {
            if (await confirm({ title: `Cancel ${label}?`, message: "The days become free again for other customers.", confirmLabel: "Cancel booking", tone: "danger" })) run(() => closeRental(companySlug, id, "cancel"), "Cancelled.");
          }}
        >
          <Ban className="size-4" aria-hidden />
        </button>
      )}
    </span>
  );
}
