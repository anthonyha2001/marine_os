// The customer app has two interfaces (D-098, D-100): "boat" for people whose boat we look after, "rent" for people who
// rent one of ours. Each has its own menu, home and look; a customer with both kinds of records gets a switch.

export type AppInterface = "boat" | "rent";
export type CustomerKinds = { boat: boolean; rent: boolean };

/** The interface last used on this device (not secret, written by the app itself). */
export const INTERFACE_COOKIE = "mos_app";
export const INTERFACE_NAME: Record<AppInterface, string> = { boat: "My boat", rent: "Boat rentals" };

export const asInterface = (v: unknown): AppInterface | null => (v === "boat" || v === "rent" ? v : null);

/** Where the app opens: the customer's own records decide; with both kinds, or none yet, the last one used. */
export function homeInterface(kinds: CustomerKinds, last: unknown): AppInterface {
  if (kinds.boat !== kinds.rent) return kinds.boat ? "boat" : "rent";
  return asInterface(last) ?? "boat";
}

const RENT = ["rent", "rentals"];
const SHARED = ["messages", "profile"];

/** The interface a page belongs to; null for the pages both have (messages, my details). */
export function pageInterface(pathname: string): AppInterface | null {
  const section = pathname.split("/")[3] ?? "";
  if (SHARED.includes(section)) return null;
  return RENT.includes(section) ? "rent" : "boat";
}

/** First page of an interface. The boat home names itself, so it is never sent on to the rentals. */
export const interfaceHome = (token: string, which: AppInterface, hasTrips: boolean) => (which === "boat" ? `/p/${token}?app=boat` : `/p/${token}/${hasTrips ? "rentals" : "rent"}`);
