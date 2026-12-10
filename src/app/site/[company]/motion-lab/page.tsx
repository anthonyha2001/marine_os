import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { HorizontalStrip, Magnetic, PhotoDevelop, PinnedChapters, SplitReveal } from "@/components/site-motion/motion";
import { Morph } from "@/components/site-motion/morph";
import "@/components/site-motion/site-motion.css";
import { siteContext } from "../site";
import { LAB_BOATS } from "./boats";

// Motion lab (phase 14, D-079): every effect of the website motion kit on one page, for the owner to
// review before phases 15-16 use them on the real pages. Staff only (signed in); stand-in boats and
// licensed stand-in photographs, said so on the page.

async function Lab({ params }: { params: Promise<{ company: string }> }) {
  const { site, base } = await siteContext(params);
  const user = await getCurrentUser();
  if (!user) notFound();
  const [hero, ...rest] = LAB_BOATS;
  return (
    <div className="bg-[var(--site-darker)] text-white">
      <p className="relative z-10 bg-amber-300 px-4 py-2 text-center text-sm font-medium text-slate-900">
        Motion lab for {site.name} staff: stand-in boats and photographs, not published.
      </p>

      {/* 1. Hero: photo develops and the headline builds, once, on load */}
      <section className="relative isolate flex min-h-[calc(100svh-2.25rem)] items-end overflow-hidden">
        <PhotoDevelop on="load" priority src={hero.src} alt={hero.alt} className="absolute inset-0 -z-10" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--site-darker)] via-[var(--site-darker)]/40 to-transparent" aria-hidden />
        <div className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 lg:pb-28">
          <SplitReveal className="max-w-4xl text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl">Boats to rent on the Lebanese coast</SplitReveal>
          <SplitReveal as="p" delay={0.5} className="mt-6 max-w-xl text-lg text-white/80">
            Half a day, a day or a week, with or without a skipper. Pick a boat, choose your dates, we confirm.
          </SplitReveal>
          <div className="mt-10 flex flex-wrap gap-4">
            <Magnetic>
              <a href="#fleet" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-slate-900 transition hover:bg-white/90 active:scale-[0.97]">
                See the fleet <ArrowRight className="size-4" aria-hidden />
              </a>
            </Magnetic>
            <Magnetic>
              <a href="#story" className="inline-flex h-12 items-center rounded-full border border-white/30 px-6 font-semibold transition hover:bg-white/10 active:scale-[0.97]">
                How it works
              </a>
            </Magnetic>
          </div>
        </div>
      </section>

      {/* 2. Pinned chapters */}
      <section id="story" className="bg-[#f4f1ea] text-slate-900">
        <PinnedChapters
          eyebrow="How it works"
          chapters={[
            { title: "Choose a boat", text: "Every boat shows its guests, length, what is on board and the full price before you ask.", src: rest[0].src, alt: rest[0].alt },
            { title: "Pick your dates", text: "Half day, full day or a week. The calendar only offers the days the boat is free.", src: rest[1].src, alt: rest[1].alt },
            { title: "We confirm", text: "The office checks the weather and the boat, then confirms. You pay and leave the deposit at the dock.", src: rest[2].src, alt: rest[2].alt },
            { title: "Step aboard", text: "Fuel, engine hours and the hull are checked with you before you leave and when you return.", src: hero.src, alt: hero.alt },
          ]}
        />
      </section>

      {/* 3. Sideways fleet, cards morph into their page */}
      <section id="fleet" className="py-20 lg:py-0">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:pt-24">
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">The fleet</h2>
          <p className="mt-3 max-w-lg text-white/70">Open a boat: its photograph carries you to its page.</p>
        </div>
        <div className="mt-10 lg:mt-12 lg:pb-24">
          <HorizontalStrip label="Boats">
            {LAB_BOATS.map((b) => (
              <div key={b.id} role="listitem" className="w-[78vw] shrink-0 snap-start sm:w-[26rem]">
              <Link href={`${base}/motion-lab/${b.id}`} className="group block">
                <Morph name={`lab-boat-${b.id}`}>
                  <div className="aspect-[4/5] overflow-hidden rounded-2xl">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={b.src} alt={b.alt} className="size-full object-cover transition duration-700 group-hover:scale-[1.03]" />
                  </div>
                </Morph>
                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <h3 className="text-xl font-semibold">{b.name}</h3>
                  <span className="text-sm text-white/70">{b.price}</span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-white/60">
                  <Users className="size-4" aria-hidden /> {b.guests} guests · {b.length}
                </p>
              </Link>
              </div>
            ))}
          </HorizontalStrip>
        </div>
      </section>

      {/* 4. A photograph that develops with the scroll */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <h2 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Serviced in our own workshop before every season.</h2>
        <PhotoDevelop src={rest[2].src} alt={rest[2].alt} className="mt-12 aspect-[16/9] rounded-none" />
      </section>

      <p className="mx-auto max-w-6xl px-4 pb-10 text-xs text-white/60 sm:px-6">
        Photographs: Noah Wulf (2), Liridon, CC BY-SA 4.0; Charles Ian Norman Venn, CC BY 4.0; via Wikimedia Commons.
      </p>
    </div>
  );
}

export default function MotionLabPage({ params }: PageProps<"/site/[company]/motion-lab">) {
  return (
    <Suspense fallback={null}>
      <Lab params={params} />
    </Suspense>
  );
}
