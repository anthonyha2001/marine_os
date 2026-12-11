import type { Metadata } from "next";

/** Every page of the customer app installs the same app (D-090). */
export const APP_META: Metadata = {
  manifest: "/p/manifest.webmanifest",
  appleWebApp: { capable: true, title: "My boat", statusBarStyle: "black-translucent" },
};
