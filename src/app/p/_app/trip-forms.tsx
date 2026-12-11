"use client";

import { useActionState, useEffect, useState } from "react";
import { askTripChange, checkInTrip, removePushSubscription, reviewTrip, savePushSubscription, type TripState } from "@/lib/actions/customer-trips";
import { REVIEW_PARTS } from "@/lib/rental-reviews";
import { SignaturePad } from "../../c/[company]/rentals/rental-forms";
import type { AppInterface } from "@/lib/app-interface";
import { FormMessage, inputClass, labelClass, primaryButton, secondaryButton } from "@/components/ui";
import { Propeller } from "./motion";

// Trip forms of the customer app (D-091).

/** A phone photo made smaller before it is sent (long side 1600 px, JPEG), so check-in stays quick. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export function CheckInForm({ token, bookingId, signAhead, askIdPhoto, hasPhotos, defaults }: { token: string; bookingId: string; signAhead: boolean; askIdPhoto: boolean; hasPhotos: boolean; defaults: { guests: number | null; dayContact: string | null } }) {
  const [signature, setSignature] = useState("");
  const [state, action, pending] = useActionState<TripState, FormData>(async (prev, fd) => {
    const photos = fd.getAll("idPhoto").filter((f): f is File => f instanceof File && f.size > 0);
    fd.delete("idPhoto");
    for (const f of photos) fd.append("idPhoto", await shrink(f));
    if (signature) fd.set("signature", signature);
    return checkInTrip(token, bookingId, prev, fd);
  }, {});
  if (state.done)
    return (
      <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
        Checked in. See you at the dock.
      </p>
    );
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <label className={labelClass}>
          People on board *
          <input name="guests" type="number" min={1} max={60} required defaultValue={defaults.guests ?? undefined} inputMode="numeric" className={`${inputClass} mt-1.5 h-11`} />
        </label>
        <label className={labelClass}>
          Who we call on the day, and their number *
          <input name="dayContact" required maxLength={200} defaultValue={defaults.dayContact ?? undefined} className={`${inputClass} mt-1.5 h-11`} />
        </label>
      </div>
      {askIdPhoto && (
        <label className={labelClass}>
          Photo of an ID (passport or identity card) {hasPhotos ? <span className="font-normal text-muted">(already sent; add again to replace)</span> : "*"}
          <input name="idPhoto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple className="mt-1.5 block w-full text-sm" />
          <span className="mt-1 block text-xs font-normal text-muted">Front and back, two photos at most. Only our rentals desk can see them.</span>
        </label>
      )}
      {signAhead && (
        <div>
          <p className={labelClass}>Sign the rental agreement now (optional: you can also sign at the dock)</p>
          <div className="mt-1.5">
            <SignaturePad onChange={setSignature} />
          </div>
          {signature && (
            <label className={`${labelClass} mt-3`}>
              Name of the person signing *
              <input name="signedBy" required maxLength={120} className={`${inputClass} mt-1.5 h-11`} />
            </label>
          )}
        </div>
      )}
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${primaryButton} mo-press h-11 w-full sm:w-auto`}>
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Propeller size={18} /> Checking in
          </span>
        ) : (
          "Check in"
        )}
      </button>
    </form>
  );
}

export function ChangeForm({ token, bookingId }: { token: string; bookingId: string }) {
  const [state, action, pending] = useActionState<TripState, FormData>(askTripChange.bind(null, token, bookingId), {});
  return (
    <form action={action} className="space-y-3">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">What would you like?</legend>
        {[
          ["change", "Change it"],
          ["cancel", "Cancel it"],
        ].map(([v, l], i) => (
          <label key={v} className="mo-drop mo-press flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-sm has-[:checked]:border-navy has-[:checked]:bg-navy has-[:checked]:text-white">
            <input type="radio" name="kind" value={v} defaultChecked={i === 0} className="sr-only" />
            {l}
          </label>
        ))}
      </fieldset>
      <label className={labelClass}>
        Tell us what you would like
        <textarea name="message" required rows={3} maxLength={2000} className={`${inputClass} mt-1.5`} placeholder="Another day, other hours, more people…" />
      </label>
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${secondaryButton} mo-press`}>
        {pending ? "Sending…" : "Send to the rentals desk"}
      </button>
    </form>
  );
}

const TOPIC_LIST: { key: string; label: string; text: string; only?: AppInterface }[] = [
  { key: "trips", label: "Trips", text: "Booking confirmed or changed, and a reminder the day before", only: "rent" },
  { key: "boat", label: "My boat", text: "Workshop job ready, an offer to answer", only: "boat" },
  { key: "messages", label: "Messages", text: "A reply from our team" },
];

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Turn notifications on or off on this device, and choose which ones. */
export function NotificationsCard({ token, publicKey, which }: { token: string; publicKey: string; which?: AppInterface }) {
  // One interface shows its own choices only; the others stay as they are (D-098).
  const list = TOPIC_LIST.filter((t) => !which || !t.only || t.only === which);
  const [support, setSupport] = useState<"checking" | "none" | "install" | "ok">("checking");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [topics, setTopics] = useState<string[]>(["trips", "boat", "messages"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setSupport(ios && !standalone ? "install" : "none");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      setEndpoint(sub?.endpoint ?? null);
      setSupport("ok");
    })().catch(() => setSupport("none"));
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setError("");
    try {
      if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked for this app. You can allow them in the phone's settings.");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      const res = await savePushSubscription(token, sub.toJSON(), topics);
      if (res.error) throw new Error(res.error);
      setEndpoint(sub.endpoint);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notifications could not be turned on.");
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(token, sub.endpoint);
      await sub.unsubscribe();
    }
    setEndpoint(null);
    setBusy(false);
  };
  const toggle = async (key: string) => {
    const next = topics.includes(key) ? topics.filter((t) => t !== key) : [...topics, key];
    setTopics(next);
    if (endpoint) {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) await savePushSubscription(token, sub.toJSON(), next);
    }
  };

  if (!publicKey) return <p className="text-sm text-muted">Notifications are not set up yet.</p>;
  if (support === "checking") return <p className="text-sm text-muted">Checking this device…</p>;
  if (support === "install") return <p className="text-sm text-muted">On iPhone, add the app to your home screen first (Share, then Add to Home Screen), open it from there, then come back here.</p>;
  if (support === "none") return <p className="text-sm text-muted">This browser cannot show notifications.</p>;
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {list.map((t) => (
          <li key={t.key}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={topics.includes(t.key)} onChange={() => toggle(t.key)} className="mt-1 size-4 accent-navy" />
              <span>
                <span className="block text-sm font-medium text-navy">{t.label}</span>
                <span className="text-xs text-muted">{t.text}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <FormMessage error={error} />
      {endpoint ? (
        <button type="button" disabled={busy} onClick={turnOff} className={`${secondaryButton} mo-press`}>
          Turn off on this device
        </button>
      ) : (
        <button type="button" disabled={busy || !topics.length} onClick={turnOn} className={`${primaryButton} mo-press`}>
          Turn on notifications
        </button>
      )}
    </div>
  );
}

const SAY = ["", "Poor", "Not great", "Fine", "Good", "Excellent"];

/** D-103: stars to tap (a radio group underneath, so a keyboard and a screen reader work too). The picked star bobs like a buoy and rings the water. */
function StarPick({ name, label, big, required }: { name: string; label: string; big?: boolean; required?: boolean }) {
  const [value, setValue] = useState(0);
  const [hover, setHover] = useState(0);
  const lit = hover || value;
  return (
    <fieldset className="rv-pick">
      <legend className={big ? "text-sm font-medium text-navy" : "text-sm text-navy"}>
        {label}
        {required ? " *" : ""}
      </legend>
      <div className="mt-1 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`rv-star ${n <= lit ? "is-lit" : ""} ${n === value ? "is-picked" : ""} ${big ? "rv-star--big" : ""}`} onMouseEnter={() => setHover(n)}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => setValue(n)} required={required && n === 1} className="sr-only" />
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" />
            </svg>
            <span className="sr-only">
              {n} star{n === 1 ? "" : "s"}, {SAY[n]}
            </span>
          </label>
        ))}
        <span className="ml-2 min-w-20 text-sm text-muted" aria-hidden="true">
          {SAY[lit]}
        </span>
      </div>
    </fieldset>
  );
}

export function ReviewForm({ token, bookingId }: { token: string; bookingId: string }) {
  const [state, action, pending] = useActionState<TripState, FormData>(reviewTrip.bind(null, token, bookingId), {});
  if (state.done)
    return (
      <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
        Thank you. Your review is on the boat&apos;s page.
      </p>
    );
  return (
    <form action={action} className="space-y-4">
      <StarPick name="rating" label="Your trip overall" big required />
      <div className="grid gap-3 rounded-xl bg-surface-2 p-3 sm:grid-cols-3">
        {REVIEW_PARTS.map((p) => (
          <StarPick key={p.key} name={p.key} label={p.ask} />
        ))}
      </div>
      <label className={labelClass}>
        A few words <span className="font-normal text-muted">(if you like)</span>
        <textarea name="text" rows={4} maxLength={1500} placeholder="What did you enjoy? Anything the next renters should know?" className={`${inputClass} mt-1.5`} />
      </label>
      <p className="text-xs text-muted">Shown under your first name and initial. Please leave out phone numbers and other people&apos;s names. Once sent, it can&apos;t be changed.</p>
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${primaryButton} mo-press`}>
        {pending ? "Sending…" : "Send my review"}
      </button>
    </form>
  );
}
