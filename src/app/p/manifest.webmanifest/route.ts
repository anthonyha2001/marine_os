// The customer app (D-090): one app for every customer of both companies. It opens on /p/start, which
// takes a signed-in customer straight to their account and anyone else to Rent, Sign in or Create an account.
export function GET() {
  return Response.json(
    {
      id: "/p/start",
      name: "Eliche Radice & Xpert Marine",
      short_name: "My boat",
      description: "Rent a boat, follow your trips, and see your boat's work, invoices, offers, appointments and messages.",
      start_url: "/p/start",
      scope: "/p/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#0a1929",
      theme_color: "#0a1929",
      categories: ["travel", "lifestyle", "business"],
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
