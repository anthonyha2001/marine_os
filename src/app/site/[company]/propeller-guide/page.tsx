import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sitePageMetadata } from "../seo";
import { siteContext } from "../site";
import { ErGuide } from "../_er/render";

// How to read a propeller (D-097): Eliche Radice only.

export async function generateMetadata({ params }: PageProps<"/site/[company]/propeller-guide">): Promise<Metadata> {
  const { company } = await params;
  if (company !== "eliche-radice") return {};
  return sitePageMetadata(company, "propeller-guide", { title: "How to read a propeller", description: "Diameter, pitch, blades, rotation and material explained, with a check of your propeller's pitch from your engine speed." });
}

async function Guide({ params }: { params: Promise<{ company: string }> }) {
  const { site, base, visible } = await siteContext(params);
  if (!visible) return null;
  if (site.slug !== "eliche-radice") notFound();
  return <ErGuide site={site} base={base} />;
}

export default function GuidePage({ params }: PageProps<"/site/[company]/propeller-guide">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Guide params={params} />
    </Suspense>
  );
}
