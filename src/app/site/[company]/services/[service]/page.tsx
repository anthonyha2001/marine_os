import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSite } from "@/lib/data/website";
import { isCompanySlug } from "@/lib/permissions";
import { sitePageMetadata, siteUrl } from "../../seo";
import { siteContext } from "../../site";
import { ErService } from "../../_er/render";

// A page for each service of the Eliche Radice site (D-092). Its address comes from the service title.

export async function generateMetadata({ params }: PageProps<"/site/[company]/services/[service]">): Promise<Metadata> {
  const { company, service } = await params;
  if (!isCompanySlug(company)) return {};
  const found = (await getSite(company)).services.find((s) => s.published && s.slug === service);
  if (!found) return {};
  const meta = await sitePageMetadata(company, "services", { title: found.title, description: found.description });
  const url = siteUrl(company, `services/${found.slug}`);
  return { ...meta, title: found.title, description: found.description, alternates: { canonical: url }, openGraph: { ...meta.openGraph, title: found.title, description: found.description, url } };
}

async function Service({ params }: { params: Promise<{ company: string; service: string }> }) {
  const [{ site, base, visible }, { service }] = await Promise.all([siteContext(params), params]);
  if (!visible) return null;
  const found = site.slug === "eliche-radice" ? site.services.find((s) => s.published && s.slug === service) : undefined;
  if (!found) notFound();
  return <ErService site={site} base={base} service={found} />;
}

export default function ServicePage({ params }: PageProps<"/site/[company]/services/[service]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Service params={params} />
    </Suspense>
  );
}
