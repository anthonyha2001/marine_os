import type { SiteData } from "@/lib/data/website";
import { photo, type Photo } from "../_xm/photos";

// Stand-in photographs for the Eliche Radice website (WEBSITE_GUIDELINES.md section 6): licensed from
// Wikimedia Commons, each shown only where a block has no photo of its own in Marketing → Website, and
// credited in the footer while any of them shows. Uploading a photo in the page builder replaces it.

export const ER_PHOTOS = {
  hero: photo("f8688463", [500, 960, 1280, 1920], "Large bronze propellers in a workshop hall, beside the milling machines", "Ursula Horn", "CC BY 3.0"),
  // (the earlier "story" photo showed a maker's logo on the hub: it could read as a partnership, so it is no longer used)
  story: photo("f186390721", [500, 960, 0], "A three-blade propeller on the leg of an outboard motor", "Shixart1985", "CC BY 2.0"),
  running: photo("f50850971", [500, 960, 0, 1920], "A bronze propeller and shaft under a boat's hull", "Ciacho5", "CC BY-SA 4.0"),
  polished: photo("f91996030", [500, 960, 1920], "A newly polished propeller behind a barge's rudder", "Arrivisto", "CC BY-SA 4.0"),
  ducted: photo("f19187318", [500, 960], "A ducted propeller under a hull in dry dock", "AlfvanBeem", "CC0"),
  bronze: photo("f17669021", [500, 960], "A large three-blade bronze propeller on display", "Tom Oates", "CC BY-SA 3.0"),
  sea: photo("f179235571", [500, 960, 0, 1920], "Three motor boats running across deep blue water off a rocky coast", "Nathannn20", "CC BY-SA 4.0"),
  yacht: photo("f139223808", [500, 960, 0, 1920], "A white motor yacht moored by the shore on blue water", "Calistemon", "CC BY-SA 4.0"),
};

/** Services without a photo of their own take these, in turn. */
export const ER_SERVICE_PHOTOS: Photo[] = [ER_PHOTOS.running, ER_PHOTOS.polished, ER_PHOTOS.ducted, ER_PHOTOS.bronze, ER_PHOTOS.story];

/** The page banner's stand-in, by page. */
export function bannerPhoto(slug: string): Photo {
  const map: Record<string, Photo> = { about: ER_PHOTOS.bronze, services: ER_PHOTOS.polished, shop: ER_PHOTOS.story, gallery: ER_PHOTOS.ducted, charter: ER_PHOTOS.sea, contact: ER_PHOTOS.running, book: ER_PHOTOS.polished, account: ER_PHOTOS.running };
  return map[slug] ?? ER_PHOTOS.hero;
}

const PHOTO_BLOCKS = new Set(["hero", "split", "charter", "cta"]);

/** True when some visible block falls back on a stand-in, so the footer credits the photographers. */
export function erUsesStandIns(site: SiteData) {
  const blocks = site.pages.filter((p) => p.published).flatMap((p) => p.blocks.filter((b) => !b.hidden));
  if (blocks.some((b) => PHOTO_BLOCKS.has(b.type) && !b.data.image)) return true;
  return blocks.some((b) => b.type === "services") && site.services.some((s) => s.published && !s.imageId);
}
