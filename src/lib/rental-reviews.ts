// Reviews of boat rentals (D-103). Only a customer whose rental is finished (returned) may write one, once per
// booking, until REVIEW_DAYS after the last day (Airbnb gives 14 days; rentals here are fewer, so a month).
// Nothing here is invented: with no review the boat's page says so, averages come only from what customers sent.

export const REVIEW_DAYS = 30;

/** The three things a renter may also rate (Click&Boat asks about the same: as described, condition, the welcome). */
export const REVIEW_PARTS = [
  { key: "accuracy", label: "As described", ask: "Was the boat as on its page?" },
  { key: "condition", label: "Clean and in order", ask: "Was it clean and in good order?" },
  { key: "team", label: "The team", ask: "On time, clear and helpful?" },
] as const;
export type ReviewPart = (typeof REVIEW_PARTS)[number]["key"];

export type ReviewLike = { rating: number; accuracy?: number | null; condition?: number | null; team?: number | null };

/** "Anthony Hasrouny" -> "Anthony H.": the name a review is shown under. */
export function shownName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A renter";
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1].charAt(0).toUpperCase()}.` : first;
}

const dayMs = 86400000;
const at = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** Whether a booking may be reviewed today: returned, and its last day at most REVIEW_DAYS ago. */
export function reviewOpen(b: { status: string; end: string }, today: string): boolean {
  if (b.status !== "RETURNED") return false;
  const since = (at(today) - at(b.end)) / dayMs;
  return since >= 0 && since <= REVIEW_DAYS;
}

/** The last day a review can still be written. */
export function reviewUntil(end: string): string {
  return new Date(at(end) + REVIEW_DAYS * dayMs).toISOString().slice(0, 10);
}

/** Average and spread of the shown reviews. Part averages only once 3 reviews have rated that part. */
export function summarize(reviews: ReviewLike[]) {
  const count = reviews.length;
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
  const spread = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));
  const parts = REVIEW_PARTS.map((p) => {
    const xs = reviews.map((r) => r[p.key]).filter((x): x is number => typeof x === "number");
    return { key: p.key, label: p.label, average: xs.length >= 3 ? avg(xs) : null };
  }).filter((p) => p.average !== null);
  return { count, average: avg(reviews.map((r) => r.rating)), spread, parts };
}
export type ReviewSummary = ReturnType<typeof summarize>;

/** A star rating from a form field: 1 to 5, or null when not given. */
export function starsOf(v: FormDataEntryValue | null): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}
