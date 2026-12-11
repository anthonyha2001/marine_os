import Link from "next/link";
import { connection } from "next/server";
import { BadgeCheck, BellRing, CalendarCheck, MessageCircle, Sailboat, Smartphone, Users } from "lucide-react";
import { APPOINTMENT_SLOTS } from "@/lib/data/portal";
import type { SiteBlock, SiteData } from "@/lib/data/website";
import { businessToday } from "@/lib/dates";
import { publicBoats } from "@/lib/data/rentals";
import { rentalUsd } from "@/lib/rentals";
import { BookingForm, ContactForm } from "../forms";
import { whatsappLink } from "../site";
import { Arrow } from "../_xm/chrome";
import type { Photo } from "../_xm/photos";
import { StandIn } from "../_xm/stand-in";
import { CountUp } from "./motion";
import { BeforeAfter, SnapGallery } from "./gallery";
import { Button, Heading, Section, TitleLines, img, list, resolveLink, toneOf, videoSource } from "./parts";
import { ER_PHOTOS, ER_SERVICE_PHOTOS, bannerPhoto } from "./photos";

// The page-builder blocks of the Eliche Radice site, cinematic direction (D-082). Each block draws from its
// saved fields only; a block whose photo field is empty shows a licensed stand-in (./photos.ts) until the
// company uploads its own. Motion comes from the data- attributes, run by ./scenes.tsx after hydration.

type Ctx = { site: SiteData; base: string; slug?: string };
type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const pad = (n: number) => String(n).padStart(2, "0");

/** A block's own photo, or the stand-in (with its sizes) when it has none. Full-screen photos on a tall phone are cropped from the
 * middle of a wide image, so they ask for one about 1.6 screen-heights wide ("(orientation: portrait) 160vh"). */
export function Picture({ own, fallback, className, sizes = "(orientation: portrait) 160vh, 100vw", alt = "", priority = false }: { own: string | null; fallback: Photo; className?: string; sizes?: string; alt?: string; priority?: boolean }) {
  return own ? (
    // eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media
    <img src={own} alt={alt} className={className} loading={priority ? "eager" : "lazy"} decoding="async" />
  ) : (
    <StandIn photo={fallback} sizes={sizes} alt={alt || fallback.alt} className={className} priority={priority} fullScreen={sizes.includes("orientation: portrait")} />
  );
}

/** Draws one block of a page. Blocks with nothing to show (e.g. no numbers yet) draw nothing. */
export function ErBlock({ block, ctx }: { block: SiteBlock; ctx: Ctx }) {
  const d = block.data;
  switch (block.type) {
    case "hero":
      return d.size === "full" ? <Hero d={d} ctx={ctx} /> : <Banner d={d} ctx={ctx} />;
    case "stats":
      return <Stats d={d} />;
    case "services":
      return <Services d={d} ctx={ctx} />;
    case "products":
      return <Products d={d} ctx={ctx} />;
    case "split":
      return <Split d={d} ctx={ctx} />;
    case "steps":
      return <Steps d={d} />;
    case "gallery":
      return <GalleryBlock d={d} ctx={ctx} />;
    case "testimonials":
      return <Testimonials d={d} />;
    case "faq":
      return <Faq d={d} />;
    case "portal":
      return <Portal d={d} ctx={ctx} />;
    case "charter":
      return <Charter d={d} ctx={ctx} />;
    case "cta":
      return <Cta d={d} ctx={ctx} />;
    case "contact":
      return <Contact d={d} ctx={ctx} />;
    case "booking":
      return <Booking d={d} ctx={ctx} />;
    case "text":
      return <TextBlock d={d} />;
    case "video":
      return <VideoBlock d={d} />;
    case "logos":
      return <Logos d={d} />;
    case "credentials":
      return <Credentials d={d} />;
    case "team":
      return <Team d={d} />;
    default:
      return null;
  }
}

