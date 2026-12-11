import { mediaUrl, type SiteData } from "@/lib/data/website";
import { Arrow, CxButton, xmLinks } from "./chrome";
import { XM_PHOTOS, slot } from "./photos";
import { HomeScenes } from "./scenes";
import { IntentChoice } from "./intent";
import { appLink, type AppBrand } from "@/lib/app-brand";

// Xpert Marine home page, cinematic direction (D-081). The scenes, top to bottom (motion in ./motion.tsx):
//  hero       the photograph settles, the headline rises letter by letter; scrolling frames it like a still
//  statement  each word lights up as it passes; small photographs open inside the sentence
//  services   a film strip that slides sideways while the section holds the screen
//  process    held on screen: each step wipes its photograph over the last, the counter rolls
//  marquee    two lines in opposite directions that speed up and lean with the scroll
//  about      the photograph opens from below; the points draw their rules
//  coast      five photographs at five speeds around one line
//  final      a window grows to the whole screen, then the call to action rises

const Star = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
  </svg>
);

const mid = (p: { src: string; srcSet: string }) => p.srcSet.split(", ")[1]?.split(" ")[0] ?? p.src;

export function XmHome({ site, base }: { site: SiteData; base: string }) {
  const l = xmLinks(site, base);
  const hero = slot(mediaUrl(site.heroImageId), site.heroTitle, XM_PHOTOS.hero);
  const about = slot(mediaUrl(site.aboutImageId), site.aboutTitle, XM_PHOTOS.about);
  const close = slot(null, "", XM_PHOTOS.steps[2]);
  const services = site.services.filter((s) => s.published).slice(0, 6);
  const shots = services.map((s, i) => slot(mediaUrl(s.imageId), s.title, XM_PHOTOS.services[i % XM_PHOTOS.services.length]));
  const words = site.heroTitle.trim().split(/\s+/);
  const lastWord = words.pop();
  const steps = [
    { title: "Book a time", text: "Choose the service and a day online, or call the workshop. Tell us the boat, the engine and what you have noticed.", photo: XM_PHOTOS.steps[0] },
    { title: "Inspection and a clear quote", text: "A technician checks the engine and the boat. You get the quote before any work starts, and the job is tracked to the end.", photo: XM_PHOTOS.steps[1] },
    { title: "Repair and handover", text: "The work is done with genuine parts. You get the boat back with the invoice and the warranty on our work.", photo: XM_PHOTOS.steps[2] },
  ];
  const coast = [
    { p: XM_PHOTOS.services[1], speed: 1.2 },
    { p: XM_PHOTOS.about, speed: 0.6 },
    { p: XM_PHOTOS.services[3], speed: 1.6 },
    { p: XM_PHOTOS.close, speed: 0.9 },
    { p: XM_PHOTOS.services[0], speed: 2 },
  ];
  const marquee = services.map((s) => s.title);

  return (
    <div className="cx-home">
      {/* ---------- hero ---------- */}
      <section className="cx-hero" aria-labelledby="hero-h">
        <div className="cx-hero__media">
          <picture>
            {hero.portrait && <source media="(orientation: portrait)" srcSet={hero.portrait} sizes="90vh" type="image/webp" />}
            <img className="cx-hero__img" src={hero.src} srcSet={hero.srcSet} sizes="(orientation: portrait) 160vh, 100vw" alt={hero.alt} fetchPriority="high" />
          </picture>
          <div className="cx-hero__shade" />
          <div className="cx-hero__grain" />
        </div>
        <div className="cx-hero__meta" data-hero-in>
          <div className="cx-wrap">
            <span data-hero-fade>{site.tagline}</span>
            <span data-hero-fade>Workshop in Lebanon</span>
          </div>
        </div>
        <div className="cx-hero__content">
          <div className="cx-wrap">
            <span className="cx-eyebrow" data-hero-in data-hero-fade>
              Marine engines and boats
            </span>
            <h1 id="hero-h" className="cx-hero__title" data-hero-in>
              {words.join(" ")} <em>{lastWord}</em>
            </h1>
            <div className="cx-hero__row" data-hero-in>
              <div>
                <p className="cx-hero__lead" data-hero-fade>
                  {site.heroText}
                </p>
                {l.rentals ? (
                  <IntentChoice work={appLink("/p/start?for=boat", site.slug as AppBrand)} rent={appLink("/p/start?for=rent", site.slug as AppBrand)} />
                ) : (
                  <div className="cx-hero__btns" data-hero-fade>
                    <CxButton href={l.book} variant="accent">
                      {l.bookLabel}
                    </CxButton>
                    <CxButton href="#services" variant="ghost" arrow={false}>
                      See the services
                    </CxButton>
                  </div>
                )}
              </div>
              <a className="cx-badge" href={l.book} aria-label={l.bookLabel} data-magnetic="0.4">
                <svg className="cx-badge__ring" viewBox="0 0 148 148" aria-hidden="true">
                  <defs>
                    <path id="cx-badge-path" d="M74 74m-60 0a60 60 0 1 1 120 0a60 60 0 1 1-120 0" />
                  </defs>
                  <text>
                    <textPath href="#cx-badge-path" textLength="372" lengthAdjust="spacing">{`${l.bookLabel} · ${l.bookLabel} · `}</textPath>
                  </text>
                </svg>
                <span className="cx-badge__core">
                  <Arrow />
                </span>
              </a>
            </div>
          </div>
        </div>
        <div className="cx-scrollcue" aria-hidden="true">
          Scroll <i />
        </div>
      </section>

      {/* ---------- statement ---------- */}
      <section className="cx-statement" aria-label="What the workshop does">
        <div className="cx-wrap">
          <span className="cx-eyebrow" data-fade>
            The workshop
          </span>
          <p className="cx-statement__text" style={{ marginTop: 32 }}>
            We sell, install and service marine engines{" "}
            <span className="cx-pill">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mid(XM_PHOTOS.services[0])} alt="" />
            </span>{" "}
            and keep boats ready for the water{" "}
            <span className="cx-pill">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mid(XM_PHOTOS.steps[2])} alt="" />
            </span>{" "}
            with genuine parts and a <em>warranty</em> on our work.
          </p>
          <div className="cx-statement__foot" data-fade>
            <p className="cx-lead" style={{ margin: 0 }}>
              {site.heroText}
            </p>
            <CxButton href={l.about} variant="ghost">
              About the workshop
            </CxButton>
          </div>
        </div>
      </section>

      {/* ---------- services ---------- */}
      <section className="cx-services" id="services" aria-labelledby="services-h">
        <div className="cx-wrap cx-services__head">
          <div>
            <span className="cx-eyebrow">What we do</span>
            <h2 id="services-h" className="cx-h2" style={{ marginTop: 20 }} data-split>
              Services, <em>end to end</em>
            </h2>
          </div>
          <span className="cx-services__count" aria-hidden="true">
            01 / {String(services.length + 1).padStart(2, "0")}
          </span>
        </div>
        <div className="cx-track">
          {services.map((s, i) => (
            <a key={s.id} className="cx-card" href={l.services} data-cursor="View">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="cx-card__img" src={shots[i].src} srcSet={shots[i].srcSet} sizes="(max-width: 1023px) 100vw, 40vw" alt={shots[i].alt} loading="lazy" />
              <span className="cx-card__num">{String(i + 1).padStart(2, "0")}</span>
              <span className="cx-card__go">
                <Arrow />
              </span>
              <span className="cx-card__body">
                <h3>{s.title}</h3>
                <p>{s.description}</p>
              </span>
            </a>
          ))}
          <a className="cx-card cx-card--end" href={l.book} data-cursor="Book">
            <span className="cx-eyebrow" style={{ color: "rgb(255 255 255 / .75)" }}>
              Next step
            </span>
            <strong>
              Tell us about <em>your boat</em>
            </strong>
            <span className="cx-btn" style={{ alignSelf: "flex-start" }}>
              <span className="cx-roll">
                <span>{l.bookLabel}</span>
                <span aria-hidden="true">{l.bookLabel}</span>
              </span>
            </span>
          </a>
        </div>
        <div className="cx-progress" aria-hidden="true">
          <i />
        </div>
      </section>

      {/* ---------- process ---------- */}
      <section className="cx-process" aria-labelledby="process-h">
        <div className="cx-wrap">
          <div>
            <span className="cx-eyebrow">How a job goes</span>
            <h2 id="process-h" className="cx-h2" style={{ fontSize: "clamp(36px, 4.4vw, 72px)", marginTop: 20 }}>
              From the call to <em>the water</em>
            </h2>
            <div className="cx-process__count" aria-hidden="true">
              <span className="cx-process__digits">
                <span>
                  {steps.map((_, i) => (
                    <span key={i}>{String(i + 1).padStart(2, "0")}</span>
                  ))}
                </span>
              </span>
              <small>/ {String(steps.length).padStart(2, "0")}</small>
            </div>
            <ol className="cx-steps" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {steps.map((s) => (
                <li key={s.title} className="cx-step">
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
            <div className="cx-process__bar" aria-hidden="true">
              {steps.map((s) => (
                <i key={s.title}>
                  <b />
                </i>
              ))}
            </div>
          </div>
          <div className="cx-process__media">
            {steps.map((s) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={s.title} src={s.photo.src} srcSet={s.photo.srcSet} sizes="(max-width: 1023px) 100vw, 50vw" alt={s.photo.alt} loading="lazy" />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- marquee ---------- */}
      <section className="cx-marquee" aria-label="Services">
        {[0, 1].map((r) => (
          <div key={r} className={`cx-marquee__row${r ? " cx-marquee__row--out" : ""}`} aria-hidden={r ? "true" : undefined}>
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy ? "true" : undefined}>
                {(r ? [...marquee].reverse() : marquee).map((t) => (
                  <span key={t}>
                    {t} <Star />
                  </span>
                ))}
              </span>
            ))}
          </div>
        ))}
      </section>

      {/* ---------- about ---------- */}
      <section className="cx-about" aria-labelledby="about-h">
        <div className="cx-wrap cx-about__grid">
          <div className="cx-about__media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={about.src} srcSet={about.srcSet} sizes="(max-width: 1023px) 100vw, 50vw" alt={about.alt} loading="lazy" />
          </div>
          <div className="cx-about__text">
            <span className="cx-eyebrow">Why boats come back</span>
            <h2 id="about-h" className="cx-h2" style={{ fontSize: "clamp(40px, 5vw, 84px)", marginTop: 20 }} data-split>
              {site.aboutTitle}
            </h2>
            <p className="cx-lead" data-fade>
              {site.aboutText}
            </p>
            <ul className="cx-hl">
              {site.highlights.map((h, i) => (
                <li key={h.title}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{h.title}</h3>
                    {h.body && <p>{h.body}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <span data-fade style={{ display: "inline-block" }}>
              <CxButton href={l.about}>Read about the workshop</CxButton>
            </span>
          </div>
        </div>
      </section>

      {/* ---------- coast ---------- */}
      <section className="cx-coast" aria-labelledby="coast-h">
        <div className="cx-coast__title">
          <h2 id="coast-h">
            Ready for <br />
            <em>the season</em>
          </h2>
        </div>
        {coast.map(({ p, speed }, i) => (
          <div key={i} className={`cx-coast__img cx-coast__img--${i + 1}`} data-speed={speed}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mid(p)} alt={p.alt} loading="lazy" />
          </div>
        ))}
      </section>

      {/* ---------- final ---------- */}
      <section className="cx-final" aria-labelledby="final-h">
        <div className="cx-final__media">
          <picture>
            {close.portrait && <source media="(orientation: portrait)" srcSet={close.portrait} sizes="90vh" type="image/webp" />}
            <img src={close.src} srcSet={close.srcSet} sizes="(orientation: portrait) 160vh, 100vw" alt={close.alt} loading="lazy" />
          </picture>
        </div>
        <div className="cx-final__content">
          <div className="cx-wrap">
            <h2 id="final-h" className="cx-final__title">
              Book your <em>service</em>
            </h2>
            <p data-final-fade>
              Choose the service and a day. The workshop confirms the time{site.openingHours[0] ? `, open ${site.openingHours[0]}` : ""}.
            </p>
            <div data-final-fade>
              <a className="cx-bigbtn" href={l.book} data-magnetic="0.45">
                {l.bookLabel}
              </a>
            </div>
          </div>
        </div>
      </section>
      <HomeScenes />
    </div>
  );
}
