import { appManifest } from "@/lib/app-manifest";

/** My boat: the customer app for people whose boat we look after (D-090, D-098). */
export function GET() {
  return appManifest("boat");
}
