import { INTERFACE_NAME, type AppInterface } from "@/lib/app-interface";

// The two installable customer apps (D-090, D-098). Both live under /p/, each with its own id, name and start.
const APPS: Record<AppInterface, { id: string; start: string; description: string; color: string; categories: string[] }> = {
  // The first app's id stays as it was, so phones that installed it keep it. It opens where the customer's records say.
  boat: { id: "/p/start", start: "/p/start", description: "Your boat's work, invoices, offers, appointments and messages.", color: "#0a1929", categories: ["business", "lifestyle"] },
  rent: { id: "/p/rent", start: "/p/start?for=rent", description: "Rent a boat for a day or a few hours, and follow your trips.", color: "#0b6f6a", categories: ["travel", "lifestyle"] },
};

export function appManifest(which: AppInterface) {
  const app = APPS[which];
  return Response.json(
    {
      id: app.id,
      name: `${INTERFACE_NAME[which]} · Eliche Radice & Xpert Marine`,
      short_name: INTERFACE_NAME[which],
      description: app.description,
      start_url: app.start,
      scope: "/p/",
      display: "standalone",
      orientation: "portrait",
      background_color: app.color,
      theme_color: app.color,
      categories: app.categories,
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
