import type { SiteData, SitePage } from "@/lib/data/website";

// A page whose only content is a collection with nothing in it (a shop with no products, a gallery with no
// projects) would show its banner and then the footer. Such a page leaves the menu, and when someone still
// opens it, it says so plainly instead (D-088). Banners, closing calls and plain text do not count as content.

const FRAME = new Set(["hero", "cta", "text"]);

export type EmptyKind = "shop" | "gallery";

export function emptyCollection(page: SitePage, site: SiteData): EmptyKind | null {
  const content = page.blocks.filter((b) => !b.hidden && !FRAME.has(b.type));
  if (!content.length) return null;
  const types = new Set(content.map((b) => b.type));
  const products = site.listings.length > 0;
  const gallery = site.gallery.some((g) => g.published && g.imageId);
  if ([...types].every((t) => t === "products") && !products) return "shop";
  if ([...types].every((t) => t === "gallery") && !gallery) return "gallery";
  return null;
}
