import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getSite } from "@/lib/data/website";
import { publicBoats } from "@/lib/data/rentals";
import { COMPANIES, isCompanySlug } from "@/lib/permissions";
import { emptyCollection } from "./site/[company]/_er/empty";
import { siteUrl } from "./site/[company]/seo";

// The pages of every published company website (D-089): home, the pages made in the page builder (an empty shop
// or gallery left out), the fixed pages, rentals when they are on, the service pages and the products of the shop.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // read the live sites, never a copy taken at build time
  const out: MetadataRoute.Sitemap = [];
  for (const company of Object.keys(COMPANIES)) {
    if (!isCompanySlug(company)) continue;
    const site = await getSite(company);
    if (!site.published) continue;
    const paths = new Set<string>([""]);
    // only the Eliche Radice site is built from the page builder's pages
    if (site.slug === "eliche-radice") for (const p of site.pages) if (p.published && p.slug && !emptyCollection(p, site)) paths.add(p.slug);
    for (const p of ["contact", "book", "account"]) paths.add(p);
    if (site.showRentals) paths.add("rentals");
    if (site.slug !== "eliche-radice") {
      paths.add("about");
      paths.add("services");
      if (site.showCatalogue && site.listings.length) paths.add("catalogue");
      if (site.showGallery && site.gallery.some((g) => g.published)) paths.add("gallery");
    }
    if (site.slug === "eliche-radice") paths.add("propeller-guide");
    for (const path of paths) out.push({ url: siteUrl(company, path), changeFrequency: "weekly", priority: path === "" ? 1 : 0.7 });
    if (site.slug === "eliche-radice") for (const sv of site.services) if (sv.published) out.push({ url: siteUrl(company, `services/${sv.slug}`), changeFrequency: "monthly", priority: 0.6 });
    // D-103: each boat's own page
    if (site.showRentals) for (const b of await publicBoats(company)) out.push({ url: siteUrl(company, `rentals/${b.id}`), changeFrequency: "weekly", priority: 0.6 });
    if (site.showCatalogue) for (const l of site.listings) out.push({ url: siteUrl(company, `catalogue/${encodeURIComponent(l.code)}`), changeFrequency: "monthly", priority: 0.4 });
  }
  return out;
}
