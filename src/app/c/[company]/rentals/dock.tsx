import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Check } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { RentalBookingRow } from "@/lib/data/rentals";
import { RENTAL_STATUS, RENTAL_TONE, hm, timeOf } from "@/lib/rentals";
import { Badge, cardClass } from "@/components/ui";

// Today at the dock (D-091): who goes out and who comes back today, on a phone. Customers show a boarding pass
// whose QR code opens the booking here; this list is the same without a camera.

export async function DockToday({ bookings, today, base }: { bookings: RentalBookingRow[]; today: string; base: string }) {
  const out = bookings.filter((r) => r.status === "CONFIRMED" && r.start <= today && r.end >= today);
  const back = bookings.filter((r) => r.status === "OUT" && r.end <= today);
  const ids = [...out, ...back].map((r) => r.id);
  const checked = new Map(
    (await prisma.rentalBooking.findMany({ where: { id: { in: ids } }, select: { id: true, checkinAt: true, guests: true, preSignature: true } })).map((c) => [c.id, c]),
  );
  const time = (r: RentalBookingRow, which: 0 | 1) => {
    const t = timeOf(r);
    return t ? hm(t[which]) : which === 0 ? "All day" : "End of day";
  };
  const list = (rows: RentalBookingRow[], kind: "out" | "back") =>
    rows.length ? (
      <ul className="divide-y divide-border">
        {rows
          .sort((a, b) => time(a, kind === "out" ? 0 : 1).localeCompare(time(b, kind === "out" ? 0 : 1)))
          .map((r) => {
            const c = checked.get(r.id);
            return (
              <li key={r.id}>
                <Link href={`${base}/${r.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-2">
                  <span className="w-20 shrink-0 text-lg font-semibold tabular-nums text-navy">{time(r, kind === "out" ? 0 : 1)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-navy">
                      {r.boat.name} · {r.customerName}
                    </span>
                    <span className="block text-xs text-muted">
                      {r.number}
                      {kind === "out" && c?.checkinAt ? ` · checked in${c.guests ? `, ${c.guests} on board` : ""}${c.preSignature ? ", signed" : ""}` : ""}
                      {kind === "back" && r.end < today ? " · late" : ""}
                    </span>
                  </span>
                  {kind === "out" && c?.checkinAt ? <Check className="size-5 shrink-0 text-success" aria-label="Checked in" /> : <Badge tone={RENTAL_TONE[r.status]}>{RENTAL_STATUS[r.status]}</Badge>}
                </Link>
              </li>
            );
          })}
      </ul>
    ) : (
      <p className="px-5 py-6 text-sm text-muted">{kind === "out" ? "Nobody goes out today." : "Nobody is due back today."}</p>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={cardClass}>
        <h2 className="flex items-center gap-2 border-b border-border px-5 py-3 font-semibold text-navy">
          <ArrowUpFromLine className="size-4 text-brand" aria-hidden /> Going out ({out.length})
        </h2>
        {list(out, "out")}
      </section>
      <section className={cardClass}>
        <h2 className="flex items-center gap-2 border-b border-border px-5 py-3 font-semibold text-navy">
          <ArrowDownToLine className="size-4 text-brand" aria-hidden /> Coming back ({back.length})
        </h2>
        {list(back, "back")}
      </section>
      <p className="text-xs text-muted lg:col-span-2">A customer&apos;s boarding pass in their app has a QR code: scan it with this phone&apos;s camera to open their booking.</p>
    </div>
  );
}
