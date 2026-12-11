import { mediaUrl, type SiteData } from "@/lib/data/website";
import { ACCENT, whatsappLink } from "../site";
import { XmMotion } from "./motion";
import { XM_PHOTOS, slot } from "./photos";
import { Year } from "./year";
import "./cinema.css";

// The Xpert Marine website shell, cinematic direction (D-081): dark navy, Inter Tight with Instrument
// Serif italics, smooth scroll, a custom cursor, magnetic buttons, a first-visit loader and a curtain
// between pages. Every page of the site shares it. Motion lives in ./motion.tsx; styles in ./cinema.css.

const FONTS = "https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Instrument+Serif:ital@0;1&display=swap";

// Before the first paint: the motion guards (loader on the first visit of a session, the curtain after a
// page jump). A failsafe lets everything go if the scripts never arrive.
const BOOT = `(function(){var h=document.documentElement;if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;h.classList.add('cx-js');try{var s=sessionStorage;if(s.getItem('cx-nav')){s.removeItem('cx-nav');h.classList.add('cx-entering')}else if(!s.getItem('cx-seen')){s.setItem('cx-seen','1');h.classList.add('cx-loading')}}catch(e){}setTimeout(function(){h.classList.add('cx-safe');h.classList.remove('cx-loading','cx-entering')},6000)})();`;

export const Arrow = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A button whose label rolls and whose arrow slides through on hover; magnetic on a mouse. */
export function CxButton({ href, children, variant, arrow = true, magnetic = true }: { href: string; children: string; variant?: "ghost" | "accent"; arrow?: boolean; magnetic?: boolean }) {
  return (
    <a className={`cx-btn${variant ? ` cx-btn--${variant}` : ""}`} href={href} data-magnetic={magnetic ? "0.3" : undefined}>
      <span className="cx-roll">
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
      {arrow && (
        <span className="cx-btn__ico">
          <Arrow />
          <Arrow />
        </span>
      )}
    </a>
  );
}

export function xmLinks(site: SiteData, base: string) {
  const home = base || "/";
  return {
    home,
    book: site.showBooking ? `${base}/book` : `${base}/contact`,
    bookLabel: site.showBooking ? "Book a service" : "Ask for a quote",
    services: `${base}/services`,
    about: `${base}/about`,
    catalogue: site.showCatalogue && site.listings.length ? `${base}/catalogue` : null,
    gallery: site.showGallery && site.gallery.some((g) => g.published && g.imageId) ? `${base}/gallery` : null,
    contact: `${base}/contact`,
    account: `${base}/account`,
  };
}

