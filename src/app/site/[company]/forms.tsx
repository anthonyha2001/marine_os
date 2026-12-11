"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, ImagePlus, X } from "lucide-react";
import { bookFromWebsite, sendWebsiteMessage, type PublicFormState } from "@/lib/actions/website";

const field = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-[var(--site-accent)] focus:ring-4 focus:ring-[var(--site-accent-soft)]";
const label = "block text-sm font-medium text-slate-700";
const button = "inline-flex w-full items-center justify-center rounded-full bg-[var(--site-accent)] px-6 py-3.5 font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 sm:w-auto";

/** Field only bots fill in: a filled one is accepted silently and dropped. */
function Trap() {
  return (
    <div className="absolute -left-[9999px]" aria-hidden>
      <label>
        Website <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

function Sent({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-900">
      <CheckCircle2 className="size-8 text-green-600" aria-hidden />
      <p className="mt-3 text-lg font-semibold">{title}</p>
      <p className="mt-1 text-green-800">{text}</p>
    </div>
  );
}

/** A photo made smaller in the browser (longest side 1600 px, JPEG), so it travels fast and stays under 2 MB. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Up to 4 photos with a service quote (D-092). They stay chosen if the form shows an error. */
function PhotoPicker({ photos, setPhotos }: { photos: { file: File; url: string }[]; setPhotos: (p: { file: File; url: string }[]) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <p className={label}>Photos of the propeller or the problem (up to 4, optional)</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <div key={p.url} className="relative size-20 overflow-hidden rounded-xl ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo */}
            <img src={p.url} alt={`Chosen photo ${i + 1}`} className="size-full object-cover" />
            <button type="button" onClick={() => setPhotos(photos.filter((x) => x !== p))} aria-label={`Remove photo ${i + 1}`} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ))}
        {photos.length < 4 && (
          <label className="grid size-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-[var(--site-accent)] hover:text-[var(--site-accent)]">
            <ImagePlus className="size-6" aria-hidden />
            <span className="sr-only">{busy ? "Preparing photos" : "Add photos"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={async (e) => {
                const picked = Array.from(e.currentTarget.files ?? []).slice(0, 4 - photos.length);
                e.currentTarget.value = "";
                setBusy(true);
                const small = await Promise.all(picked.map(shrink));
                setBusy(false);
                setPhotos([...photos, ...small.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}

/** Contact form; with a product or a service it becomes a quote request (a service one takes photos). */
export function ContactForm({ slug, product, service, message, sentTitle }: { slug: string; product?: { id: string; name: string }; service?: { slug: string; name: string }; message?: string; sentTitle?: string }) {
  const [state, send, pending] = useActionState<PublicFormState, FormData>(sendWebsiteMessage.bind(null, slug), {});
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const action = (fd: FormData) => {
    setTyped(Object.fromEntries(["name", "phone", "email", "message"].map((k) => [k, String(fd.get(k) ?? "")])));
    fd.delete("photos");
    for (const p of photos) fd.append("photos", p.file);
    return send(fd);
  };
  const quote = !!(product || service);
  if (state.sent) return <Sent title={sentTitle ?? (quote ? "Quote request sent" : "Message sent")} text="Thank you. We'll get back to you shortly." />;
  const about = product?.name ?? service?.name;
  return (
    <form action={action} className="relative space-y-4">
      <Trap />
      {product && <input type="hidden" name="productId" value={product.id} />}
      {service && <input type="hidden" name="service" value={service.slug} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Your name *
          <input name="name" required maxLength={120} autoComplete="name" defaultValue={typed.name} className={field} />
        </label>
        <label className={label}>
          Phone
          <input name="phone" type="tel" maxLength={60} autoComplete="tel" defaultValue={typed.phone} className={field} />
        </label>
      </div>
      <label className={label}>
        Email
        <input name="email" type="email" maxLength={200} autoComplete="email" defaultValue={typed.email} className={field} />
      </label>
      <label className={label}>
        {product ? "What do you need? (quantity, boat, engine…)" : service ? "Tell us about the boat, the engine and the problem *" : "Message *"}
        <textarea name="message" required rows={5} maxLength={3000} defaultValue={typed.message ?? (about ? `I'd like a quote for ${about}.` : (message ?? ""))} className={field} />
      </label>
      {service && <PhotoPicker photos={photos} setPhotos={setPhotos} />}
      <p className="text-xs text-slate-500">Give us a phone number or an email so we can reply.</p>
      {state.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Sending…" : quote ? "Ask for a quote" : "Send message"}
      </button>
    </form>
  );
}

/** Booking request: lands in Marine OS as an appointment to confirm. */
export function BookingForm({ slug, slots, minDate }: { slug: string; slots: string[]; minDate: string }) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(bookFromWebsite.bind(null, slug), {});
  if (state.sent) return <Sent title="Booking request received" text="We'll call you to confirm the date and time." />;
  return (
    <form action={action} className="relative space-y-4">
      <Trap />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Your name *
          <input name="name" required maxLength={120} autoComplete="name" className={field} />
        </label>
        <label className={label}>
          Phone *
          <input name="phone" type="tel" required maxLength={60} autoComplete="tel" className={field} />
        </label>
        <label className={label}>
          Email
          <input name="email" type="email" maxLength={200} autoComplete="email" className={field} />
        </label>
        <label className={label}>
          Boat (name, model or engine)
          <input name="boat" maxLength={200} className={field} />
        </label>
        <label className={label}>
          Preferred date *
          <input name="date" type="date" required min={minDate} defaultValue={minDate} className={field} />
        </label>
        <label className={label}>
          Preferred time *
          <select name="time" required defaultValue="09:00" className={field}>
            {slots.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={label}>
        What do you need? *
        <textarea name="reason" required rows={4} maxLength={1500} className={field} placeholder="e.g. 100-hour service on twin outboards, vibration at high speed…" />
      </label>
      <p className="text-xs text-slate-500">Monday to Saturday. We call you to confirm.</p>
      {state.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Sending…" : "Request this booking"}
      </button>
    </form>
  );
}
