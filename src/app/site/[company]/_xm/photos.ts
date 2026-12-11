// Stand-in photographs for the Xpert Marine website (WEBSITE_GUIDELINES.md section 6): licensed from
// Wikimedia Commons with the design skill's photo search, each shown only where the company has not
// uploaded its own picture in Marketing → Website, and credited in the footer while it shows.

import { PORTRAIT_CROPS } from "./photo-crops";

const DIR = "/site-photos/img";

/**
 * src and srcSet are WebP (D-089: about half the JPEG weight); jpg is the largest JPEG, for link previews;
 * portrait is a srcSet of 3:4 crops for phones held upright (see photo-crops.ts), empty when there are none.
 */
export type Photo = { src: string; srcSet: string; jpg: string; portrait: string; alt: string; by: string; licence: string; standIn: true };

export function photo(id: string, sizes: number[], alt: string, by: string, licence: string): Photo {
  const files = sizes.map((w) => ({ w, file: w === 0 ? `${DIR}/photo-${id}.jpg` : `${DIR}/photo-${id}-${w}.jpg` }));
  const largest = files[files.length - 1];
  const webp = (f: string) => f.replace(/\.jpg$/, ".webp");
  return {
    src: webp(largest.file),
    srcSet: files.map((f) => `${webp(f.file)} ${f.w === 0 ? 1280 : f.w}w`).join(", "),
    jpg: largest.file,
    portrait: (PORTRAIT_CROPS[id] ?? []).map((w) => `${DIR}/photo-${id}-p${w}.webp ${w}w`).join(", "),
    alt,
    by,
    licence,
    standIn: true,
  };
}

export const XM_PHOTOS = {
  hero: photo("f35800025", [500, 960, 1280, 1920], "Boats in Batroun harbour at sunset, with the old stone church and a boat lift on the quay", "Amalmc", "CC BY-SA 3.0"),
  services: [
    photo("f73825882", [500, 960, 1920], "An inboard diesel engine in an open engine bay, with its hoses and filters", "Cjp24", "CC BY-SA 4.0"),
    photo("f121619627", [500, 960, 1920], "A motor boat on stands in a boatyard, its hull out of the water for work", "ITookSomePhotos", "CC BY-SA 4.0"),
    photo("f44986353", [500, 960], "A worker on a ladder at the hull of a pilot boat at low tide", "Barry Lewis", "CC BY 2.0"),
    photo("f186390721", [500, 960, 0], "A three-blade propeller on the leg of an outboard motor", "Shixart1985", "CC BY 2.0"),
  ],
  steps: [
    photo("f111626724", [500, 960], "A sailing yacht lifted out of the water by a blue boat hoist at a marina", "ITookSomePhotos", "CC BY-SA 4.0"),
    photo("f496447", [500, 960], "Two workers in hard hats checking the bow of a hull from a small boat", "Stan Shebs", "CC BY-SA 3.0"),
    photo("f179235571", [500, 960, 0, 1920], "Three motor boats running across deep blue water off a rocky coast", "Nathannn20", "CC BY-SA 4.0"),
  ],
  about: photo("f31622000", [500, 960, 1920], "Jounieh Bay on the Lebanese coast, seen from the hills above", "Freedom's Falcon", "CC BY-SA 3.0"),
  close: photo("f30154457", [500, 960, 1920], "Yachts moored at Zaitunay Bay in Beirut at night, with the lit towers behind", "husseinabdallah on Flickr", "CC BY 2.0"),
};

/** One picture slot: the company's own upload when there is one, else the stand-in. */
export type Slot = { src: string; srcSet?: string; portrait?: string; alt: string; standIn: boolean; credit?: string };

export function slot(own: string | null, ownAlt: string, fallback: Photo): Slot {
  if (own) return { src: own, alt: ownAlt, standIn: false };
  return { src: fallback.src, srcSet: fallback.srcSet, portrait: fallback.portrait, alt: fallback.alt, standIn: true, credit: `${fallback.alt.split(",")[0]}: ${fallback.by}, ${fallback.licence}` };
}
