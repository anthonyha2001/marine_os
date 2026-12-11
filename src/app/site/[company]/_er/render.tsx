import { notFound } from "next/navigation";
import { MessageCircle, ShieldCheck, Smartphone } from "lucide-react";
import { findPage, type SiteData } from "@/lib/data/website";
import { ContactForm } from "../forms";
import { whatsappLink } from "../site";
import { Arrow } from "../_xm/chrome";
import { ErBlock } from "./blocks";
import { AccountForms } from "./account-forms";
import { Heading, Section, img } from "./parts";
import { bannerPhoto } from "./photos";
import { ErScenes } from "./scenes";

type Ctx = { site: SiteData; base: string };

// Every Eliche Radice page opens on a dark photograph, so each is wrapped in .cx-home: the shell then keeps
// the header see-through over it and leaves the page's motion to ErScenes, which runs after hydration.

/** A page of the Eliche Radice site: its visible blocks, top to bottom. */
export function ErPage({ site, base, slug }: Ctx & { slug: string }) {
  const page = findPage(site, slug);
  if (!page) notFound();
  const blocks = page.blocks.filter((b) => !b.hidden);
  return (
    <div className="cx-home">
      {blocks.map((b, i) => (
        <div key={b.id} id={i === 1 ? "content" : undefined}>
          <ErBlock block={b} ctx={{ site, base, slug }} />
        </div>
      ))}
      <ErScenes />
    </div>
  );
}

function SmallHero({ eyebrow, title, slug }: { eyebrow: string; title: string; slug: string }) {
  const p = bannerPhoto(slug);
  return (
    <section className="er-banner er-banner--short" data-er-banner="" aria-labelledby="er-banner-title">
      <div className="er-banner__media">
        {/* eslint-disable-next-line @next/next/no-img-element -- licensed stand-in */}
        <img className="er-banner__img" src={p.src} srcSet={p.srcSet} sizes="(orientation: portrait) 160vh, 100vw" alt={p.alt} fetchPriority="high" />
        <div className="er-banner__shade" />
      </div>
      <div className="er-banner__content">
        <div className="cx-wrap">
          <span className="er-eyebrow" data-hero-in="" data-hero-fade="">
            {eyebrow}
          </span>
          <h1 id="er-banner-title" className="er-banner__title" data-hero-in="">
            <span className="er-tl block">{title}</span>
          </h1>
        </div>
      </div>
    </section>
  );
}

/** One product: big photo, details, "Ask for a quote", and a few others. */
export function ErProduct({ site, base, product }: Ctx & { product: SiteData["listings"][number] }) {
  const photo = img(product.imageId) ?? product.imageUrl;
  const wa = whatsappLink(site.whatsapp, `Hello ${site.name}, I'd like a quote for ${product.name} (ref. ${product.code}).`);
  const others = site.listings.filter((p) => p.productId !== product.productId).slice(0, 3);
  return (
    <div className="cx-home">
      <SmallHero eyebrow={`Ref. ${product.code}`} title={product.name} slug="shop" />
      <Section tone="light">
        <a href={`${base}/shop`} className="cx-link mb-12 text-sm font-medium text-[var(--er-navy)]" data-reveal="">
          <span className="mr-2 inline-block w-4 rotate-180" aria-hidden="true">
            <Arrow />
          </span>
          Back to the shop
        </a>
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="er-product__media overflow-hidden rounded-[28px]" style={{ aspectRatio: "1" }} data-er-clip="">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={product.name} />
            ) : (
              <span className="er-product__ref" aria-hidden="true">
                {product.code}
              </span>
            )}
          </div>
          <div>
            <h2 className="er-h2" data-split="">
              {product.name}
            </h2>
            <p className="mt-4 text-xs uppercase tracking-[0.2em] text-[var(--er-ink)]/50" data-reveal="">
              Reference {product.code}
            </p>
            {product.description && (
              <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-[var(--er-ink)]/85" data-reveal="">
                {product.description}
              </p>
            )}
            <div className="mt-8 flex flex-wrap gap-3 text-sm text-[var(--er-ink)]/70" data-reveal="">
              <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 ring-1 ring-black/5">
                <ShieldCheck className="size-4 text-[var(--er-gold)]" aria-hidden /> Advice on the right size
              </span>
              <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 ring-1 ring-black/5">
                <Smartphone className="size-4 text-[var(--er-gold)]" aria-hidden /> Follow your order in the app
              </span>
            </div>
            <div className="er-card mt-10" data-reveal="">
              <p className="er-card__title">Price on request</p>
              <p className="mb-6 mt-2 text-sm text-[var(--er-ink)]/65">Tell us about your boat and engine; we reply with the right size and a price.</p>
              <ContactForm slug={site.slug} product={{ id: product.productId, name: product.name }} />
              {wa && (
                <a href={wa} target="_blank" rel="noopener" className="mt-4 flex items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 py-3.5 text-sm font-semibold text-white">
                  <MessageCircle className="size-4" aria-hidden /> Or ask on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </Section>
      {others.length > 0 && (
        <Section tone="white">
          <Heading eyebrow="The shop" title="You may also need" />
          <div className="er-products" data-stagger="">
            {others.map((p) => {
              const ph = img(p.imageId) ?? p.imageUrl;
              return (
                <a key={p.productId} href={`${base}/catalogue/${p.code}`} className="er-product" data-cursor="Quote">
                  <div className="er-product__media">
                    {ph ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ph} alt={p.name} loading="lazy" />
                    ) : (
                      <span className="er-product__ref" aria-hidden="true">
                        {p.code}
                      </span>
                    )}
                  </div>
                  <div className="er-product__foot">
                    <span className="min-w-0">
                      <span className="er-product__name block truncate">{p.name}</span>
                      <span className="er-product__code">Ref. {p.code} · Price on request</span>
                    </span>
                    <span className="er-product__go" aria-hidden="true">
                      <Arrow />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </Section>
      )}
      <ErScenes />
    </div>
  );
}

/** My account: sign in to the customer app, or create an account. */
export function ErAccount({ site }: Ctx) {
  return (
    <div className="cx-home">
      <SmallHero eyebrow="Customer app" title="My account" slug="account" />
      <Section tone="light">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <div>
            <h2 className="er-h2" data-split="">
              Your boat, in your pocket
            </h2>
            <ul className="er-points" data-er-points="">
              {["Follow your work live: received, in progress, ready", "Your boats, engines and full service history", "Invoices, payments and statements", "Book appointments and message us", "Warranties and claims"].map((t, i) => (
                <li key={t}>
                  <b>{String(i + 1).padStart(2, "0")}</b>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-[var(--er-ink)]/60" data-reveal="">
              Once inside, add it to your phone&apos;s home screen: it works like an app.
            </p>
          </div>
          <AccountForms slug={site.slug} />
        </div>
      </Section>
      <ErScenes />
    </div>
  );
}
