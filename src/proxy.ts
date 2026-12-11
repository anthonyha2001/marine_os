// Runs before every request: keeps logged-out visitors on the login page.
// Role and company checks happen server-side in src/lib/auth.ts.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { siteForHost } from "@/lib/site-domains";
import { BRAND_COOKIE, BRAND_PARAM, asBrand } from "@/lib/app-brand";

const PUBLIC_PATHS = ["/login"];
// For search engines (D-089): which pages may be indexed and where the public websites' pages are. No data.
const CRAWLER_FILES = ["/robots.txt", "/sitemap.xml"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const site = siteForHost(request.headers.get("host"));
  if (CRAWLER_FILES.includes(pathname)) return NextResponse.next();
  // Scheduled jobs (D-091) check their own secret.
  if (pathname.startsWith("/api/cron/")) return NextResponse.next();
  // D-105: a boat's calendar feed; calendar apps can't log in, the long secret in the address is the key
  if (pathname.startsWith("/api/rentals/calendar/")) return NextResponse.next();
  if (site) {
    if (pathname.startsWith("/site-media/") || pathname.startsWith("/_next/") || pathname.startsWith("/logos/") || pathname.startsWith("/icons/")) return NextResponse.next();
    return NextResponse.rewrite(new URL(`/site/${site}${pathname === "/" ? "" : pathname}${search}`, request.url));
  }
  // The customer app opened from a company's website (D-100): remember that company on this device, then drop the mark.
  const brand = pathname.startsWith("/p/") && !pathname.endsWith(".webmanifest") ? asBrand(request.nextUrl.searchParams.get(BRAND_PARAM)) : null;
  if (brand) {
    const url = request.nextUrl.clone();
    url.searchParams.delete(BRAND_PARAM);
    const res = NextResponse.redirect(url);
    res.cookies.set(BRAND_COOKIE, brand, { path: "/p", maxAge: 365 * 24 * 60 * 60, sameSite: "lax" });
    return res;
  }
  // Customer portal, shared offers and the public websites: no login.
  if (pathname.startsWith("/p/") || pathname.startsWith("/site/") || pathname.startsWith("/site-media/")) return NextResponse.next();
  const loggedIn = Boolean(await verifySession(request.cookies.get(SESSION_COOKIE)?.value));
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!loggedIn && !isPublic) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (loggedIn && isPublic) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next internals and static files (logos, favicon, the websites' stand-in photographs).
  matcher: ["/((?!_next/static|_next/image|logos/|icons/|fonts/|site-photos/|favicon.ico|manifest.webmanifest|sw.js).*)"],
};
