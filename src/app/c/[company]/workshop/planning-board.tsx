import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { JOB_STATUS, type JobCardRow } from "@/lib/data/workshop";
import { addDays, type PartShort } from "@/lib/dashboard/compute";
import { isoDay } from "@/lib/dates";
import { withParams } from "@/lib/url";

// Planning by technician and day (after Odoo Field Service's "By user" Gantt view, which also keeps
// unassigned work on the board). A job sits on its due date. To move it, change the due date or
// the technician on the job card: there is no drag and drop yet.

const DAY_NAME = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const CHIP: Record<string, string> = {
  OPEN: "border-l-blue-500",
  IN_PROGRESS: "border-l-amber-500",
  ON_HOLD: "border-l-red-500",
};

/** Monday of the week holding `day` (YYYY-MM-DD). */
function monday(day: string) {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, dow === 0 ? -6 : 1 - dow);
}

export function PlanningBoard({
  slug,
  jobs,
  short,
  todayIso,
  week,
  here,
}: {
  slug: string;
  jobs: JobCardRow[];
  short: Map<string, PartShort[]>;
  todayIso: string;
  week?: string;
  here: string;
}) {
  const start = monday(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : todayIso);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6];
  const NONE = "";
  const techs = [...new Set(jobs.map((j) => j.technician?.trim() ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const rows = [...techs, NONE];
  const weekHref = (d: string | null) => withParams(here, { layout: "plan", week: d });

  // Columns: earlier than this week (late or due before), the seven days, later, and no date.
  type Col = "before" | "after" | "none" | string;
  const colOf = (j: JobCardRow): Col => {
    if (!j.dueDate) return "none";
    const d = isoDay(j.dueDate);
    return d < start ? "before" : d > end ? "after" : d;
  };
  const cols: { key: Col; label: string; sub?: string; today?: boolean }[] = [
    { key: "before", label: start <= todayIso ? "Late or earlier" : "Earlier" },
    ...days.map((d) => ({ key: d, label: DAY_NAME.format(new Date(`${d}T00:00:00Z`)), today: d === todayIso })),
    { key: "after", label: "Later" },
    { key: "none", label: "No due date" },
  ];
  const cell = (tech: string, col: Col) => jobs.filter((j) => (j.technician?.trim() ?? "") === tech && colOf(j) === col);

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Link href={weekHref(addDays(start, -7))} scroll={false} aria-label="Previous week" className="inline-flex size-8 items-center justify-center rounded-md border border-border hover:bg-surface-2">
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <Link href={weekHref(addDays(start, 7))} scroll={false} aria-label="Next week" className="inline-flex size-8 items-center justify-center rounded-md border border-border hover:bg-surface-2">
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <p className="text-[13px] font-medium text-foreground">
          Week of {DAY_NAME.format(new Date(`${start}T00:00:00Z`))}
        </p>
        {monday(todayIso) !== start && (
          <Link href={weekHref(null)} scroll={false} className="rounded-md border border-border px-2.5 py-1 text-[12.5px] font-medium hover:bg-surface-2">
            This week
          </Link>
        )}
        <span className="ml-auto flex flex-wrap gap-3 text-[11.5px] text-muted">
          {(["OPEN", "IN_PROGRESS", "ON_HOLD"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span className={`h-2.5 w-1 rounded-sm border-l-4 ${CHIP[s]}`} aria-hidden />
              {JOB_STATUS[s]}
            </span>
          ))}
        </span>
      </div>
      {jobs.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-muted">No job card is in the workshop.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[72rem] table-fixed border-collapse text-[12.5px]">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-36 border-b border-r border-border bg-surface-2 px-3 py-2 text-left text-[11.5px] font-medium text-muted">
                  Technician
                </th>
                {cols.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={`border-b border-r border-border px-2 py-2 text-left text-[11.5px] font-medium last:border-r-0 ${c.today ? "bg-brand-soft text-foreground" : "bg-surface-2 text-muted"}`}
                  >
                    {c.label}
                    {c.today && <span className="ml-1 text-brand">today</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((tech) => {
                const mine = jobs.filter((j) => (j.technician?.trim() ?? "") === tech);
                if (tech === NONE && mine.length === 0) return null;
                return (
                  <tr key={tech || "none"} className="border-b border-border last:border-b-0">
                    <th scope="row" className="sticky left-0 z-10 border-r border-border bg-surface px-3 py-2 text-left align-top font-medium text-foreground">
                      {tech || <span className="text-warning">No technician</span>}
                      <span className="block text-[11.5px] font-normal text-muted">
                        {mine.length} job{mine.length === 1 ? "" : "s"}
                      </span>
                    </th>
                    {cols.map((c) => (
                      <td key={c.key} className={`border-r border-border p-1.5 align-top last:border-r-0 ${c.today ? "bg-brand-soft/40" : ""}`}>
                        <div className="flex flex-col gap-1">
                          {cell(tech, c.key).map((j) => {
                            const late = c.key === "before" && !!j.dueDate && isoDay(j.dueDate) < todayIso;
                            return (
                              <Link
                                key={j.id}
                                href={withParams(here, { view: j.id })}
                                scroll={false}
                                title={`${j.number} · ${JOB_STATUS[j.status]}${j.dueDate ? ` · due ${isoDay(j.dueDate)}` : ""}\n${j.complaint}`}
                                className={`block rounded border border-l-4 border-border bg-surface-2 px-1.5 py-1 leading-4 text-foreground hover:bg-surface-3 ${CHIP[j.status] ?? ""}`}
                              >
                                <span className="block truncate font-mono text-[11px] font-semibold">JC {j.number.split("-").pop()}</span>
                                <span className="block truncate">{j.vessel?.name ?? j.customerName}</span>
                                {(late || short.has(j.id)) && (
                                  <span className="block truncate text-[11px] font-medium text-danger">
                                    {[late && "late", short.has(j.id) && "parts short"].filter(Boolean).join(" · ")}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-border px-4 py-2 text-[12px] text-muted">
        <Link href={`/c/${slug}/appointments`} className="text-brand hover:underline">Appointments</Link> are planned on their own page.
      </p>
    </section>
  );
}
