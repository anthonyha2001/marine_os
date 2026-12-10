// Fuzzy matching for the command bar: a typed query against a title (and keywords). Higher is better;
// 0 means no match. Exact and prefix matches beat word starts, which beat initials ("po" → Purchase
// orders) and loose letter order. Pure, so it is unit-tested.

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function subsequence(q: string, t: string) {
  let i = 0, gaps = 0, last = -1;
  for (let j = 0; j < t.length && i < q.length; j++) {
    if (t[j] === q[i]) {
      if (last >= 0 && j - last > 1) gaps++;
      last = j;
      i++;
    }
  }
  return i === q.length ? gaps : -1;
}

export function score(query: string, title: string, keywords: string[] = []): number {
  const q = norm(query.trim());
  if (!q) return 1;
  const t = norm(title);
  if (t === q) return 100;
  if (t.startsWith(q)) return 90 - Math.min(10, t.length - q.length) / 2;
  const words = t.split(/[\s/·&,-]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(q))) return 75;
  // Every query word starts a title word ("cust state" → Customer statements).
  const qWords = q.split(/\s+/).filter(Boolean);
  if (qWords.length > 1 && qWords.every((qw) => words.some((w) => w.startsWith(qw)))) return 70;
  const initials = words.map((w) => w[0]).join("");
  if (q.length >= 2 && initials.startsWith(q)) return 65;
  if (t.includes(q)) return 55;
  for (const k of keywords) {
    const kk = norm(k);
    if (kk.startsWith(q)) return 50;
    if (kk.includes(q)) return 40;
  }
  if (q.length >= 3) {
    const gaps = subsequence(q, t);
    if (gaps >= 0 && gaps <= 2) return 30 - gaps * 5;
  }
  return 0;
}

/** Items that match, best first; ties keep their original order (stable). */
export function rank<T>(query: string, items: T[], get: (item: T) => { title: string; keywords?: string[] }, boost?: (item: T) => number): T[] {
  return items
    .map((item, i) => {
      const { title, keywords } = get(item);
      const s = score(query, title, keywords);
      return { item, i, s: s > 0 ? s + (boost?.(item) ?? 0) : 0 };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.item);
}
