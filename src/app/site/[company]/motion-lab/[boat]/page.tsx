import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ruler, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { SplitReveal } from "@/components/site-motion/motion";
import { Morph } from "@/components/site-motion/morph";
import "@/components/site-motion/site-motion.css";
import { siteContext } from "../../site";
import { labBoat } from "../boats";

// Motion lab, boat page: the card's photograph morphs into this hero (D-079). Staff only, stand-in data.

async function Boat({ params }: { params: Promise<{ company: string; boat: string }> }) {
  const p = await params;
  const { base } = await siteContext(Promise.resolve({ company: p.company }));
  const user = await getCurrentUser();
  const boat = labBoat(p.boat);
  if (!user || !boat) notFound();
  return (
    <div className="min-h-screen bg-[var(--site-darker)] pb-24 text-white">
      <Morph name={`lab-boat-${boat.id}`}>
        <div className="h-[70svh] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={boat.src} alt={boat.alt} className="size-full object-cover" />
        </div>
      </Morph>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link href={`${base}/motion-lab#fleet`} className="mt-8 inline-flex items-center gap-2 text-sm text-white/70 underline-offset-4 hover:text-white hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to the fleet
        </Link>
        <SplitReveal className="mt-6 text-5xl font-semibold tracking-tight sm:text-7xl">{boat.name}</SplitReveal>
        <p className="mt-6 flex flex-wrap gap-6 text-white/75">
          <span className="flex items-center gap-2">
            <Users className="size-5" aria-hidden /> {boat.guests} guests
          </span>
          <span className="flex items-center gap-2">
            <Ruler className="size-5" aria-hidden /> {boat.length}
          </span>
          <span>{boat.price}</span>
        </p>
      </div>
    </div>
  );
}

export default function LabBoatPage({ params }: PageProps<"/site/[company]/motion-lab/[boat]">) {
  return (
    <Suspense fallback={null}>
      <Boat params={params} />
    </Suspense>
  );
}
