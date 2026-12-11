// What the owner still has to give the website (D-094). Every trust section is hidden while empty, so nothing is
// made up; this list tells the owner what is missing and where to add it. Each check reads only the saved site.

export type CheckSite = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  openingHours: string[];
  heroImageId: string | null;
  usesPages: boolean;
  pages: { published: boolean; slug: string; blocks: { type: string; hidden: boolean; data: Record<string, unknown> }[] }[];
  services: { published: boolean; isDefault: boolean; details: string | null; steps: unknown[]; faq: unknown[]; imageId: string | null }[];
  gallery: { published: boolean; beforeImageId: string | null }[];
  listings: { imageId: string | null; imageUrl: string | null }[];
};

export type CheckItem = { key: string; done: boolean; title: string; why: string; tab: string };

const rows = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
const filled = (site: CheckSite, type: string, field: string) =>
  site.pages.some((p) => p.published && p.blocks.some((b) => b.type === type && !b.hidden && rows(b.data.items).some((r) => typeof r[field] === "string" ? (r[field] as string).trim() : r[field] != null)));
const ownHero = (site: CheckSite) =>
  !!site.heroImageId || site.pages.some((p) => p.slug === "" && p.blocks.some((b) => b.type === "hero" && !b.hidden && typeof b.data.image === "string" && b.data.image));

export function ownerChecklist(site: CheckSite): CheckItem[] {
  const services = site.services.filter((s) => s.published);
  const items: CheckItem[] = [
    { key: "contact", done: !!(site.phone && site.email && site.address), title: "Phone, email and address", why: "Shown on every page and given to search engines.", tab: "texts" },
    { key: "whatsapp", done: !!site.whatsapp, title: "WhatsApp number", why: "Adds the WhatsApp buttons on quotes and services.", tab: "texts" },
    { key: "hours", done: site.openingHours.length > 0, title: "Opening hours", why: "Shown on the contact page.", tab: "texts" },
    { key: "services", done: services.length > 0 && !services.some((s) => s.isDefault), title: "Your own services", why: "The site shows suggested services until you save yours.", tab: "services" },
    { key: "servicePages", done: services.some((s) => s.details || s.steps.length || s.faq.length), title: "Details on the service pages", why: "Steps, duration and questions make each service page complete.", tab: "services" },
    { key: "servicePhotos", done: services.length > 0 && services.every((s) => s.imageId), title: "Photos of your services", why: "Until then the site shows stand-in photos.", tab: "services" },
    { key: "gallery", done: site.gallery.some((g) => g.published), title: "Photos of your work", why: "The gallery page stays out of the menu while it is empty.", tab: "gallery" },
    { key: "beforeAfter", done: site.gallery.some((g) => g.published && g.beforeImageId), title: "A before and after pair", why: "Shows the difference a repair makes.", tab: "gallery" },
    { key: "products", done: site.listings.some((l) => l.imageId || l.imageUrl), title: "Product photos", why: "Products without a photo show their reference only.", tab: "products" },
  ];
  if (site.usesPages) {
    items.splice(3, 0, { key: "hero", done: ownHero(site), title: "Your own photo on the home page", why: "Until then the home page uses a stand-in photo.", tab: "pages" });
    items.push(
      { key: "stats", done: filled(site, "stats", "label"), title: "Key numbers", why: "Years in business, propellers repaired… only true numbers. Add them in a Key numbers block.", tab: "pages" },
      { key: "testimonials", done: filled(site, "testimonials", "quote"), title: "Customer reviews", why: "Real words from real customers, with their permission. Add a Testimonials block.", tab: "pages" },
      { key: "credentials", done: filled(site, "credentials", "title"), title: "Why trust us", why: "Dealerships, training, guarantees. Add a Why trust us block to Our story.", tab: "pages" },
      { key: "team", done: filled(site, "team", "name"), title: "Your team", why: "Names, roles and photos of the people customers meet. Add an Our team block.", tab: "pages" },
      { key: "logos", done: site.pages.some((p) => p.published && p.blocks.some((b) => b.type === "logos" && !b.hidden && rows(b.data.items).some((r) => r.image))), title: "Brands you work with", why: "Logos of the brands you sell or service, if they allow it.", tab: "pages" },
    );
  }
  return items;
}
