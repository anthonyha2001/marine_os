import { Suspense } from "react";
import type { Metadata } from "next";
import { sitePageMetadata } from "../seo";
import { notFound } from "next/navigation";


import { siteContext } from "../site";
import { ErPage } from "../_er/render";

export async function generateMetadata({ params }: PageProps<"/site/[company]/[page]">): Promise<Metadata> {
  const { company, page } = await params;
  return sitePageMetadata(company, page);
}

async function CustomPage({ params }: { params: Promise<{ company: string; page: string }> }) {
  const [{ site, base, visible }, { page }] = await Promise.all([siteContext(params), params]);
  if (!visible) return null;
  // Pages made in Marketing → Website → Pages (Eliche Radice for now).
  if (site.slug !== "eliche-radice") notFound();
  return <ErPage site={site} base={base} slug={page} />;
}

export default function SitePage({ params }: PageProps<"/site/[company]/[page]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CustomPage params={params} />
    </Suspense>
  );
}
