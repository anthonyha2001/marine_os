import { notFound } from "next/navigation";
import { Clock, MessageCircle, ShieldCheck, Smartphone } from "lucide-react";
import { findPage, type SiteData } from "@/lib/data/website";
import { blockData } from "@/lib/website-blocks";
import { ContactForm } from "../forms";
import { whatsappLink } from "../site";
import { Arrow } from "../_xm/chrome";
import { ErBlock, Picture } from "./blocks";
import { AccountForms } from "./account-forms";
import { Button, Heading, Section, img } from "./parts";
import { ER_SERVICE_PHOTOS, bannerPhoto } from "./photos";
import { StandIn } from "../_xm/stand-in";
import { ErScenes } from "./scenes";
import { emptyCollection } from "./empty";

type Ctx = { site: SiteData; base: string };

// Every Eliche Radice page opens on a dark photograph, so each is wrapped in .cx-home: the shell then keeps
// the header see-through over it and leaves the page's motion to ErScenes, which runs after hydration.

/** A page of the Eliche Radice site: its visible blocks, top to bottom. */
export function ErPage({ site, base, slug }: Ctx & { slug: string }) {
  const page = findPage(site, slug);
  if (!page) notFound();
  const blocks = page.blocks.filter((b) => !b.hidden);
  const empty = emptyCollection(page, site);
  const lead = empty ? blocks.findIndex((b) => b.type === "hero") : -1;
  return (
    <div className="cx-home">
      {blocks.map((b, i) => (
        <div key={b.id} id={i === 1 ? "content" : undefined}>
          <ErBlock block={b} ctx={{ site, base, slug }} />
          {empty && i === Math.max(lead, 0) && <EmptyCollection kind={empty} site={site} base={base} />}
        </div>
      ))}
      <ErScenes />
    </div>
  );
}

const EMPTY_TEXT = {
  shop: {
    eyebrow: "The shop",
    title: "Our catalogue is being prepared",
    text: "Propellers, shafts and parts will be listed here. Until then, tell us what you need: we find it and send you a quote.",
    ask: "Ask for a part",
    wa: "Hello, I'm looking for a part: ",
  },
  gallery: {
    eyebrow: "Our work",
    title: "Our project gallery is being prepared",
    text: "Photos of propellers we have repaired and balanced will appear here. Meanwhile, send us a photo of yours and we tell you what it needs.",
    ask: "Send us a photo",
    wa: "Hello, here is a photo of my propeller: ",
  },
} as const;

/** What an empty shop or gallery says instead of nothing: plainly, with a way to get help now. */
function EmptyCollection({ kind, site, base }: { kind: "shop" | "gallery"; site: SiteData; base: string }) {
  const t = EMPTY_TEXT[kind];
  const wa = whatsappLink(site.whatsapp, t.wa);
  return (
    <Section tone="light">
      <div className="er-empty">
        <Heading eyebrow={t.eyebrow} title={t.title} intro={t.text} />
        <div className="er-btns" data-reveal="">
          <Button href="/contact" label={t.ask} base={base} />
          {wa && <Button href={wa} label="WhatsApp us" variant="secondary" base={base} />}
        </div>
      </div>
    </Section>
  );
}

