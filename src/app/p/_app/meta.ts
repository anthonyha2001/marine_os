import type { Metadata } from "next";
import { INTERFACE_NAME, type AppInterface } from "@/lib/app-interface";

/** What a page of the customer app installs: My boat or Boat rentals, each with its own name and start (D-090, D-098). */
export const appMeta = (which: AppInterface): Metadata => ({
  manifest: which === "rent" ? "/p/rent.webmanifest" : "/p/manifest.webmanifest",
  appleWebApp: { capable: true, title: INTERFACE_NAME[which], statusBarStyle: "black-translucent" },
});
