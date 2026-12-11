"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";

// The shop on the website (D-096): search by name, reference or description, the owner's categories as chips,
// and an order. Same cards as before; the filters show only on the full shop with enough products to need them.

export type ShopItem = { productId: string; code: string; name: string; description: string | null; category: string | null; featured: boolean; photo: string | null };

const Arrow = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const fold = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

export function ShopGrid({ items, base, filters }: { items: ShopItem[]; base: string; filters: boolean }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [order, setOrder] = useState<"featured" | "name">("featured");
  const cats = useMemo(() => [...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b)), [items]);
  const shown = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const list = items.filter((i) => (!cat || i.category === cat) && words.every((w) => fold(`${i.name} ${i.code} ${i.description ?? ""} ${i.category ?? ""}`).includes(w)));
    return order === "name" ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [items, q, cat, order]);
  return (
    <>
      {filters && (
        <div className="er-shopbar" data-reveal="">
          <label className="er-shopbar__search">
            <Search aria-hidden />
            <span className="sr-only">Search the shop</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or reference" />
          </label>
          {cats.length > 0 && (
            <div className="er-shopbar__cats" role="group" aria-label="Categories">
              {[null, ...cats].map((c) => (
                <button key={c ?? "all"} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className="er-chip">
                  {c ?? "All"}
                </button>
              ))}
            </div>
          )}
          <label className="er-shopbar__order">
            <span className="sr-only">Order</span>
            <select value={order} onChange={(e) => setOrder(e.target.value as "featured" | "name")}>
              <option value="featured">Featured first</option>
              <option value="name">Name A to Z</option>
            </select>
          </label>
          <p className="er-shopbar__count" aria-live="polite">
            {shown.length} {shown.length === 1 ? "product" : "products"}
          </p>
        </div>
      )}
      {shown.length === 0 ? (
        <div className="er-shopbar__none">
          <p>Nothing matches. Tell us what you need and we find it for you.</p>
          <button type="button" className="er-chip" onClick={() => { setQ(""); setCat(null); }}>
            <X aria-hidden /> Clear the search
          </button>
        </div>
      ) : (
        <div className="er-products" data-stagger="">
          {shown.map((p) => (
            <Link key={p.productId} href={`${base}/catalogue/${p.code}`} className="er-product" data-cursor="Quote">
              <div className="er-product__media">
                {p.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo} alt={p.name} loading="lazy" />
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
                  <span className="er-product__code">
                    Ref. {p.code}
                    {p.category ? ` · ${p.category}` : ""} · Price on request
                  </span>
                </span>
                <span className="er-product__go" aria-hidden="true">
                  <Arrow />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
