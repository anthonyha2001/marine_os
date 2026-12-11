import { Suspense } from "react";
import { Anchor } from "lucide-react";
import { portalCustomer } from "@/lib/data/portal";
import { customerRentals } from "@/lib/data/rentals";
import { COMPANIES } from "@/lib/permissions";
import { RENTAL_STATUS, RENTAL_TONE, rentalWhen, timeOf, balance, rentalUsd } from "@/lib/rentals";
import { Badge, cardClass } from "@/components/ui";
import Link from "next/link";
import { PageHead } from "../_parts";
import { Anchored, Loading } from "../../_app/motion";
import { primaryButton } from "@/components/ui";

// The customer's boat rentals (D-085): dates, what was booked, what is paid and the deposit.

const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`));
const usd = rentalUsd;
const PORTAL_STATUS = { ...RENTAL_STATUS, REQUESTED: "Waiting for our call" } as const;

async function Rentals({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const rentals = await customerRentals(customer.id);
  return (
    <>
      <PageHead title="Trips" sub="Your boat rentals: times, what is paid and your deposit." />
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
        <div className="grid gap-4 md:grid-cols-2">
          {rentals.map((r) => {
            const bal = balance({ total: r.total, extrasTotal: r.extrasTotal, charges: r.charges, payments: r.payments });
            const live = ["CONFIRMED", "OUT", "RETURNED"].includes(r.status);
            return (
              <Link key={r.id} href={`/p/${token}/rentals/${r.id}`} className={`${cardClass} mo-press block p-5 transition hover:-translate-y-0.5 hover:border-border-strong`}>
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
              </Link>
            );
          })}
        </div>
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
