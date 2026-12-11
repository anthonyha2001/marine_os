// A calendar file (iCalendar, RFC 5545) for a boat's bookings (D-105): Google Calendar, Apple Calendar and Outlook
// subscribe to it by its private link. Whole days are all-day events; hours are timed in the marina's time zone.

export type CalEvent = {
  uid: string;
  start: string; // yyyy-mm-dd
  end: string; // yyyy-mm-dd, last day included
  startMinute?: number | null; // hours: minutes after midnight, one day only
  endMinute?: number | null;
  summary: string;
  description?: string;
  status?: "CONFIRMED" | "TENTATIVE";
};

/** Text with the characters iCalendar needs escaped. */
export function icalText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets go on with a space at the start of the next line (RFC 5545, 3.1). */
export function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let part = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(part);
      part = "";
      size = 0;
    }
    part += ch;
    size += n;
  }
  out.push(part);
  return out.join("\r\n ");
}

const day = (s: string) => s.replace(/-/g, "");
const next = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function calendar(name: string, events: CalEvent[], tz = "Asia/Beirut", now = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Marine OS//Boat rentals//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${icalText(name)}`, `X-WR-TIMEZONE:${tz}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${stamp(now)}`);
    if (e.startMinute != null && e.endMinute != null && e.start === e.end) {
      lines.push(`DTSTART;TZID=${tz}:${day(e.start)}T${clock(e.startMinute)}`, `DTEND;TZID=${tz}:${day(e.start)}T${clock(e.endMinute)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${day(e.start)}`, `DTEND;VALUE=DATE:${day(next(e.end))}`);
    }
    lines.push(`SUMMARY:${icalText(e.summary)}`);
    if (e.description) lines.push(`DESCRIPTION:${icalText(e.description)}`);
    lines.push(`STATUS:${e.status ?? "CONFIRMED"}`, "TRANSP:OPAQUE", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
