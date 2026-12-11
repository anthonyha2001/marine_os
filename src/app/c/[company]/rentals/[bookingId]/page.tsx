import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileSignature, FileText, MessageCircle, Plus, Receipt } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { businessToday } from "@/lib/dates";
import { listRentals, rentalSignature, type RentalBookingRow } from "@/lib/data/rentals";
import { COMPANIES } from "@/lib/permissions";
import { FUEL_LEVELS, CHARGE_KIND, PAYMENT_KIND, PAYMENT_METHOD, RENTAL_STATUS, RENTAL_TONE, rentalWhen, timeOf, balance, lateDays, rentalUsd } from "@/lib/rentals";
import { whatsappLink } from "@/lib/service-message";
import { Modal } from "@/components/modal";
import { Badge, PageHeader, cardClass, secondaryButton } from "@/components/ui";
import { BackForm, BookingActions, ChargeForm, InvoiceForm, OutForm, PaymentForm, RemoveButton } from "../rental-forms";

// One rental booking (D-085): what was booked and how it was priced, the money, the pick-up and return checks, the agreement.

type Search = { out?: string; back?: string; pay?: string; charge?: string; invoice?: string };
const longDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dayOnly = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Beirut" });
const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });
const usd = rentalUsd;
const fmt = (s: string) => longDay.format(new Date(`${s}T00:00:00Z`));

const whenText = (r: RentalBookingRow) => rentalWhen(r, fmt);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-navy">{children}</dd>
    </div>
  );
}

