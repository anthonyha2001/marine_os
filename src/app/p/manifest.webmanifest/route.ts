import type { NextRequest } from "next/server";
import { asBrand, appLink } from "@/lib/app-brand";
import { COMPANIES } from "@/lib/permissions";

// The customer app (D-090): one app for every customer, opening on /p/start, which takes a signed-in customer to
// their account. Opened from a company's website it installs under that company's name and logo (D-100); phones
// that installed it before keep the app as it was (same id, both names).
const ICONS = {
  "eliche-radice": ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"],
  "xpert-marine": ["/icons/xm-icon-192.png", "/icons/xm-icon-512.png", "/icons/xm-icon-maskable-512.png"],
} as const;

export function GET(request: NextRequest) {
  const brand = asBrand(request.nextUrl.searchParams.get("co"));
  const [i192, i512, mask] = ICONS[brand ?? "eliche-radice"];
  return Response.json(
    {
      id: brand ? `/p/app/${brand}` : "/p/start",
      name: brand ? COMPANIES[brand].name : "Eliche Radice & Xpert Marine",
      short_name: brand ? COMPANIES[brand].name : "My boat",
      description: "Your boat's work, invoices, offers and messages, and boats to rent, with your trips.",
      start_url: brand ? appLink("/p/start", brand) : "/p/start",
      scope: "/p/",
      display: "standalone",
      orientation: "portrait",
      background_color: brand === "xpert-marine" ? "#0b1f3a" : "#0a1929",
      theme_color: brand === "xpert-marine" ? "#0b1f3a" : "#0a1929",
      categories: ["travel", "lifestyle", "business"],
      icons: [
        { src: i192, sizes: "192x192", type: "image/png", purpose: "any" },
        { src: i512, sizes: "512x512", type: "image/png", purpose: "any" },
        { src: mask, sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