export function XmChrome({ site, base, preview, children }: { site: SiteData; base: string; preview: boolean; children: React.ReactNode }) {
  const l = xmLinks(site, base);
  const services = site.services.filter((s) => s.published).slice(0, 6);
  const wa = whatsappLink(site.whatsapp, `Hello ${site.name}, `);
  const close = slot(mediaUrl(site.gallery.find((g) => g.published && g.imageId)?.imageId), "", XM_PHOTOS.close);
  const usesStandIns = !site.heroImageId || close.standIn;
  const nav = [
    { href: l.services, label: "Services" },
    { href: l.about, label: "About" },
    ...(l.catalogue ? [{ href: l.catalogue, label: "Parts" }] : []),
    ...(l.gallery ? [{ href: l.gallery, label: "Work" }] : []),
    { href: l.contact, label: "Contact" },
  ];
  const word = site.name.replace(/\s*s\.?a\.?r\.?l\.?$/i, "").toUpperCase();

  return (
    <div className="cx" style={{ "--site-accent": ACCENT[site.slug].accent, "--site-accent-soft": ACCENT[site.slug].accentSoft, "--site-dark": ACCENT[site.slug].dark, "--site-darker": ACCENT[site.slug].darker } as React.CSSProperties}>
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={FONTS} precedence="cx-fonts" />

      <a className="cx-skip" href="#top">
        Skip to content
      </a>

      <div className="cx-loader" aria-hidden="true">
        <div className="cx-loader__panel" />
        <div className="cx-loader__inner">
          <div className="cx-loader__row">
            <span>{site.tagline}</span>
            <span>Lebanon</span>
          </div>
          <div>
            <div className="cx-loader__name">
              {Array.from(word).map((c, i) => (
                <span key={i}>{c === " " ? " " : c}</span>
              ))}
            </div>
            <div className="cx-loader__row" style={{ marginTop: 24 }}>
              <span>Loading the workshop</span>
              <span className="cx-loader__count">000</span>
            </div>
          </div>
        </div>
        <div className="cx-loader__bar" />
      </div>

      <div className="cx-curtain" aria-hidden="true">
        <div className="cx-curtain__panel cx-curtain__panel--b" />
        <div className="cx-curtain__panel" />
        <div className="cx-curtain__logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.logo} alt="" />
        </div>
      </div>

      <div className="cx-scrollbar" aria-hidden="true" />

      <header className="cx-header">
        <div className="cx-wrap cx-header__bar">
          <a className="cx-logo" href={l.home} aria-label={`${site.name}, home`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the company's own logo file */}
            <img src={site.logo} alt={site.name} />
          </a>
          <nav className="cx-nav" aria-label="Main">
            {nav.map((n) => (
              <a key={n.href} className="cx-link" href={n.href}>
                <span className="cx-roll">
                  <span>{n.label}</span>
                  <span aria-hidden="true">{n.label}</span>
                </span>
              </a>
            ))}
          </nav>
          <div className="cx-header__actions">
            <a className="cx-link" href={l.account}>
              My account
            </a>
            <CxButton href={l.book} variant="accent">
              {l.bookLabel}
            </CxButton>
            <button className="cx-burger" type="button" aria-expanded="false" aria-label="Open the menu" aria-controls="cx-menu">
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className="cx-menu" id="cx-menu">
        <ul>
          <li>
            <a href={l.home}>Home</a>
          </li>
          {nav.map((n) => (
            <li key={n.href}>
              <a href={n.href}>{n.label}</a>
            </li>
          ))}
          <li>
            <a href={l.account}>My account</a>
          </li>
        </ul>
        <div className="cx-menu__foot">
          {site.phone && <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>}
          {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
          <CxButton href={l.book} variant="accent" magnetic={false}>
            {l.bookLabel}
          </CxButton>
        </div>
      </div>

      <main id="top" className="cx-main">
        {children}
      </main>

      <footer className="cx-footer">
        <div className="cx-wrap">
          <div className="cx-footer__top">
            <div>
              <p className="cx-footer__lede">
                Engines, parts and repairs, <em>from one workshop.</em>
              </p>
              <CxButton href={l.book}>{l.bookLabel}</CxButton>
            </div>
            <div>
              <h3>Services</h3>
              <ul>
                {services.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <a className="cx-link" href={l.services}>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Company</h3>
              <ul>
                {nav.slice(1).map((n) => (
                  <li key={n.href}>
                    <a className="cx-link" href={n.href}>
                      {n.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a className="cx-link" href={l.account}>
                    My account
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3>Contact</h3>
              <ul>
                {site.address && <li className="cx-footer__muted">{site.address}</li>}
                {site.phone && (
                  <li>
                    <a className="cx-link" href={`tel:${site.phone.replace(/\s/g, "")}`}>
                      {site.phone}
                    </a>
                  </li>
                )}
                {wa && (
                  <li>
                    <a className="cx-link" href={wa} target="_blank" rel="noopener">
                      WhatsApp
                    </a>
                  </li>
                )}
                {site.email && (
                  <li>
                    <a className="cx-link" href={`mailto:${site.email}`}>
                      {site.email}
                    </a>
                  </li>
                )}
                {site.openingHours.map((h) => (
                  <li key={h} className="cx-footer__muted">
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="cx-footer__word" aria-hidden="true">
            {Array.from(word.replace(/\s+/g, "")).map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </div>
          <div className="cx-footer__legal">
            <span>
              &copy; <Year /> {site.name}
            </span>
            {usesStandIns && (
              <details>
                <summary>Photographs via Wikimedia Commons</summary>
                <p>
                  {Object.values(XM_PHOTOS)
                    .flat()
                    .map((p) => `${p.alt.split(",")[0]} by ${p.by} (${p.licence})`)
                    .join("; ")}
                  .
                </p>
              </details>
            )}
            <button className="cx-top" type="button" aria-label="Back to the top">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </footer>

      {wa && (
        <a className="cx-wa" href={wa} target="_blank" rel="noopener" aria-label="Chat on WhatsApp">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3Z" />
          </svg>
        </a>
      )}

      <div className="cx-cursor" aria-hidden="true">
        <div className="cx-cursor__ring">
          <span className="cx-cursor__label" />
        </div>
        <div className="cx-cursor__dot" />
      </div>

      {preview && <p className="cx-preview">Preview for staff: this website is not published yet. Visitors see &ldquo;coming soon&rdquo;.</p>}
      <XmMotion />
    </div>
  );
}
