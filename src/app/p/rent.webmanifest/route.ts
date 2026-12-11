import { appManifest } from "@/lib/app-manifest";

/** Boat rentals: the customer app for people who rent one of our boats (D-098). */
export function GET() {
  return appManifest("rent");
}
