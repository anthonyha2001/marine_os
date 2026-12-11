import { Suspense } from "react";
import type { Metadata } from "next";
import { sitePageMetadata } from "../seo";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { businessToday } from "@/lib/dates";
import { publicFleet } from "@/lib/data/rentals";
import { siteContext } from "../site";
import { ER_PHOTOS } from "../_er/photos";
import { StandIn } from "../_xm/stand-in";
import { Button, Heading, Section } from "../_er/parts";
import { appLink, type AppBrand } from "@/lib/app-brand";
import { PhoneShowcase } from "../_er/phone";
import { ErScenes } from "../_er/scenes";
import { XM_VARS } from "../_er/xm-vars";
import { RentalBoard } from "./board";
import "../_er/er-cinema.css";
import "./rentals.css";

// The Rentals page of a company's website (D-080, D-083): shown only when "Boat rentals" is ticked in
// Marketing → Website. It uses the Eliche Radice block styles; on Xpert Marine they take that site's colours.

export async function generateMetadata({ params }: { params: Promise<{ company: string }> }): Promise<Metadata> {
  return sitePageMetadata((await params).company, "rentals", { title: "Boat rental", description: "Choose a boat, a day or a few hours: the price shows at once and a free boat can be booked online. Nothing is paid online." });
}


type Props = { params: Promise<{ company: string }>; searchParams: Promise<{ boat?: string }> };

async function Rentals({ params, searchParams }: Props) {
  await connection(); // "taken" and "tomorrow" depend on today, read per request (before the session check too)
  const { site, base, visible } = await siteContext(params);
  if (!visible) return null;
  if (!site.showRentals) notFound();
  const today = businessToday();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const data = await publicFleet(site.slug, today);
  const { boat } = await searchParams; // older links to one boat (Charter page, D-083): booking is on the boat's page now
  if (boat && data.fleet.some((b) => b.id === boat)) redirect(`${base}/rentals/${boat}`);
  const banner = ER_PHOTOS.sea;
  return (
    <div className="cx-home" style={site.slug === "eliche-radice" ? undefined : XM_VARS}>
      <section className="er-banner er-banner--short" data-er-banner="" aria-labelledby="er-banner-title">
        <div className="er-banner__media">
          <StandIn photo={banner} className="er-banner__img" sizes="(orientation: portrait) 160vh, 100vw" priority fullScreen />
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
          {data.fleet.length ? (
            <RentalBoard data={data} tomorrow={tomorrow} boatBase={`${base}/rentals`} />
          ) : (
            <div className="er-head">
              <h2 className="er-h2">The fleet is on its way</h2>
              <p className="er-intro">No boat is open for booking yet. Call or message us and we&apos;ll tell you when they are.</p>
            </div>
          )}
        </div>
      </section>
      {/* The renters' own interface of the customer app (D-098) */}
      {data.fleet.length > 0 && (
        <Section tone="dark">
            <div className="er-portal">
              <div>
                <Heading title="Already booked? Keep your trip in the app" intro="See when and where, check in before you come, and show your boarding pass at the dock. You can ask for another day or time there too." />
                <div className="er-btns" data-reveal="">
                  <Button href={appLink("/p/signin?for=rent", site.slug as AppBrand)} label="Open my trips" base="" />
                  <Button href={appLink("/p/join?for=rent", site.slug as AppBrand)} label="Create an account" variant="secondary" base="" />
                </div>
              </div>
              <div className="er-portal__visual" data-er-phone="">
                <PhoneShowcase name={site.name} which="rent" />
              </div>
            </div>
        </Section>
      )}
      <ErScenes />
    </div>
  );
}

export default function RentalsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Rentals params={params} searchParams={searchParams} />
    </Suspense>
  );
}