function SmallHero({ eyebrow, title, slug }: { eyebrow: string; title: string; slug: string }) {
  const p = bannerPhoto(slug);
  return (
    <section className="er-banner er-banner--short" data-er-banner="" aria-labelledby="er-banner-title">
      <div className="er-banner__media">
        <StandIn photo={p} className="er-banner__img" sizes="(orientation: portrait) 160vh, 100vw" priority fullScreen />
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

const pad = (n: number) => String(n).padStart(2, "0");

/** One service (D-092): what it is, how long, the steps, questions, a quote with photos, and the other services.
 * Everything below the description shows only when the owner filled it in. */
export function ErService({ site, base, service }: Ctx & { service: SiteData["services"][number] }) {
  const services = site.services.filter((x) => x.published);
  const at = services.findIndex((x) => x.id === service.id);
  const others = services.filter((x) => x.id !== service.id).slice(0, 3);
  const wa = whatsappLink(site.whatsapp, `Hello ${site.name}, I'd like a quote for ${service.title}.`);
  return (
    <div className="cx-home">
      <SmallHero eyebrow="Service" title={service.title} slug="services" />
      <Section tone="light">
        <a href={`${base}/services`} className="cx-link mb-12 text-sm font-medium text-[var(--er-navy)]" data-reveal="">
          <span className="mr-2 inline-block w-4 rotate-180" aria-hidden="true">
            <Arrow />
          </span>
          All services
        </a>
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <div className="er-product__media overflow-hidden rounded-[28px]" style={{ aspectRatio: "4 / 3" }} data-er-clip="">
              <Picture own={img(service.imageId)} fallback={ER_SERVICE_PHOTOS[Math.max(at, 0) % ER_SERVICE_PHOTOS.length]} sizes="(max-width: 1023px) 100vw, 50vw" alt={service.title} />
            </div>
            <h2 className="er-h2 mt-12" data-split="">
              {service.title}
            </h2>
            <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-[var(--er-ink)]/85" data-reveal="">
              {service.description}
            </p>
            {service.details && (
              <p className="mt-6 whitespace-pre-line leading-relaxed text-[var(--er-ink)]/75" data-reveal="">
                {service.details}
              </p>
            )}
            <a href={`${base}/propeller-guide`} className="cx-link mt-8 inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--er-navy)]" data-reveal="">
              How to read a propeller
              <span className="ml-2 inline-block w-4" aria-hidden="true">
                <Arrow />
              </span>
            </a>
            {service.duration && (
              <div className="er-service__facts mt-8 text-sm text-[var(--er-ink)]/70" data-reveal="">
                <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 ring-1 ring-black/5">
                  <Clock className="size-4 text-[var(--er-gold)]" aria-hidden /> {service.duration}
                </span>
              </div>
            )}
          </div>
          <div id="quote">
            <div className="er-card" data-reveal="">
              <p className="er-card__title">Ask for a quote</p>
              <p className="mb-6 mt-2 text-sm text-[var(--er-ink)]/65">Tell us about your boat and send a few photos; we reply with what it needs and a price.</p>
              <ContactForm slug={site.slug} service={{ slug: service.slug, name: service.title }} />
              {wa && (
                <a href={wa} target="_blank" rel="noopener" className="mt-4 flex items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 py-3.5 text-sm font-semibold text-white">
                  <MessageCircle className="size-4" aria-hidden /> Or ask on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </Section>
      {service.steps.length > 0 && (
        <Section tone="white">
          <Heading eyebrow="How it works" title="Step by step" />
          <ol className="er-steps" data-stagger="">
            {service.steps.map((st, i) => (
              <li key={i} className="er-step">
                <span className="er-row__num">{pad(i + 1)}</span>
                <h3>{st.title}</h3>
                {st.text ? <p>{st.text}</p> : <span />}
              </li>
            ))}
          </ol>
        </Section>
      )}
      {service.faq.length > 0 && (
        <Section tone="light">
          <div className="er-faq__grid">
            <Heading eyebrow="Questions" title={`About ${service.title.toLowerCase()}`} />
            <div className="er-faq" data-stagger="">
              {service.faq.map((q, n) => (
                <details key={n}>
                  <summary>
                    {q.q}
                    <i aria-hidden="true" />
                  </summary>
                  <p className="whitespace-pre-line">{q.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>
      )}
      {others.length > 0 && (
        <Section tone="white">
          <Heading eyebrow="Services" title="We also do" />
          <ol className="er-rows" data-stagger="">
            {others.map((x) => (
              <li key={x.id} className="er-row">
                <span className="er-row__num">{pad(services.indexOf(x) + 1)}</span>
                <h3>
                  <a href={`${base}/services/${x.slug}`} className="er-row__link">
                    {x.title}
                  </a>
                </h3>
                <p>{x.description}</p>
              </li>
            ))}
          </ol>
        </Section>
      )}
      <ErScenes />
    </div>
  );
}

/** The propeller guide as a page of its own (D-097). */
export function ErGuide({ site, base }: Ctx) {
  const block = (id: string, type: "propellerGuide" | "cta", data: Record<string, unknown>) => ({ id, type, hidden: false, data: blockData(type, data) });
  return (
    <div className="cx-home">
      <SmallHero eyebrow="Propeller guide" title="How to read a propeller" slug="propeller-guide" />
      <div id="content">
        <ErBlock block={block("guide", "propellerGuide", { eyebrow: "The basics", title: "Six things to know" })} ctx={{ site, base, slug: "propeller-guide" }} />
        <ErBlock block={block("guide-cta", "cta", { title: "Not sure what your boat needs?", text: "Send us the numbers stamped on your propeller and a photo; we tell you what fits.", primaryLabel: "Ask us", primaryLink: "/contact", secondaryLabel: "Book an appointment", secondaryLink: "/book" })} ctx={{ site, base, slug: "propeller-guide" }} />
      </div>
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
