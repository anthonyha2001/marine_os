// Command-bar utilities: arithmetic, VAT, USD↔LBP and date maths. Pure functions, no eval, so the
// palette can answer as you type and the tests can run without a browser.

export type CalcAnswer = { value: string; detail: string; copy: string };

const VAT = 0.11; // same as VAT_RATE in lib/money.ts (kept literal: this module also runs in the browser)

// ---------------------------------------------------------------- arithmetic

type Tok = { k: "n"; v: number } | { k: "op"; v: string } | { k: "(" } | { k: ")" };

function tokenize(src: string): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  const s = src.replace(/[,\s]/g, "").replace(/[×x]/g, "*").replace(/÷/g, "/");
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      let num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) return null;
      if (/[kK]/.test(s[j] ?? "")) {
        num *= 1e3;
        j++;
      } else if (s[j] === "m" || s[j] === "M") {
        num *= 1e6;
        j++;
      }
      out.push({ k: "n", v: num });
      i = j;
    } else if ("+-*/^%".includes(c)) {
      out.push({ k: "op", v: c });
      i++;
    } else if (c === "(" || c === ")") {
      out.push({ k: c });
      i++;
    } else return null;
  }
  return out;
}

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3, "u-": 4 };

/** Evaluates + - * / % ^ and brackets. Returns null for anything that isn't a whole expression. */
export function evaluate(src: string): number | null {
  const toks = tokenize(src);
  if (!toks || toks.length === 0) return null;
  const out: (number | string)[] = [];
  const ops: string[] = [];
  let prev: Tok | null = null;
  for (const t of toks) {
    if (t.k === "n") out.push(t.v);
    else if (t.k === "(") ops.push("(");
    else if (t.k === ")") {
      while (ops.length && ops.at(-1) !== "(") out.push(ops.pop()!);
      if (ops.pop() !== "(") return null;
    } else {
      const unary = t.v === "-" && (!prev || prev.k === "op" || prev.k === "(");
      if (unary) {
        ops.push("u-");
      } else {
        const op = t.v;
        while (ops.length) {
          const top = ops.at(-1)!;
          if (top === "(") break;
          const right = op === "^";
          if (PREC[top] > PREC[op] || (PREC[top] === PREC[op] && !right)) out.push(ops.pop()!);
          else break;
        }
        ops.push(op);
      }
    }
    prev = t;
  }
  while (ops.length) {
    const op = ops.pop()!;
    if (op === "(") return null;
    out.push(op);
  }
  const st: number[] = [];
  for (const x of out) {
    if (typeof x === "number") st.push(x);
    else if (x === "u-") {
      if (!st.length) return null;
      st.push(-st.pop()!);
    } else {
      if (st.length < 2) return null;
      const b = st.pop()!, a = st.pop()!;
      st.push(x === "+" ? a + b : x === "-" ? a - b : x === "*" ? a * b : x === "/" ? a / b : x === "%" ? a % b : a ** b);
    }
  }
  return st.length === 1 && Number.isFinite(st[0]) ? st[0] : null;
}

export function fmt(n: number, digits = 2) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

// ---------------------------------------------------------------- dates

const DAY = 86400000;
const UNIT: Record<string, number> = { d: 1, day: 1, days: 1, w: 7, wk: 7, week: 7, weeks: 7 };

function parseDate(s: string, today: Date): Date | null {
  const t = s.trim().toLowerCase();
  if (t === "today" || t === "now") return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (t === "tomorrow") return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (t === "yesterday") return new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(t); // Lebanese order: day/month/year
  if (dmy) return new Date(+dmy[3], +dmy[2] - 1, +dmy[1]);
  return null;
}

const longDate = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function dateAnswer(q: string, today: Date): CalcAnswer | null {
  // "today + 30 days", "2026-12-01 - 2 weeks", "+45d", "in 3 weeks", "3 months from 1/2/2027"
  let m = /^(?:in\s+)?([+-]?\s*\d+)\s*(d|days?|w|wk|weeks?|months?|mo)(?:\s+from\s+(.+))?$/.exec(q);
  let base: Date | null = today;
  let n: number, unit: string;
  if (m) {
    n = Number(m[1].replace(/\s/g, ""));
    unit = m[2];
    if (m[3]) base = parseDate(m[3], today);
  } else {
    m = /^(.+?)\s*([+-])\s*(\d+)\s*(d|days?|w|wk|weeks?|months?|mo)$/.exec(q);
    if (!m) return null;
    base = parseDate(m[1], today);
    n = Number(m[3]) * (m[2] === "-" ? -1 : 1);
    unit = m[4];
  }
  if (!base) return null;
  base = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const d = /^mo/.test(unit) ? new Date(base.getFullYear(), base.getMonth() + n, base.getDate()) : new Date(base.getTime() + n * (UNIT[unit] ?? 1) * DAY);
  return { value: longDate(d), detail: `${n >= 0 ? "+" : ""}${n} ${unit} from ${longDate(base)}`, copy: isoDate(d) };
}

