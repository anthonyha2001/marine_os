import { mediaUrl } from "@/lib/data/website";
import { Arrow } from "../_xm/chrome";

// Small pieces shared by the Eliche Radice blocks (cinematic direction, D-082). The classes live in
// ./er-cinema.css; the data- attributes are what the page's scenes (./scenes.tsx) animate.

export type Tone = "light" | "white" | "dark";

export const toneOf = (tone: unknown): Tone => (["light", "white", "dark"].includes(tone as string) ? (tone as Tone) : "white");

export function Section({ tone = "white", className = "", children, id, tight = false }: { tone?: unknown; className?: string; children: React.ReactNode; id?: string; tight?: boolean }) {
  const t = toneOf(tone);
  return (
    <section id={id} data-tone={t} className={`group/section er-sec er-sec--${t}${tight ? " er-sec--tight" : ""} ${className}`}>
      <div className="cx-wrap">{children}</div>
    </section>
  );
}

export function Heading({ eyebrow, title, intro, center = false, as = "h2" }: { eyebrow?: unknown; title?: unknown; intro?: unknown; center?: boolean; as?: "h2" | "h1" }) {
  if (!eyebrow && !title && !intro) return null;
  const H = as;
  return (
    <div className={`er-head${center ? " er-head--center" : ""}`}>
      {eyebrow ? (
        <p className="er-eyebrow" data-reveal="">
          {String(eyebrow)}
        </p>
      ) : null}
      {title ? (
        <H className="er-h2" data-split="">
          {String(title)}
        </H>
      ) : null}
      {intro ? (
        <p className="er-intro" data-reveal="">
          {String(intro)}
        </p>
      ) : null}
    </div>
  );
}

/** The shell's rolling button: gold (main) or an outline (second). Magnetic on a mouse. */
export function Button({ href, label, variant = "primary", base }: { href?: unknown; label?: unknown; variant?: "primary" | "secondary"; base: string }) {
  if (!label || !href) return null;
  const to = resolveLink(String(href), base);
  const text = String(label);
  const external = /^https?:/.test(to);
  return (
    <a className={`cx-btn ${variant === "primary" ? "cx-btn--accent" : "cx-btn--ghost"}`} href={to} target={external ? "_blank" : undefined} rel={external ? "noopener" : undefined} data-magnetic="0.3">
      <span className="cx-roll">
        <span>{text}</span>
        <span aria-hidden="true">{text}</span>
      </span>
      <span className="cx-btn__ico">
        <Arrow />
        <Arrow />
      </span>
    </a>
  );
}

/** A title written with line breaks → one span per line; the last of several lines is set in gold italics. */
export function TitleLines({ text }: { text: string }) {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return (
    <>
      {lines.map((l, i) => (
        <span key={i} className={`er-tl block${lines.length > 1 && i === lines.length - 1 ? " er-l2" : ""}`}>
          {l}
        </span>
      ))}
    </>
  );
}

/** "/about" → the right address on the company's domain or on the test address. */
export function resolveLink(href: string, base: string) {
  if (/^(https?:|mailto:|tel:|#)/.test(href)) return href;
  const path = href.startsWith("/") ? href : `/${href}`;
  return `${base}${path === "/" ? "" : path}` || "/";
}

export const img = (id: unknown) => (typeof id === "string" && id ? mediaUrl(id) : null);

/** A video link → something a <video> or an <iframe> can show. */
export function videoSource(url: unknown): { kind: "file" | "embed"; src: string } | null {
  if (typeof url !== "string" || !url.trim()) return null;
  const u = url.trim();
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1` };
  const vimeo = u.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { kind: "embed", src: `https://player.vimeo.com/video/${vimeo[1]}` };
  return /^https?:\/\//.test(u) ? { kind: "file", src: u } : null;
}

export const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
