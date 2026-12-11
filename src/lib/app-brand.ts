// The customer app carries the name of the company the customer came from (D-100): a link from the Eliche Radice
// website opens it as Eliche Radice, one from Xpert Marine as Xpert Marine. With no company known it shows both.
// Kept free of server imports: the proxy reads it too.

export type AppBrand = "eliche-radice" | "xpert-marine";
export const BRAND_COOKIE = "mos_co";
export const BRAND_PARAM = "co";
export const asBrand = (v: unknown): AppBrand | null => (v === "eliche-radice" || v === "xpert-marine" ? v : null);

/** A link into the app that opens it under one company's name. */
export const appLink = (path: string, brand: AppBrand) => `${path}${path.includes("?") ? "&" : "?"}${BRAND_PARAM}=${brand}`;
