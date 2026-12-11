import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { businessToday } from "@/lib/dates";
import { publicFleet } from "@/lib/data/rentals";
import { siteContext } from "../site";
import { ER_PHOTOS } from "../_er/photos";
import { ErScenes } from "../_er/scenes";
import { RentalBoard } from "./board";
import "../_er/er-cinema.css";
import "./rentals.css";

// The Rentals page of a company's website (D-080, D-083): shown only when "Boat rentals" is ticked in
// Marketing → Website. It uses the Eliche Radice block styles; on Xpert Marine they take that site's colours.

export const metadata: Metadata = { title: "Boat rental" };

const XM_VARS = { "--er-navy": "var(--bg)", "--er-cream": "var(--paper)", "--er-ink": "var(--paper-ink)", "--er-heading": "var(--sans)" } as React.CSSProperties;

async function Rentals({ params }: { params: Promise<{ company: string }> }) {
  await connection(); // "taken" and "tomorrow" depend on today, read per request (before the session check too)
  const { site, visible } = await siteContext(params);
  if (!visible) return null;
  if (!site.showRentals) notFound();
  const today = businessToday();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const boats = await publicFleet(site.slug, today);
  const banner = ER_PHOTOS.sea;
  return (
    <div className="cx-home" style={site.slug === "eliche-radice" ? undefined : XM_VARS}>
      <section className="er-banner er-banner--short" data-er-banner="" aria-labelledby="er-banner-title">
        <div className="er-banner__media">
          {/* eslint-disable-next-line @next/next/no-img-element -- licensed stand-in */}
          <img className="er-banner__img" src={banner.src} srcSet={banner.srcSet} sizes="(orientation: portrait) 160vh, 100vw" alt={banner.alt} fetchPriority="high" />
          <div className="er-banner__shade" />
        </div>
        <div className="er-banner__content">
          <div className="cx-wrap">
            <span className="er-eyebrow" data-hero-in="" data-hero-fade="">
              Boat rental
            </span>
            <h1 id="er-banner-title" className="er-banner__title" data-hero-in="">
              <span className="er-tl block">Take a boat</span>
              <span className="er-tl er-l2 block">out for the day</span>
            </h1>
          </div>
        </div>
      </section>
      <section className="er-sec er-sec--light">
        <div className="cx-wrap">
          {boats.length ? (
            <RentalBoard slug={site.slug} boats={boats} tomorrow={tomorrow} />
          ) : (
            <div className="er-head">
              <h2 className="er-h2">The fleet is on its way</h2>
              <p className="er-intro">No boat is open for booking yet. Call or message us and we&apos;ll tell you when they are.</p>
            </div>
          )}
        </div>
      </section>
      <ErScenes />
    </div>
  );
}

export default function RentalsPage({ params }: { params: Promise<{ company: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Rentals params={params} />
    </Suspense>
  );
}
