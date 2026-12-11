import type { Metadata } from "next";
import { findPage, getSite, mediaUrl, type SiteData } from "@/lib/data/website";
import { isCompanySlug } from "@/lib/permissions";
import { ER_PHOTOS, bannerPhoto } from "./_er/photos";

// Search and share details of every public page (D-089): its own title and description, the one address search
// engines should index (canonical), and a preview picture taken from the page's own banner. The websites live at
// os.elicheradicelb.com/site/<company> (elicheradicelb.com is another site, not served by this app).

export const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_ORIGIN || "https://os.elicheradicelb.com").replace(/\/$/, "");
export const siteUrl = (company: string, path = "") => `${APP_ORIGIN}/site/${company}${path ? `/${path.replace(/^\//, "")}` : ""}`;

const clip = (t: string, n = 158) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);

/** The banner picture of a page: its own upload, else the stand-in it shows. */
function pagePicture(site: SiteData, slug: string): string | null {
  const page = findPage(site, slug);
  const hero = page?.blocks.find((b) => b.type === "hero" && !b.hidden);
  const own = mediaUrl(typeof hero?.data.image === "string" ? hero.data.image : null) ?? (slug === "" ? mediaUrl(site.heroImageId) : null);
  if (own) return own;
  if (site.slug !== "eliche-radice") return null;
  return (slug === "" ? ER_PHOTOS.hero : bannerPhoto(slug)).jpg;
}

/** The words of a page's banner, as a description when the page has none of its own. */
function pageText(site: SiteData, slug: string): string | null {
  const hero = findPage(site, slug)?.blocks.find((b) => b.type === "hero" && !b.hidden);
  const t = hero && typeof hero.data.text === "string" ? hero.data.text.trim() : "";
  return t || null;
}

/**
 * Metadata for one page of a company site. `slug` is the page's address ("" = home); `title` and `description`
 * are used when the page builder has none for it.
 */
export async function sitePageMetadata(company: string, slug: string, fallback: { title?: string; description?: string } = {}): Promise<Metadata> {
  if (!isCompanySlug(company)) return {};
  const site = await getSite(company);
  const page = findPage(site, slug);
  const title = page?.seoTitle || (slug === "" ? null : page?.title) || fallback.title || null;
  const description = clip(page?.seoDescription || fallback.description || pageText(site, slug) || site.seoDescription);
  const url = siteUrl(company, slug);
  const picture = pagePicture(site, slug);
  const shareTitle = title ? `${title} · ${site.name}` : site.seoTitle;
  return {
    metadataBase: new URL(APP_ORIGIN),
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: url },
    openGraph: { title: shareTitle, description, url, siteName: site.name, type: "website", locale: "en", ...(picture ? { images: [{ url: picture, alt: site.name }] } : {}) },
    twitter: { card: picture ? "summary_large_image" : "summary", title: shareTitle, description, ...(picture ? { images: [picture] } : {}) },
  };
}

/** Facts about the business for search engines (schema.org), only from what the company has entered. */
export function businessData(site: SiteData) {
  const sameAs = [site.facebook, site.instagram, site.linkedin].filter(Boolean);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: site.name,
    url: siteUrl(site.slug),
    description: site.seoDescription,
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.email ? { email: site.email } : {}),
    ...(site.address ? { address: { "@type": "PostalAddress", streetAddress: site.address, addressCountry: "LB" } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(pagePicture(site, "") ? { image: `${APP_ORIGIN}${pagePicture(site, "")}` } : {}),
  };
  return data;
}
