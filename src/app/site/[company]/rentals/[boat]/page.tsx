import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { businessToday } from "@/lib/dates";
import { publicBoatPage } from "@/lib/data/rentals";
import { isCompanySlug } from "@/lib/permissions";
import { APP_ORIGIN, sitePageMetadata, siteUrl } from "../../seo";
import { siteContext } from "../../site";
import { ErScenes } from "../../_er/scenes";
import { XM_VARS } from "../../_er/xm-vars";
import { BoatPage } from "../boat-page";
import "../../_er/er-cinema.css";
import "../rentals.css";

// One rental boat's page on the company's website (D-103): photos, prices, the calendar with hours, what to know,
// reviews from people who rented it, and the booking card. Only published, bookable boats; others are not found.

type Props = { params: Promise<{ company: string; boat: string }>; searchParams: Promise<{ day?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { company, boat: id } = await params;
  if (!isCompanySlug(company)) return {};
  await connection();
  const page = await publicBoatPage(company, id, businessToday());
  if (!page) return {};
  const { boat, summary } = page;
  const facts = [boat.kind, boat.length, boat.guests && `up to ${boat.guests} guests`].filter(Boolean).join(", ");
  const description =
    boat.description?.slice(0, 150) ||
    `${boat.name}${facts ? `, ${facts}` : ""}. From $${boat.hourPrice ?? boat.dayPrice} ${boat.hourPrice != null ? "an hour" : "a day"}. See the free days and hours and book online${summary.count ? `. ${summary.average} stars from ${summary.count} reviews` : ""}.`;
  const base = await sitePageMetadata(company, `rentals/${id}`, { title: boat.name, description });
  const picture = boat.photos[0] ? `${APP_ORIGIN}/site-media/${boat.photos[0]}` : null;
  return picture
    ? { ...base, openGraph: { ...base.openGraph, images: [{ url: picture, alt: boat.name }] }, twitter: { ...base.twitter, card: "summary_large_image", images: [picture] } }
    : base;
}

async function Boat({ params, searchParams }: Props) {
  await connection(); // free days and hours depend on today
  const { boat: id } = await params;
  const { site, base, visible } = await siteContext(params);
  if (!visible) return null;
  if (!site.showRentals) notFound();
  const today = businessToday();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const page = await publicBoatPage(site.slug, id, today);
  if (!page) notFound();
  const { day } = await searchParams;
  const { boat, summary } = page;
  const url = siteUrl(site.slug, `rentals/${boat.id}`);
  // For search engines, only real facts: the price of a day, and the rating once people have reviewed the boat.
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: boat.name,
    url,
    ...(boat.description ? { description: boat.description } : {}),
    ...(boat.photos.length ? { image: boat.photos.map((p) => `${APP_ORIGIN}/site-media/${p}`) } : {}),
    ...(boat.kind ? { category: boat.kind } : {}),
    brand: { "@type": "Organization", name: site.name },
    offers: { "@type": "Offer", price: boat.dayPrice, priceCurrency: "USD", url },
    ...(summary.count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: summary.average, reviewCount: summary.count, bestRating: 5, worstRating: 1 } } : {}),
  };
  return (
    <div className="cx-home" style={site.slug === "eliche-radice" ? undefined : XM_VARS}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <BoatPage
        slug={site.slug}
        page={page}
        tomorrow={tomorrow}
        listHref={`${base}/rentals`}
        boatBase={`${base}/rentals`}
        day={day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined}
        companyName={site.name}
      />
      <ErScenes />
    </div>
  );
}

export default function BoatRoute(props: Props) {
  return (
    <Suspense fallback={<div className="min-h-[80vh] bg-[#0a1929]" />}>
      <Boat {...props} />
    </Suspense>
  );
}
