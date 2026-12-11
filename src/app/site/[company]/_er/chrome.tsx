import { Cormorant, DM_Serif_Display, Jost, Manrope, Marcellus, Playfair_Display } from "next/font/google";
import type { SiteData } from "@/lib/data/website";
import { CORNER_RADIUS } from "@/lib/website-theme";
import { emptyCollection } from "./empty";
import { whatsappLink } from "../site";
import { BOOT, CxButton } from "../_xm/chrome";
import { XmMotion } from "../_xm/motion";
import { Year } from "../_xm/year";
import { ER_PHOTOS, erUsesStandIns } from "./photos";
import "./er-cinema.css";

// The fonts a company can choose in Design. Each is only downloaded when the site uses it.
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--er-f-playfair", display: "swap" });
const cormorant = Cormorant({ subsets: ["latin"], variable: "--er-f-cormorant", display: "swap" });
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--er-f-marcellus", display: "swap" });
const dmserif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--er-f-dmserif", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--er-f-manrope", display: "swap" });
const jost = Jost({ subsets: ["latin"], variable: "--er-f-jost", display: "swap" });
const FONT_VARS = [playfair, cormorant, marcellus, dmserif, manrope, jost].map((f) => f.variable).join(" ");
const HEADING = { playfair: "var(--er-f-playfair)", cormorant: "var(--er-f-cormorant)", marcellus: "var(--er-f-marcellus)", dmserif: "var(--er-f-dmserif)" } as const;
const BODY = { inter: "var(--font-inter)", manrope: "var(--er-f-manrope)", jost: "var(--er-f-jost)" } as const;

/**
 * The Eliche Radice website frame, cinematic direction (D-082): the shared shell of ../_xm (smooth scroll,
 * cursor, loader, curtain between pages, header that hides going down) in the company's Design theme:
 * navy ground, gold accent, its display face. The blocks of each page come from the page builder.
 */
export function ErChrome({ site, base, preview, children }: { site: SiteData; base: string; preview: boolean; children: React.ReactNode }) {
  const t = site.theme;
  const home = base || "/";
  const nav = [
    ...site.pages.filter((p) => p.inNav && p.published && p.slug !== "" && !emptyCollection(p, site)).map((p) => ({ href: `${base}/${p.slug}`, label: p.title })),
    // with a Charter page in the menu, that page leads to the rental fleet: one entry for boats, not two (D-088)
    ...(site.showRentals && !site.pages.some((p) => p.inNav && p.published && p.blocks.some((b) => b.type === "charter" && !b.hidden)) ? [{ href: `${base}/rentals`, label: "Rentals" }] : []),
  ];
  const account = `${base}/account`;
  const book = `${base}/book`;
  const wa = whatsappLink(site.whatsapp, `Hello ${site.name}, `);
  const social = (
    [
      ["Instagram", site.instagram],
      ["Facebook", site.facebook],
      ["LinkedIn", site.linkedin],
    ] as [string, string | null][]
  ).filter(([, url]) => url);
  const hasContact = Boolean(site.address || site.phone || wa || site.email || site.openingHours.length);
  const word = site.name.replace(/\s+lebanon$/i, "");
  const style = {
    "--bg": t.navy,
    "--bg-2": `color-mix(in srgb, ${t.navy} 92%, white)`,
    "--accent": t.gold,
    "--accent-2": `color-mix(in srgb, ${t.gold} 70%, ${t.navy})`,
    "--paper": t.cream,
    "--paper-ink": t.ink,
    "--sans": BODY[t.bodyFont],
    "--er-navy": t.navy,
    "--er-gold": t.gold,
    "--er-cream": t.cream,
    "--er-ink": t.ink,
    "--er-heading": HEADING[t.headingFont],
    "--er-body": BODY[t.bodyFont],
    "--er-radius": CORNER_RADIUS[t.corners],
    // the website forms (shared with the other site) follow the theme
    "--site-accent": t.gold,
    "--site-accent-soft": `color-mix(in srgb, ${t.gold} 18%, white)`,
    "--site-dark": t.navy,
    "--site-darker": t.navy,
  } as React.CSSProperties;

  return (
    <div className={`cx cx--er er-site ${FONT_VARS}`} data-motion={t.motion} data-buttons={t.buttons} style={style}>
      {t.motion !== "off" && <script dangerouslySetInnerHTML={{ __html: BOOT }} />}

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
              <span>Balancing the blades</span>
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
          <img src={site.logo} alt="" width={1151} height={400} />
        </div>
      </div>

      <div className="cx-scrollbar" aria-hidden="true" />

      <header className="cx-header">
        <div className="cx-wrap cx-header__bar">
          <a className="cx-logo" href={home} aria-label={`${site.name}, home`}>
            <span className="er-logo">
              {/* eslint-disable-next-line @next/next/no-img-element -- the company's own logo file */}
              <img src={site.logo} alt="" width={1151} height={400} />
            </span>
            <span className="er-logo__name">{site.name}</span>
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
            <a className="cx-link" href={account}>
              <span className="cx-roll">
                <span>My account</span>
                <span aria-hidden="true">My account</span>
              </span>
            </a>
            <CxButton href={book} variant="accent">
              Book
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
            <a href={home}>Home</a>
          </li>
          {nav.map((n) => (
            <li key={n.href}>
              <a href={n.href}>{n.label}</a>
            </li>
          ))}
          <li>
            <a href={account}>My account</a>
          </li>
        </ul>
        <div className="cx-menu__foot">
          {site.phone && <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>}
          {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
          <CxButton href={book} variant="accent" magnetic={false}>
            Book an appointment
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
                Propellers, shafts and running gear, <em>measured and balanced.</em>
              </p>
              <CxButton href={book}>Book an appointment</CxButton>
            </div>
            <div>
              <h3>Explore</h3>
              <ul>
                {nav.map((n) => (
                  <li key={n.href}>
                    <a className="cx-link" href={n.href}>
                      {n.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Customers</h3>
              <ul>
                <li>
                  <a className="cx-link" href={account}>
                    My account
                  </a>
                </li>
                <li>
                  <a className="cx-link" href={book}>
                    Book an appointment
                  </a>
                </li>
                {social.map(([label, url]) => (
                  <li key={label}>
                    <a className="cx-link" href={url!} target="_blank" rel="noopener">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            {hasContact && (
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
            )}
          </div>
          <div className="cx-footer__word" aria-hidden="true">
            {Array.from(word).map((c, i) => (
              <span key={i}>{c === " " ? " " : c}</span>
            ))}
          </div>
          <div className="cx-footer__legal">
            <span>
              &copy; <Year /> {site.name}
            </span>
            {erUsesStandIns(site) && (
              <details>
                <summary>Photographs via Wikimedia Commons</summary>
                <p>
                  {Object.values(ER_PHOTOS)
                    .map((p) => `${p.alt} by ${p.by} (${p.licence})`)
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