function daysBetween(q: string, today: Date): CalcAnswer | null {
  // "days until 2027-01-15", "days since 1/11/2026", "2026-12-01 to 2027-01-15"
  let a: Date | null = null, b: Date | null = null;
  const until = /^days?\s+(until|till|to|since|from)\s+(.+)$/.exec(q);
  if (until) {
    const d = parseDate(until[2], today);
    if (!d) return null;
    const t = parseDate("today", today)!;
    [a, b] = /since|from/.test(until[1]) ? [d, t] : [t, d];
  } else {
    const range = /^(.+?)\s+(?:to|→|-->)\s+(.+)$/.exec(q);
    if (!range) return null;
    a = parseDate(range[1], today);
    b = parseDate(range[2], today);
  }
  if (!a || !b) return null;
  const n = Math.round((b.getTime() - a.getTime()) / DAY);
  return { value: `${fmt(n, 0)} day${Math.abs(n) === 1 ? "" : "s"}`, detail: `${longDate(a)} → ${longDate(b)}`, copy: String(n) };
}

// ---------------------------------------------------------------- the one entry point

/**
 * Answers a palette query, or null when it isn't a sum. `lbpPerUsd` is the company's stored rate
 * (null when none is set: currency questions then say so instead of guessing).
 */
export function answer(raw: string, opts: { lbpPerUsd: number | null; today?: Date }): CalcAnswer | null {
  const q = raw.trim().toLowerCase().replace(/^=\s*/, "");
  if (!q) return null;
  const today = opts.today ?? new Date();

  // VAT: "vat 1200" (add 11%), "1332 incl vat" / "1332 inc vat" (take it out)
  let m = /^(?:vat|\+vat)\s+(.+)$|^(.+?)\s*\+\s*vat$/.exec(q);
  if (m) {
    const n = evaluate(m[1] ?? m[2]);
    if (n === null) return null;
    const vat = n * VAT;
    return { value: `$${fmt(n + vat)}`, detail: `${fmt(n)} + 11% VAT (${fmt(vat)})`, copy: (n + vat).toFixed(2) };
  }
  m = /^(.+?)\s*(?:incl?\.?|including|inc)\s*vat$/.exec(q);
  if (m) {
    const gross = evaluate(m[1]);
    if (gross === null) return null;
    const net = gross / (1 + VAT);
    return { value: `$${fmt(net)}`, detail: `${fmt(gross)} incl. VAT → ${fmt(net)} + ${fmt(gross - net)} VAT`, copy: net.toFixed(2) };
  }

  // Currency: "250 usd to lbp", "$250", "4.5m lbp in usd", "250 usd"
  m = /^\$?\s*([0-9.,kKmM+\-*/() ]+?)\s*(usd|\$|dollars?|lbp|ll|l\.l\.|lira)?(?:\s+(?:to|in|=)\s+(usd|\$|dollars?|lbp|ll|lira))?$/.exec(q);
  const hasCurrency = m && (m[2] || m[3] || q.startsWith("$"));
  if (m && hasCurrency) {
    const n = evaluate(m[1]);
    if (n === null) return null;
    const from = /lbp|ll|l\.l\.|lira/.test(m[2] ?? "") ? "LBP" : "USD";
    const to = m[3] ? (/lbp|ll|lira/.test(m[3]) ? "LBP" : "USD") : from === "USD" ? "LBP" : "USD";
    if (from === to) return { value: `${from === "USD" ? "$" : ""}${fmt(n)}${from === "LBP" ? " LBP" : ""}`, detail: "Same currency", copy: String(n) };
    if (!opts.lbpPerUsd) return { value: "No rate set", detail: "Set today's USD/LBP rate in Company details first", copy: "" };
    const r = opts.lbpPerUsd;
    return from === "USD"
      ? { value: `${fmt(n * r, 0)} LBP`, detail: `$${fmt(n)} at ${fmt(r, 0)} LBP/USD`, copy: String(Math.round(n * r)) }
      : { value: `$${fmt(n / r)}`, detail: `${fmt(n, 0)} LBP at ${fmt(r, 0)} LBP/USD`, copy: (n / r).toFixed(2) };
  }

  const d = dateAnswer(q, today) ?? daysBetween(q, today);
  if (d) return d;

  // Plain arithmetic, but only when it is really a sum (a bare number is a search, e.g. an invoice number).
  if (!/[+\-*/^%×÷()]/.test(q.replace(/^-/, ""))) return null;
  const n = evaluate(q);
  if (n === null) return null;
  return { value: fmt(n, 6), detail: raw.trim(), copy: String(Number(n.toFixed(10))) };
}
