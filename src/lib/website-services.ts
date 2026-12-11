// Service pages of the website (D-092): the address of each service, and the owner's steps and questions
// written as plain text in the editor (one step per line, questions separated by an empty line).

export type ServiceStep = { title: string; text: string };
export type ServiceFaq = { q: string; a: string };

export function serviceSlug(title: string) {
  const s = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  return s || "service";
}

/** "Inspection: we lift the boat and look at the blades" → { title, text }. A line without ":" is a title alone. */
export function parseSteps(text: string | null | undefined): ServiceStep[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((l) => {
      const at = l.indexOf(":");
      return at > 0 ? { title: l.slice(0, at).trim().slice(0, 80), text: l.slice(at + 1).trim().slice(0, 400) } : { title: l.slice(0, 80), text: "" };
    });
}
export const stepsText = (steps: ServiceStep[]) => steps.map((s) => (s.text ? `${s.title}: ${s.text}` : s.title)).join("\n");

/** Blocks separated by an empty line: the first line is the question, the rest the answer. */
export function parseFaq(text: string | null | undefined): ServiceFaq[] {
  return (text ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length >= 2)
    .slice(0, 12)
    .map(([q, ...a]) => ({ q: q.slice(0, 200), a: a.join("\n").slice(0, 1500) }));
}
export const faqText = (faq: ServiceFaq[]) => faq.map((f) => `${f.q}\n${f.a}`).join("\n\n");

export const asSteps = (v: unknown): ServiceStep[] => (Array.isArray(v) ? v.filter((s): s is ServiceStep => !!s && typeof (s as ServiceStep).title === "string") : []);
export const asFaq = (v: unknown): ServiceFaq[] => (Array.isArray(v) ? v.filter((f): f is ServiceFaq => !!f && typeof (f as ServiceFaq).q === "string" && typeof (f as ServiceFaq).a === "string") : []);
