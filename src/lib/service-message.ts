// Words for engine service status (see engineService in dashboard/compute.ts): the short line shown
// in lists, and the WhatsApp message to the owner. Pure, so pages on the server and client share it.
import { SERVICE_HOURS, type EngineService } from "@/lib/dashboard/compute";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));

/** One line: "Due: 112 h since service" / "Due since 3 Oct 2026" / "Due 28 Dec 2026" / "Next 3 Jun 2027". */
export function serviceSummary(s: EngineService) {
  if (s.state === "unknown" || !s.nextDate) return "No service recorded here";
  const hours = s.hoursSince !== null ? `${s.hoursSince} h since service` : null;
  if (s.state === "due") return s.by.includes("hours") ? `Due: ${hours}` : `Due since ${fmt(s.nextDate)}`;
  if (s.state === "soon") return s.by.includes("hours") ? `Soon: ${hours}` : `Due ${fmt(s.nextDate)}`;
  return `Next by ${fmt(s.nextDate)}${hours ? ` or ${SERVICE_HOURS - (s.hoursSince ?? 0)} h` : ""}`;
}

/** A polite WhatsApp message to the owner about the coming or overdue service. */
export function serviceMessage(owner: string | null, vessel: string, s: EngineService, company: string) {
  const hello = `Hello${owner ? ` ${owner}` : ""},`;
  const since = s.last ? ` since ${vessel}'s last service with us on ${fmt(s.last.date)}` : "";
  let why: string;
  if (s.by.includes("hours") && s.hoursSince !== null) why = `the engines have run about ${s.hoursSince} hours${since}, and the ${SERVICE_HOURS}-hour service is ${s.state === "due" ? "due" : "coming up"}.`;
  else if (s.state === "due") why = `it has been 12 months or more${since}, so the yearly engine service is due.`;
  else why = `${vessel}'s yearly engine service is due on ${s.nextDate ? fmt(s.nextDate) : "soon"}.`;
  return `${hello} ${why} Shall we book it?\n\n${company}`;
}

/** Lebanese numbers as WhatsApp wants them: digits only, country code first. Null without a usable number. */
export function whatsappLink(phone: string | null | undefined, text: string) {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "").replace(/^0+/, "");
  if (digits.length < 7) return null;
  return `https://wa.me/${digits.startsWith("961") || digits.length > 10 ? digits : `961${digits}`}?text=${encodeURIComponent(text)}`;
}
