import { Suspense } from "react";
import type { Metadata } from "next";
import { CompanyLogo } from "@/components/company-logo";
import { FeedbackProvider } from "@/components/feedback";
import { appLink } from "@/lib/app-brand";
import { appBrand } from "@/lib/data/app-brand";
import { COMPANIES } from "@/lib/permissions";
import "./app.css";
import { OfflineNote } from "./_app/offline";

/** The app installs under the name and logo of the company the customer came from, else as the shared app (D-100). */
export async function generateMetadata(): Promise<Metadata> {
  const brand = await appBrand();
  const name = brand ? COMPANIES[brand].name : "My boat";
  return {
    title: brand ? `${name} · Customer app` : "Customer portal · Xpert Marine & Eliche Radice",
    robots: { index: false, follow: false },
    manifest: brand ? appLink("/p/manifest.webmanifest", brand) : "/p/manifest.webmanifest",
    appleWebApp: { capable: true, title: name, statusBarStyle: "black-translucent" },
    ...(brand === "xpert-marine" ? { icons: { apple: "/icons/xm-apple-touch-icon.png" } } : {}),
  };
}

async function Shell({ children }: { children: React.ReactNode }) {
  const brand = await appBrand();
  return (
    <div data-company={brand ?? "xpert-marine"} className="min-h-screen overflow-x-clip bg-background">
      <OfflineNote />
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          {brand ? (
            // eslint-disable-next-line @next/next/no-img-element -- the trimmed logo fills the bar
            <img src={COMPANIES[brand].mark} alt={COMPANIES[brand].name} className="h-10 w-auto" />
          ) : (
            <div className="flex items-center gap-4">
              <CompanyLogo slug="xpert-marine" className="h-9 w-auto" />
              <span className="h-6 w-px bg-border" aria-hidden />
              <CompanyLogo slug="eliche-radice" className="h-9 w-auto" />
            </div>
          )}
          <span className="text-xs text-muted">{brand ? COMPANIES[brand].name : "Customer portal"}</span>
        </div>
      </header>
      <FeedbackProvider>
        <main>{children}</main>
      </FeedbackProvider>
    </div>
  );
}

/** Customer-facing pages (private links): the company's logo, or both when none is known; no staff menus. */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
