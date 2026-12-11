import { Suspense } from "react";
import type { Metadata } from "next";
import { sitePageMetadata } from "../seo";
import { notFound } from "next/navigation";
import { CtaBand, PageHero, Picture } from "../blocks";
import { siteContext } from "../site";
import { ErPage } from "../_er/render";
import { SnapGallery } from "../_er/gallery";
import { ER_PHOTOS } from "../_er/photos";
import { ErScenes } from "../_er/scenes";
import { XM_VARS } from "../_er/xm-vars";
import { mediaUrl } from "@/lib/data/website";
import "../_er/er-cinema.css";

export async function generateMetadata({ params }: { params: Promise<{ company: string }> }): Promise<Metadata> {
  return sitePageMetadata((await params).company, "gallery", { title: "Gallery" });
}

async function Gallery({ params }: { params: Promise<{ company: string }> }) {
  const { site, base, visible } = await siteContext(params);
  if (!visible) return null;
  if (site.slug === "eliche-radice") return <ErPage site={site} base={base} slug="gallery" />;
  const items = site.gallery.filter((g) => g.published);
  if (!site.showGallery || !items.length) notFound();
  if (site.slug === "xpert-marine") {
    // the cinematic site: a banner, then the photos one scroll at a time (see _er/gallery.tsx)
    const shown = items.filter((g) => g.imageId).map((g) => ({ src: mediaUrl(g.imageId)!, title: g.title, caption: g.caption }));
    const banner = ER_PHOTOS.sea;
    return (
      <div className="cx-home" style={XM_VARS}>
        <section className="er-banner er-banner--short" data-er-banner="" aria-labelledby="er-banner-title">
          <div className="er-banner__media">
            <picture>
              {!shown[0] && <source media="(orientation: portrait)" srcSet={banner.portrait} sizes="90vh" type="image/webp" />}
              <img className="er-banner__img" src={shown[0]?.src ?? banner.src} srcSet={shown[0] ? undefined : banner.srcSet} sizes="(orientation: portrait) 160vh, 100vw" alt="" fetchPriority="high" />
            </picture>
            <div className="er-banner__shade" />
          </div>
          <div className="er-banner__content">
            <div className="cx-wrap">
              <span className="er-eyebrow" data-hero-in="" data-hero-fade="">
                Our work
              </span>
              <h1 id="er-banner-title" className="er-banner__title" data-hero-in="">
                <span className="er-tl block">Boats we have</span>
                <span className="er-tl er-l2 block">worked on</span>
              </h1>
            </div>
          </div>
        </section>
        <section className="er-sec er-sec--dark er-sec--tight">
          <div className="cx-wrap">
            <SnapGallery items={shown} />
          </div>
        </section>
        <ErScenes />
      </div>
    );
  }
  return (
    <>
      <PageHero eyebrow="Gallery" title="Our work" text="A selection of boats we've worked on and projects we've delivered." />
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
          {items.map((g) => (
            <figure key={g.id} className="mb-5 break-inside-avoid overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
              <Picture id={g.imageId} alt={g.title} className="w-full" />
              <figcaption className="p-4">
                <p className="font-semibold text-[var(--site-dark)]">{g.title}</p>
                {g.caption && <p className="mt-1 text-sm leading-relaxed text-slate-600">{g.caption}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <CtaBand base={base} site={site} />
    </>
  );
}

export default function GalleryPage({ params }: PageProps<"/site/[company]/gallery">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Gallery params={params} />
    </Suspense>
  );
}