/** Home hero: the photograph fills the screen, the title rises letter by letter, scrolling frames it. */
function Hero({ d, ctx }: { d: Row; ctx: Ctx }) {
  const video = videoSource(d.video);
  return (
    <section className="cx-hero" data-er-hero="" aria-labelledby="er-hero-title">
      <div className="cx-hero__media">
        {video?.kind === "file" ? (
          <video className="cx-hero__img" src={video.src} poster={img(d.image) ?? ER_PHOTOS.hero.src} autoPlay muted loop playsInline />
        ) : (
          <Picture own={img(d.image)} fallback={ER_PHOTOS.hero} className="cx-hero__img" priority />
        )}
        <div className="cx-hero__shade" />
        <div className="cx-hero__grain" />
      </div>
      <div className="cx-hero__content">
        <div className="cx-wrap">
          {d.eyebrow ? (
            <span className="cx-eyebrow er-hero__eyebrow" data-hero-in="" data-hero-fade="">
              {s(d.eyebrow)}
            </span>
          ) : null}
          <h1 id="er-hero-title" className="cx-hero__title" data-hero-in="">
            <TitleLines text={s(d.title) || ctx.site.name} />
          </h1>
          <div className="cx-hero__row" data-hero-in="">
            <div>
              {d.text ? (
                <p className="cx-hero__lead" data-hero-fade="">
                  {s(d.text)}
                </p>
              ) : null}
              {Boolean(d.primaryLabel || d.secondaryLabel) && (
                <div className="cx-hero__btns" data-hero-fade="">
                  <Button href={d.primaryLink} label={d.primaryLabel} base={ctx.base} />
                  <Button href={d.secondaryLink} label={d.secondaryLabel} variant="secondary" base={ctx.base} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="cx-scrollcue" aria-hidden="true">
        Scroll
        <i />
      </div>
    </section>
  );
}

/** Page banner: a shorter photograph with the page's title. */
function Banner({ d, ctx }: { d: Row; ctx: Ctx }) {
  return (
    <section className="er-banner" data-er-banner="" aria-labelledby="er-banner-title">
      <div className="er-banner__media">
        <Picture own={img(d.image)} fallback={bannerPhoto(ctx.slug ?? "")} className="er-banner__img" priority />
        <div className="er-banner__shade" />
      </div>
      <div className="er-banner__content">
        <div className="cx-wrap">
          {d.eyebrow ? (
            <span className="er-eyebrow" data-hero-in="" data-hero-fade="">
              {s(d.eyebrow)}
            </span>
          ) : null}
          <h1 id="er-banner-title" className="er-banner__title" data-hero-in="">
            <TitleLines text={s(d.title)} />
          </h1>
          {d.text ? (
            <p className="er-banner__text" data-hero-in="" data-hero-fade="">
              {s(d.text)}
            </p>
          ) : null}
          {Boolean(d.primaryLabel || d.secondaryLabel) && (
            <div className="er-btns" style={{ marginTop: 32 }} data-hero-in="" data-hero-fade="">
              <Button href={d.primaryLink} label={d.primaryLabel} base={ctx.base} />
              <Button href={d.secondaryLink} label={d.secondaryLabel} variant="secondary" base={ctx.base} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Stats({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.label);
  if (!items.length) return null;
  return (
    <Section tone={d.tone ?? "dark"} tight>
      <dl className="er-stats" style={{ "--n": Math.min(items.length, 4) } as React.CSSProperties} data-stagger="">
        {items.map((i, n) => (
          <div key={n} className="er-stat">
            <dd>{typeof i.value === "number" ? <CountUp value={i.value} suffix={s(i.suffix)} /> : `${s(i.value)}${s(i.suffix)}`}</dd>
            <dt>{s(i.label)}</dt>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Services({ d, ctx }: { d: Row; ctx: Ctx }) {
  const services = ctx.site.services.filter((x) => x.published);
  if (!services.length) return null;
  const head = (
    <div className="er-headrow">
      <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
      {d.buttonLabel ? (
        <div data-reveal="">
          <Button href={d.buttonLink} label={d.buttonLabel} variant="secondary" base={ctx.base} />
        </div>
      ) : null}
    </div>
  );
  if (d.layout === "list") {
    return (
      <Section tone={d.tone}>
        {head}
        <ol className="er-rows" data-stagger="">
          {services.map((x, i) => (
            <li key={x.id} className="er-row">
              <span className="er-row__num">{pad(i + 1)}</span>
              <h3>
                <a href={`${ctx.base}/services/${x.slug}`} className="er-row__link">
                  {x.title}
                </a>
              </h3>
              <p>{x.description}</p>
            </li>
          ))}
        </ol>
      </Section>
    );
  }
  return (
    <Section tone={d.tone}>
      {head}
      <div className="er-stack" data-er-stack="">
        {services.map((x, i) => (
          <article key={x.id} className="er-stack__card">
            <div className="er-stack__inner">
              <div className="er-stack__media">
                <Picture own={img(x.imageId)} fallback={ER_SERVICE_PHOTOS[i % ER_SERVICE_PHOTOS.length]} sizes="(max-width: 1023px) 100vw, 55vw" />
              </div>
              <div className="er-stack__body">
                <span className="er-stack__num">
                  {pad(i + 1)} / {pad(services.length)}
                </span>
                <div>
                  <h3 className="er-stack__title">{x.title}</h3>
                  {x.description ? <p className="er-stack__text">{x.description}</p> : null}
                  <a href={`${ctx.base}/services/${x.slug}`} className="er-stack__more cx-link" data-cursor="Open">
                    About this service
                    <span className="er-stack__arrow" aria-hidden="true">
                      <Arrow />
                    </span>
                  </a>
                </div>
              </div>
              <div className="er-stack__shade" />
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

function Products({ d, ctx }: { d: Row; ctx: Ctx }) {
  let products = ctx.site.listings;
  if (d.featuredOnly) products = products.filter((p) => p.featured);
  const count = Number(d.count) || 0;
  if (count > 0) products = products.slice(0, count);
  if (!products.length) return null;
  return (
    <Section tone={d.tone}>
      {Boolean(d.eyebrow || d.title || d.intro || d.buttonLabel) && (
        <div className="er-headrow">
          <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
          {d.buttonLabel ? (
            <div data-reveal="">
              <Button href={d.buttonLink} label={d.buttonLabel} variant="secondary" base={ctx.base} />
            </div>
          ) : null}
        </div>
      )}
      <div className="er-products" data-stagger="">
        {products.map((p) => {
          const photo = img(p.imageId) ?? p.imageUrl;
          return (
            <Link key={p.productId} href={`${ctx.base}/catalogue/${p.code}`} className="er-product" data-cursor="Quote">
              <div className="er-product__media">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={p.name} loading="lazy" />
                ) : (
                  <span className="er-product__ref" aria-hidden="true">
                    {p.code}
                  </span>
                )}
                {p.featured && <span className="er-product__tag">Featured</span>}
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
            </Link>
          );
        })}
      </div>
    </Section>
  );
}

function Split({ d, ctx }: { d: Row; ctx: Ctx }) {
  const points = list<Row>(d.points).filter((p) => p.text);
  if (!d.title && !d.text) return null;
  const fallback = ctx.slug === "about" ? ER_PHOTOS.running : ER_PHOTOS.story;
  return (
    <Section tone={d.tone}>
      <div className={`er-split${d.side === "left" ? "" : " er-split--flip"}`}>
        <figure className="er-split__media" data-er-clip="" style={{ margin: 0 }}>
          <Picture own={img(d.image)} fallback={fallback} sizes="(max-width: 1023px) 100vw, 50vw" />
        </figure>
        <div className="er-split__body">
          <Heading eyebrow={d.eyebrow} title={d.title} />
          {d.text ? (
            <div className="er-prose" data-reveal="">
              {s(d.text)
                .split(/\n\s*\n/)
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
            </div>
          ) : null}
          {points.length > 0 && (
            <ul className="er-points" data-er-points="">
              {points.map((p, i) => (
                <li key={i}>
                  <b>{pad(i + 1)}</b>
                  <span>{s(p.text)}</span>
                </li>
              ))}
            </ul>
          )}
          {d.buttonLabel ? (
            <div className="er-btns" style={{ marginTop: 40 }} data-reveal="">
              <Button href={d.buttonLink} label={d.buttonLabel} base={ctx.base} />
            </div>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

function Steps({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.title);
  if (!items.length) return null;
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
      <ol className="er-steps" style={{ "--n": Math.min(items.length, 4) } as React.CSSProperties} data-er-steps="">
        <span className="er-steps__line" aria-hidden="true">
          <i />
        </span>
        {items.map((i, n) => (
          <li key={n} className="er-step">
            <span className="er-step__num" aria-hidden="true">
              {pad(n + 1)}
            </span>
            <h3>{s(i.title)}</h3>
            {i.text ? <p>{s(i.text)}</p> : null}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function GalleryBlock({ d, ctx }: { d: Row; ctx: Ctx }) {
  let items = ctx.site.gallery.filter((g) => g.published && g.imageId);
  const count = Number(d.count) || 0;
  if (count > 0) items = items.slice(0, count);
  if (!items.length) return null;
  const pairs = items.filter((g) => g.beforeImageId).map((g) => ({ id: g.id, before: img(g.beforeImageId)!, after: img(g.imageId)!, title: g.title, caption: g.caption }));
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
      <SnapGallery items={items.map((g) => ({ src: img(g.imageId)!, title: g.title, caption: g.caption }))} />
      {pairs.length > 0 && (
        <div className="ba-head">
          <span className="er-eyebrow" data-reveal="">
            Before and after
          </span>
          <BeforeAfter pairs={pairs} />
        </div>
      )}
      {d.buttonLabel ? (
        <div className="er-btns" style={{ marginTop: 48 }} data-reveal="">
          <Button href={d.buttonLink} label={d.buttonLabel} variant="secondary" base={ctx.base} />
        </div>
      ) : null}
    </Section>
  );
}

function Testimonials({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.quote);
  if (!items.length) return null;
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} />
      <div className="er-quotes" data-stagger="">
        {items.map((i, n) => (
          <figure key={n} className="er-quote">
            <blockquote>“{s(i.quote)}”</blockquote>
            <figcaption>
              <b>{s(i.name)}</b>
              {i.boat ? <span>{s(i.boat)}</span> : null}
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function Faq({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.q);
  if (!items.length) return null;
  return (
    <Section tone={d.tone}>
      <div className="er-faq__grid">
        <Heading eyebrow={d.eyebrow} title={d.title || "Questions"} />
        <div className="er-faq" data-stagger="">
          {items.map((i, n) => (
            <details key={n}>
              <summary>
                {s(i.q)}
                <i aria-hidden="true" />
              </summary>
              <p>{s(i.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

function Portal({ d, ctx }: { d: Row; ctx: Ctx }) {
  const items = list<Row>(d.items).filter((i) => i.title);
  const icons = [Sailboat, BellRing, CalendarCheck, MessageCircle, Smartphone, Users];
  const photo = img(d.image);
  return (
    <Section tone="dark">
      <div className="er-portal">
        <div>
          <Heading eyebrow={d.eyebrow} title={d.title} intro={d.text} />
          <div className="er-btns" data-reveal="">
            <Button href="/account" label="Open my account" base={ctx.base} />
            <Button href="/account#new" label="Create my account" variant="secondary" base={ctx.base} />
          </div>
          {items.length > 0 && (
            <div className="er-feats" data-stagger="">
              {items.map((i, n) => {
                const Icon = icons[n % icons.length];
                return (
                  <div key={n} className="er-feat">
                    <Icon aria-hidden />
                    <strong>{s(i.title)}</strong>
                    {i.text ? <span>{s(i.text)}</span> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="er-portal__visual" data-er-phone="">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="w-full rounded-[28px] object-cover" style={{ aspectRatio: "4 / 5" }} />
          ) : (
            <div className="er-phone" aria-hidden="true">
              <div className="er-phone__glow" />
              <div className="er-phone__screen">
                <span className="er-phone__notch" />
                <span className="er-phone__hi">{ctx.site.name}</span>
                <span className="er-phone__title">Your work</span>
                <div className="er-phone__card">
                  <small>Work order</small>
                  <b>Propeller repair</b>
                  <ul className="er-track">
                    {["Received", "Inspection & quote", "Repair & balancing", "Ready"].map((t, i) => (
                      <li key={t} className={i < 2 ? "is-on" : undefined}>
                        <i />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="er-phone__row">
                  <div className="er-phone__tile">
                    Your boats<b>Engines & history</b>
                  </div>
                  <div className="er-phone__tile">
                    Invoices<b>Statements</b>
                  </div>
                </div>
                <div className="er-phone__tile">
                  Messages<b>Ask us anything</b>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

async function Charter({ d, ctx }: { d: Row; ctx: Ctx }) {
  const yachts = list<Row>(d.items).filter((i) => i.name);
  // D-088: once boats are open for booking, the charter block shows them and leads to booking; the "coming soon"
  // status and the waiting list are only for a fleet not open yet (they contradicted the Rentals page)
  const fleet = ctx.site.showRentals ? await publicBoats(ctx.site.slug) : [];
  const live = fleet.length > 0;
  return (
    <div id="charter">
      <section className="er-charter__stage" data-er-charter="" aria-labelledby="er-charter-title">
        <div className="er-charter__media">
          <Picture own={img(d.image)} fallback={ER_PHOTOS.yacht} />
        </div>
        <div className="er-charter__over">
          <div className="cx-wrap">
            {d.eyebrow ? (
              <span className="er-eyebrow" data-reveal="">
                {s(d.eyebrow)}
              </span>
            ) : null}
            <h2 id="er-charter-title" className="er-charter__title" data-chars="">
              {s(d.title) || "Yacht charter"}
            </h2>
            <div className="er-charter__row" data-reveal="">
              {live ? <p>Choose a boat, a day or a few hours: the price shows at once and a free boat is booked for you.</p> : d.intro ? <p>{s(d.intro)}</p> : <span />}
              {live ? <span className="er-pill">Book online</span> : d.status ? <span className="er-pill">{s(d.status)}</span> : null}
            </div>
          </div>
        </div>
      </section>
      <Section tone="dark" tight>
        {live && (
          <>
            <div className="er-fleet" data-stagger="">
              {fleet.map((b) => {
                const bp = img(b.imageId);
                return (
                  <Link key={b.id} href={`${ctx.base}/rentals?boat=${b.id}#request`} className="er-yacht er-yacht--link" data-cursor="Book">
                    <div className="er-yacht__img">
                      {bp ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={bp} alt={b.name} loading="lazy" />
                      ) : (
                        <span className="flex size-full items-center justify-center bg-white/5">
                          <Sailboat className="size-10 text-white/20" aria-hidden />
                        </span>
                      )}
                    </div>
                    <div className="p-7">
                      <h3 className="font-[family-name:var(--er-heading)] text-2xl text-white">{b.name}</h3>
                      <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-white/55">
                        {b.kind ? <span>{b.kind}</span> : null}
                        {b.length ? <span>{b.length}</span> : null}
                        {b.guests ? <span>{b.guests} guests</span> : null}
                      </p>
                      <p className="mt-4 text-sm text-white/80">
                        <strong className="font-[family-name:var(--er-heading)] text-xl font-normal text-[var(--accent)]">{rentalUsd(b.dayPrice)}</strong> a day
                        {b.hourPrice != null ? ` · ${rentalUsd(b.hourPrice)} an hour` : ""}
                      </p>
                      <span className="er-yacht__go">
                        Book this boat
                        <span className="inline-block w-4" aria-hidden="true">
                          <Arrow />
                        </span>
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
            <div className="er-btns mt-12" data-reveal="">
              <Button href="/rentals" label="See availability and book" base={ctx.base} />
            </div>
          </>
        )}
        {!live && yachts.length > 0 && (
          <div className="er-fleet" data-stagger="">
            {yachts.map((y, n) => {
              const yp = img(y.image);
              return (
                <article key={n} className="er-yacht">
                  <div className="er-yacht__img">
                    {yp ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={yp} alt={s(y.name)} loading="lazy" />
                    ) : (
                      <span className="flex size-full items-center justify-center bg-white/5">
                        <Sailboat className="size-10 text-white/20" aria-hidden />
                      </span>
                    )}
                  </div>
                  <div className="p-7">
                    <h3 className="font-[family-name:var(--er-heading)] text-2xl text-white">{s(y.name)}</h3>
                    <p className="mt-1 flex gap-4 text-sm text-white/55">
                      {y.length ? <span>{s(y.length)}</span> : null}
                      {y.guests ? <span>{s(y.guests)} guests</span> : null}
                    </p>
                    {y.text ? <p className="mt-3 text-sm leading-relaxed text-white/70">{s(y.text)}</p> : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!live && (
          <div className="er-wait" data-reveal="">
            <div>
              <p className="er-wait__title">{s(d.buttonLabel) || "Join the waiting list"}</p>
              <p className="mt-3 text-[var(--er-ink)]/65">Leave your details and we&apos;ll tell you first when bookings open.</p>
            </div>
            <ContactForm slug={ctx.site.slug} message="Please add me to the yacht charter waiting list." sentTitle="You're on the list" />
          </div>
        )}
      </Section>
    </div>
  );
}

/** Closing call: a window on a photograph grows to the whole screen, then the words rise. */
function Cta({ d, ctx }: { d: Row; ctx: Ctx }) {
  if (!d.title) return null;
  return (
    <section className="cx-final" data-er-final="" aria-labelledby={`er-cta-${ctx.slug ?? "home"}`}>
      <div className="cx-final__media">
        <Picture own={img(d.image)} fallback={ER_PHOTOS.sea} />
      </div>
      <div className="cx-final__content">
        <div className="cx-wrap">
          <h2 id={`er-cta-${ctx.slug ?? "home"}`} className="cx-final__title">
            {s(d.title)}
          </h2>
          {d.text ? <p data-final-fade="">{s(d.text)}</p> : null}
          <div className="er-final__btns" data-final-fade="">
            <Button href={d.primaryLink} label={d.primaryLabel} base={ctx.base} />
            <Button href={d.secondaryLink} label={d.secondaryLabel} variant="secondary" base={ctx.base} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact({ d, ctx }: { d: Row; ctx: Ctx }) {
  const { site } = ctx;
  const wa = whatsappLink(site.whatsapp, `Hello ${site.name}, `);
  const lines = (
    [
      ["Phone", site.phone, site.phone ? `tel:${site.phone.replace(/\s/g, "")}` : null],
      ["WhatsApp", site.whatsapp, wa],
      ["Email", site.email, site.email ? `mailto:${site.email}` : null],
      ["Address", site.address, null],
      ["Opening hours", site.openingHours.join("\n") || null, null],
    ] as [string, string | null, string | null][]
  ).filter(([, v]) => v);
  const map = Boolean(d.showMap) && site.mapQuery;
  const side = lines.length > 0 || map;
  return (
    <Section tone="light">
      <Heading eyebrow={d.eyebrow} title={d.title} />
      <div className={side && d.showForm ? "grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20" : "mx-auto max-w-3xl"}>
        {side && (
          <div data-reveal="">
            {lines.length > 0 && (
              <dl className="er-lines">
                {lines.map(([label, value, href]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {href ? (
                        <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener">
                          {value}
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {map && <iframe title="Map" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery!)}&output=embed`} className="er-map" />}
          </div>
        )}
        {Boolean(d.showForm) && (
          <div className="er-card" data-reveal="">
            <p className="er-card__title">Send us a message</p>
            <p className="mb-7 mt-2 text-sm text-[var(--er-ink)]/65">
              Already a customer?{" "}
              <a href={resolveLink("/account", ctx.base)} className="font-medium text-[var(--er-navy)] underline underline-offset-4">
                Write from your account
              </a>{" "}
              and follow the answer there.
            </p>
            <ContactForm slug={site.slug} />
          </div>
        )}
      </div>
    </Section>
  );
}

async function Booking({ d, ctx }: { d: Row; ctx: Ctx }) {
  await connection(); // today is read per request, never at prerender
  const today = businessToday();
  const tomorrow = new Date(new Date(`${today}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
  return (
    <Section tone="light">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <div>
          <Heading eyebrow={d.eyebrow} title={d.title || "Choose a day"} intro={d.text} />
          <div className="rounded-[28px] bg-[var(--er-navy)] p-8 text-white" data-reveal="">
            <p className="font-[family-name:var(--er-heading)] text-2xl">Already a customer?</p>
            <p className="mb-7 mt-2 text-sm text-white/65">Book from your account: pick your boat, then follow the work in your app.</p>
            <Button href="/account" label="Open my account" base={ctx.base} />
          </div>
        </div>
        <div className="er-card" data-reveal="">
          <BookingForm slug={ctx.site.slug} slots={APPOINTMENT_SLOTS} minDate={tomorrow} />
        </div>
      </div>
    </Section>
  );
}

function TextBlock({ d }: { d: Row }) {
  if (!d.title && !d.text) return null;
  const center = d.align === "center";
  return (
    <Section tone={d.tone}>
      <div className={`max-w-4xl ${center ? "mx-auto text-center" : ""}`}>
        <Heading eyebrow={d.eyebrow} title={d.title} center={center} />
        <div className="er-prose" data-reveal="">
          {s(d.text)
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((p, i) => (
              <p key={i}>{p}</p>
            ))}
        </div>
      </div>
    </Section>
  );
}

function VideoBlock({ d }: { d: Row }) {
  const v = videoSource(d.url);
  if (!v) return null;
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} />
      <div className="overflow-hidden rounded-[28px] bg-black" data-er-clip="">
        {v.kind === "embed" ? (
          <iframe src={v.src} title={s(d.title) || "Video"} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="aspect-video w-full border-0" />
        ) : (
          <video src={v.src} controls playsInline className="aspect-video w-full bg-black" />
        )}
      </div>
    </Section>
  );
}

/** Credentials the owner entered (D-094): nothing shows until there is at least one. */
function Credentials({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.title);
  if (!items.length) return null;
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
      <ul className="er-creds" data-stagger="">
        {items.map((i, n) => {
          const logo = img(i.image);
          const link = typeof i.link === "string" && /^https?:\/\//.test(i.link) ? i.link : null;
          return (
            <li key={n} className="er-cred">
              <span className="er-cred__mark">
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media
                  <img src={logo} alt="" loading="lazy" />
                ) : (
                  <BadgeCheck aria-hidden />
                )}
              </span>
              <h3 className="er-cred__title">{s(i.title)}</h3>
              {i.text ? <p className="er-cred__text">{s(i.text)}</p> : null}
              {link ? (
                <a href={link} target="_blank" rel="noopener" className="er-cred__link cx-link">
                  See the proof
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** The people of the company (D-094), as the owner entered them. */
function Team({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => i.name);
  if (!items.length) return null;
  return (
    <Section tone={d.tone}>
      <Heading eyebrow={d.eyebrow} title={d.title} intro={d.intro} />
      <ul className="er-team" data-stagger="">
        {items.map((i, n) => {
          const photo = img(i.image);
          return (
            <li key={n} className="er-person">
              <div className="er-person__photo">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photos served by /site-media
                  <img src={photo} alt={s(i.name)} loading="lazy" />
                ) : (
                  <span aria-hidden="true">{s(i.name).trim().charAt(0).toUpperCase()}</span>
                )}
              </div>
              <h3 className="er-person__name">{s(i.name)}</h3>
              {i.role ? <p className="er-person__role">{s(i.role)}</p> : null}
              {i.text ? <p className="er-person__text">{s(i.text)}</p> : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Logos({ d }: { d: Row }) {
  const items = list<Row>(d.items).filter((i) => img(i.image));
  if (!items.length) return null;
  const row = [...items, ...items];
  const tone = toneOf(d.tone);
  return (
    <section className={`er-sec er-sec--${tone} er-sec--tight overflow-hidden`}>
      {d.title ? <p className="er-eyebrow mb-10 flex justify-center">{s(d.title)}</p> : null}
      <div className="relative [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
        <div className="er-marquee flex w-max items-center gap-16 pr-16">
          {row.map((i, n) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={n} src={img(i.image)!} alt={s(i.name)} className={`h-10 w-auto opacity-60 grayscale ${tone === "dark" ? "invert" : ""}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