function Check({ title, fuel, hours, checks, note, at }: { title: string; fuel: number | null; hours: number | null; checks: { item: string; ok: boolean }[] | null; note: string | null; at: Date | null }) {
  return (
    <section className={`${cardClass} p-5`}>
      <h2 className="font-semibold text-navy">{title}</h2>
      {at && <p className="text-xs text-muted">{stamp.format(at)}</p>}
      <dl className="mt-3 divide-y divide-border">
        <Row label="Fuel">{fuel === null ? "Not noted" : FUEL_LEVELS[fuel]}</Row>
        <Row label="Engine hours">{hours ?? "Not noted"}</Row>
      </dl>
      {checks && checks.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {checks.map((c) => (
            <li key={c.item} className={c.ok ? "text-navy" : "text-danger"}>
              {c.ok ? "Checked" : "Not checked"}: {c.item}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{note}</p>}
    </section>
  );
}

async function BookingContent({ params, searchParams }: { params: Promise<{ company: string; bookingId: string }>; searchParams: Promise<Search> }) {
  const [{ company, bookingId }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "workshop");
  const [{ bookings, settings }, signature, checkin] = await Promise.all([
    listRentals(slug),
    rentalSignature(slug, bookingId),
    // D-091: what the customer gave at check-in in the app
    prisma.rentalBooking.findUnique({ where: { id: bookingId }, select: { checkinAt: true, guests: true, dayContact: true, preSignature: true, preSignedBy: true, preSignedAt: true, idPhotos: { select: { id: true } } } }),
  ]);
  const r = bookings.find((b) => b.id === bookingId);
  if (!r) notFound();
  const base = `/c/${slug}/rentals/${r.id}`;
  const today = businessToday();
  const bal = balance(r);
  const live = ["CONFIRMED", "OUT", "RETURNED"].includes(r.status);
  const when = whenText(r);
  const name = COMPANIES[slug].name;
  const message =
    r.status === "REQUESTED" || r.status === "CONFIRMED"
      ? `Hello ${r.customerName}, your booking ${r.number} of ${r.boat.name} is confirmed for ${when}. Total ${usd(bal.due)}${bal.paid > 0 ? `, ${usd(bal.paid)} paid` : ""}.${r.deposit > 0 ? ` A deposit of ${usd(r.deposit)} is taken at pick-up and given back after the return.` : ""} See you on board!\n\n${name}`
      : `Hello ${r.customerName}, thank you for renting ${r.boat.name} with us (${r.number}).${bal.left > 0 ? ` ${usd(bal.left)} is left to pay.` : ""}\n\n${name}`;
  const wa = whatsappLink(r.phone, message);
  const late = timeOf(r) ? 0 : lateDays(r.end, today);
  const timeline = [
    { at: r.createdAt, text: r.source === "WEBSITE" ? "Requested on the website" : "Booked at the desk", dayOnly: false },
    ...(r.outAt ? [{ at: r.outAt, text: `Picked up${r.outSignedBy ? `, signed by ${r.outSignedBy}` : ""}`, dayOnly: false }] : []),
    ...(r.returnedAt ? [{ at: r.returnedAt, text: "Returned", dayOnly: false }] : []),
    // a payment has a day, not a time: it sorts at the end of its day
    ...r.payments.map((p) => ({ at: new Date(`${p.date}T20:59:00Z`), text: `${PAYMENT_KIND[p.kind as keyof typeof PAYMENT_KIND] ?? p.kind} ${usd(p.amount)}`, dayOnly: true })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  return (
    <>
      <Link href={`/c/${slug}/rentals`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-navy">
        <ArrowLeft className="size-4" aria-hidden /> Rentals
      </Link>
      <PageHeader
        eyebrow={`${r.number} · ${r.source === "WEBSITE" ? "from the website" : "booked at the desk"}`}
        title={`${r.boat.name} · ${r.customerName}`}
        description={when}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={RENTAL_TONE[r.status]}>{RENTAL_STATUS[r.status]}</Badge>
            <BookingActions companySlug={slug} id={r.id} status={r.status} label={r.number} />
            {r.status === "CONFIRMED" && (
              <Link href={`${base}?out=1`} scroll={false} className={secondaryButton}>
                Pick-up
              </Link>
            )}
            {r.status === "OUT" && (
              <Link href={`${base}?back=1`} scroll={false} className={secondaryButton}>
                Return
              </Link>
            )}
          </div>
        }
      />

      <div className="mt-4 flex flex-wrap gap-2">
        {live && (
          <a href={`${base}/agreement`} target="_blank" rel="noopener" className={`${secondaryButton} gap-1.5`}>
            <FileSignature className="size-4" aria-hidden /> Rental agreement (PDF)
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener" className={`${secondaryButton} gap-1.5`}>
            <MessageCircle className="size-4" aria-hidden /> WhatsApp the customer
          </a>
        )}
        {r.status !== "DECLINED" && (
          <Link href={`${base}?pay=1`} scroll={false} className={`${secondaryButton} gap-1.5`}>
            <Receipt className="size-4" aria-hidden /> Payment or deposit
          </Link>
        )}
        {live && !r.invoiceId && (
          <Link href={`${base}?charge=1`} scroll={false} className={`${secondaryButton} gap-1.5`}>
            <Plus className="size-4" aria-hidden /> Add a charge
          </Link>
        )}
        {r.invoiceId ? (
          <Link href={`/c/${slug}/invoices/${r.invoiceId}`} className={`${secondaryButton} gap-1.5`}>
            <FileText className="size-4" aria-hidden /> Open the invoice
          </Link>
        ) : (
          live && (
            <Link href={`${base}?invoice=1`} scroll={false} className={`${secondaryButton} gap-1.5`}>
              <FileText className="size-4" aria-hidden /> Make the invoice
            </Link>
          )
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={`${cardClass} overflow-hidden`}>
            <h2 className="border-b border-border px-5 py-3 font-semibold text-navy">Price</h2>
            <ul className="divide-y divide-border text-sm">
              {(r.priceLines ?? [{ label: `${r.days} day${r.days === 1 ? "" : "s"} × ${usd(r.dayPrice)}`, amount: r.total }]).map((l) => (
                <li key={l.label} className="flex justify-between gap-4 px-5 py-2.5">
                  <span className="text-navy">{l.label}</span>
                  <span className="tabular text-navy">{usd(l.amount)}</span>
                </li>
              ))}
              {r.extras.map((e) => (
                <li key={e.id} className="flex justify-between gap-4 px-5 py-2.5">
                  <span className="text-navy">
                    {e.name}
                    <span className="text-muted">
                      {" "}
                      · extra{e.per === "DAY" ? `, ${e.quantity > 1 ? `${e.quantity} × ` : ""}${usd(e.price)} a day` : e.quantity > 1 ? ` × ${e.quantity}` : ""}
                    </span>
                  </span>
                  <span className="tabular text-navy">{usd(e.amount)}</span>
                </li>
              ))}
              {r.charges.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-1.5">
                  <span className="text-navy">
                    {c.label}
                    <span className="text-muted"> · {CHARGE_KIND[c.kind as keyof typeof CHARGE_KIND] ?? c.kind} charge</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="tabular text-navy">{usd(c.amount)}</span>
                    {!r.invoiceId && <RemoveButton companySlug={slug} id={c.id} what="charge" label={c.label} />}
                  </span>
                </li>
              ))}
              <li className="flex justify-between gap-4 bg-surface-2 px-5 py-3 font-semibold text-navy">
                <span>Total</span>
                <span className="tabular">{usd(bal.due)}</span>
              </li>
            </ul>
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            <h2 className="border-b border-border px-5 py-3 font-semibold text-navy">Payments and deposit</h2>
            {r.payments.length ? (
              <ul className="divide-y divide-border text-sm">
                {r.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-1.5">
                    <span>
                      <span className="text-navy">{PAYMENT_KIND[p.kind as keyof typeof PAYMENT_KIND] ?? p.kind}</span>
                      <span className="text-muted">
                        {" "}
                        · {PAYMENT_METHOD[p.method as keyof typeof PAYMENT_METHOD] ?? p.method} · {fmt(p.date)}
                        {p.note && ` · ${p.note}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className={`tabular ${p.kind === "REFUND" || p.kind === "DEPOSIT_BACK" ? "text-danger" : "text-navy"}`}>
                        {p.kind === "REFUND" || p.kind === "DEPOSIT_BACK" ? "−" : ""}
                        {usd(p.amount)}
                      </span>
                      <RemoveButton companySlug={slug} id={p.id} what="payment" label={`the ${(PAYMENT_KIND[p.kind as keyof typeof PAYMENT_KIND] ?? p.kind).toLowerCase()} of ${usd(p.amount)}`} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-muted">Nothing taken yet.</p>
            )}
            <p className="border-t border-border px-5 py-2 text-xs text-muted">Kept here for the rental desk, not in the books. The invoice made from this booking is what goes to the accounts.</p>
          </section>

          {checkin && (checkin.checkinAt || checkin.preSignature) && (
            <section className={`${cardClass} p-5`}>
              <h2 className="font-semibold text-navy">Check-in from the customer app</h2>
              {checkin.checkinAt && <p className="text-xs text-muted">{stamp.format(checkin.checkinAt)}</p>}
              <dl className="mt-3 divide-y divide-border">
                <Row label="People on board">{checkin.guests ?? "Not given"}</Row>
                <Row label="Contact on the day">{checkin.dayContact ?? "Not given"}</Row>
              </dl>
              {checkin.preSignature && (
                <div className="mt-3">
                  <p className="text-sm text-navy">
                    Agreement signed in the app by {checkin.preSignedBy}
                    {checkin.preSignedAt ? `, ${stamp.format(checkin.preSignedAt)}` : ""}
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a signature drawn by the customer */}
                  <img src={checkin.preSignature} alt={`Signature of ${checkin.preSignedBy ?? "the customer"}`} className="mt-2 h-20 rounded border border-border bg-white" />
                </div>
              )}
              {checkin.idPhotos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {checkin.idPhotos.map((p, i) => (
                    <a key={p.id} href={`${base}/id/${p.id}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
                      ID photo {i + 1}
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}
          {r.status === "RETURNED" && <Check title="Return check" fuel={r.backFuel} hours={r.backHours} checks={r.backChecks} note={r.returnNote} at={r.returnedAt} />}
          {(r.status === "OUT" || r.status === "RETURNED") && <Check title="Pick-up check" fuel={r.outFuel} hours={r.outHours} checks={r.outChecks} note={r.outNote} at={r.outAt} />}
        </div>

        <div className="space-y-6">
          <section className={`${cardClass} p-5`}>
            <h2 className="font-semibold text-navy">Balance</h2>
            <dl className="mt-2 divide-y divide-border">
              <Row label="Total">{usd(bal.due)}</Row>
              <Row label="Paid">{usd(bal.paid)}</Row>
              <Row label="Left to pay">
                <strong className={bal.left > 0 ? "text-danger" : "text-success"}>{usd(bal.left)}</strong>
              </Row>
              <Row label="Deposit">{r.deposit > 0 ? `${usd(bal.depositHeld)} held of ${usd(r.deposit)}` : "None"}</Row>
            </dl>
            {r.status === "RETURNED" && bal.depositHeld > 0 && <p className="mt-2 text-xs text-amber-700">The boat is back: give the deposit back, or take what is owed out of it.</p>}
          </section>

          <section className={`${cardClass} p-5`}>
            <h2 className="font-semibold text-navy">Customer</h2>
            <dl className="mt-2 divide-y divide-border">
              <Row label="Name">
                {r.customerId ? (
                  <Link href={`/c/${slug}/customers/${r.customerId}`} className="font-medium underline-offset-2 hover:underline">
                    {r.customerName}
                  </Link>
                ) : (
                  r.customerName
                )}
              </Row>
              {r.phone && <Row label="Phone">{r.phone}</Row>}
              {r.email && <Row label="Email">{r.email}</Row>}
            </dl>
            {r.customerNote && <p className="mt-2 rounded-lg bg-surface-2 p-3 text-sm text-slate-700">{r.customerNote}</p>}
            {r.staffNote && <p className="mt-2 text-sm text-muted">Team: {r.staffNote}</p>}
          </section>

          {signature && (
            <section className={`${cardClass} p-5`}>
              <h2 className="font-semibold text-navy">Signature at pick-up</h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL signature */}
              <img src={signature} alt={`Signature of ${r.outSignedBy ?? r.customerName}`} className="mt-2 h-24 w-full rounded-lg border border-border bg-white object-contain" />
              <p className="mt-1 text-xs text-muted">{r.outSignedBy}</p>
            </section>
          )}

          <section className={`${cardClass} p-5`}>
            <h2 className="font-semibold text-navy">History</h2>
            <ol className="mt-2 space-y-2 border-l border-border pl-4 text-sm">
              {timeline.map((t, i) => (
                <li key={i}>
                  <span className="block text-navy">{t.text}</span>
                  <span className="text-xs text-muted">{t.dayOnly ? dayOnly.format(t.at) : stamp.format(t.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {search.out && r.status === "CONFIRMED" && (
        <Modal title={`Pick-up · ${r.number} · ${r.boat.name}`} closeHref={base} size="lg">
          <OutForm companySlug={slug} bookingId={r.id} checklist={settings.checklist} deposit={r.deposit} depositHeld={bal.depositHeld} customerName={r.customerName} />
        </Modal>
      )}
      {search.back && r.status === "OUT" && (
        <Modal title={`Return · ${r.number} · ${r.boat.name}`} closeHref={base} size="lg">
          <BackForm companySlug={slug} bookingId={r.id} checklist={settings.checklist} outFuel={r.outFuel} outHours={r.outHours} fuelEighthPrice={settings.fuelEighthPrice} lateDays={late} lateSuggested={late * r.dayPrice} />
        </Modal>
      )}
      {search.pay && r.status !== "DECLINED" && (
        <Modal title={`Payment or deposit · ${r.number}`} closeHref={base} size="md">
          <PaymentForm companySlug={slug} bookingId={r.id} today={today} left={bal.left} depositHeld={bal.depositHeld} deposit={r.deposit} />
        </Modal>
      )}
      {search.charge && live && !r.invoiceId && (
        <Modal title={`Add a charge · ${r.number}`} closeHref={base} size="md">
          <ChargeForm companySlug={slug} bookingId={r.id} />
        </Modal>
      )}
      {search.invoice && live && !r.invoiceId && (
        <Modal title={`Invoice · ${r.number}`} closeHref={base} size="md">
          <InvoiceForm companySlug={slug} bookingId={r.id} total={bal.due} />
        </Modal>
      )}
    </>
  );
}

export default function RentalBookingPage({ params, searchParams }: { params: Promise<{ company: string; bookingId: string }>; searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading the booking…</p>}>
      <BookingContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
