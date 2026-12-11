import Link from "next/link";
import { connection } from "next/server";
import { businessToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { publicBoatPage, publicFleet, rentalBoatCompany } from "@/lib/data/rentals";
import { BoatPage } from "../../site/[company]/rentals/boat-page";
import { COMPANIES, isCompanySlug, type CompanySlug } from "@/lib/permissions";
import { RentalBoard, type RentalMe } from "../../site/[company]/rentals/board";
import { Anchored } from "./motion";
import "../../site/[company]/rentals/rentals.css";

// Rent in the customer app (D-090): the boats of every company that has rentals turned on, booked with the
// website's own form and rules. Signed in, the form is filled in and the booking goes on the customer's account.

export async function AppRent({ base, company, boat, account }: { base: string; company?: string; boat?: string; account?: string }) {
  await connection(); // free days and "tomorrow" depend on today
  const open = (await prisma.websiteSettings.findMany({ where: { showRentals: true }, select: { company: { select: { slug: true } } } }))
    .map((s) => s.company.slug)
    .filter(isCompanySlug);
  const today = businessToday();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const fleets = (await Promise.all(open.map(async (slug) => ({ slug, data: await publicFleet(slug, today) })))).filter((f) => f.data.fleet.length > 0);
  if (!fleets.length) return <Anchored>No boat is open for booking right now. Message us and we&apos;ll tell you when they are.</Anchored>;
  // a link to one boat: booking is on its page (D-104)
  if (boat && fleets.some((f) => f.data.fleet.some((b) => b.id === boat))) redirect(`${base}/${boat}`);
  const chosen = fleets.find((f) => f.slug === company) ?? fleets[0];
  return (
    <div className="app-rent">
      {fleets.length > 1 && (
        <nav aria-label="Company" className="mb-5 flex gap-2">
          {fleets.map((f) => (
            <Link
              key={f.slug}
              href={`${base}?company=${f.slug}`}
              aria-current={f.slug === chosen.slug ? "page" : undefined}
              className={`mo-press rounded-full border px-4 py-2.5 text-sm font-medium ${f.slug === chosen.slug ? "border-navy bg-navy text-white" : "border-border bg-surface text-navy"}`}
            >
              {COMPANIES[f.slug as CompanySlug].name}
            </Link>
          ))}
        </nav>
      )}
      <RentalBoard key={chosen.slug} data={chosen.data} tomorrow={tomorrow} boatBase={base} account={account} />
    </div>
  );
}

/** D-103: one boat's page in the app (the same page as on the website), from its company's fleet. */
export async function AppBoat({ base, boatId, day, me }: { base: string; boatId: string; day?: string; me?: RentalMe }) {
  await connection();
  const slug = await rentalBoatCompany(boatId);
  if (!slug || !isCompanySlug(slug)) notFound();
  const open = await prisma.websiteSettings.findFirst({ where: { company: { slug }, showRentals: true }, select: { id: true } });
  if (!open) notFound();
  const today = businessToday();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const page = await publicBoatPage(slug, boatId, today);
  if (!page) notFound();
  return (
    <div className={`app-rent ${me ? "app-rent--tabs" : ""}`}>
      <BoatPage
        slug={slug}
        page={page}
        tomorrow={tomorrow}
        me={me}
        listHref={`${base}?company=${slug}`}
        boatBase={base}
        day={day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined}
        companyName={COMPANIES[slug as CompanySlug].name}
      />
    </div>
  );
}
