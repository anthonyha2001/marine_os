import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, IdCard, Pencil } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday, dayFormat } from "@/lib/dates";
import { getPayrollRules, listEmployees, listPayrollRuns, outstandingAdvances } from "@/lib/data/payroll";
import { formatMoney, round2 } from "@/lib/money";
import { PAY_FREQUENCIES, RUN_STATUS } from "@/lib/payroll";
import { serviceLength } from "@/lib/payroll-summary";
import { Modal } from "@/components/modal";
import { Badge, EmptyState, secondaryButton } from "@/components/ui";
import { Card, Facts, MetricStrip, RecordHeader, RecordLayout, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { ActiveToggle } from "../active-toggle";
import { EmployeeForm } from "../employee-form";
import { RecordHistory } from "@/components/record-history";

// Employee record (D-068), after Odoo Employees: who they are, how they are paid, and every payroll
// they were on. Leave days and documents need new tables and wait for the owner's approval.

const TONE = { DRAFT: "gray", APPROVED: "amber", PAID: "green" } as const;

async function Employee({ params, searchParams }: { params: Promise<{ company: string; employeeId: string }>; searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const [{ company, employeeId }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "payroll");
  const [staff, runs, advances, rules] = await Promise.all([listEmployees(slug), listPayrollRuns(slug), outstandingAdvances(slug), getPayrollRules(slug)]);
  const e = staff.find((x) => x.id === employeeId);
  if (!e) notFound();
  const base = `/c/${slug}/staff/${e.id}`;
  const today = businessToday();
  const year = today.slice(0, 4);

  const history = runs.flatMap((r) => r.lines.filter((l) => l.employeeId === e.id).map((l) => ({ run: r, line: l })));
  const counted = history.filter((h) => h.run.status !== "DRAFT" && h.run.periodStart.toISOString().startsWith(year));
  const grossYear = round2(counted.reduce((s, h) => s + h.line.gross, 0));
  const netYear = round2(counted.reduce((s, h) => s + h.line.net, 0));
  const owed = round2((advances.byName.get(e.name.trim().toLowerCase()) ?? 0) - (advances.repaid.get(e.id) ?? 0));

  return (
    <>
      <RecordHeader
        back={{ href: `/c/${slug}/staff`, label: "Staff" }}
        title={e.name}
        badges={
          <>
            <Badge tone={e.active ? "green" : "gray"}>{e.active ? "Active" : "Left"}</Badge>
            <Badge tone={e.payFrequency === "MONTHLY" ? "blue" : "amber"}>{PAY_FREQUENCIES[e.payFrequency]}</Badge>
          </>
        }
        meta={[e.position, e.startDate && `since ${dayFormat.format(e.startDate)}`].filter(Boolean).join(" · ")}
        actions={
          <>
            <Link href={`${base}?edit=1`} scroll={false} className={secondaryButton}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
            <ActiveToggle companySlug={slug} employeeId={e.id} name={e.name} active={e.active} />
          </>
        }
      />
      {search.saved && (
        <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Employee saved.
        </p>
      )}

      <div className="mb-5">
        <MetricStrip
          metrics={[
            { label: "Base salary", value: formatMoney(e.baseSalary), hint: `per ${e.payFrequency === "MONTHLY" ? "month" : "week"}` },
            { label: `Gross ${year}`, value: formatMoney(grossYear), hint: `${counted.length} payroll${counted.length === 1 ? "" : "s"}, approved or paid` },
            { label: `Net ${year}`, value: formatMoney(netYear) },
            { label: "Advance owed", value: owed > 0 ? formatMoney(owed) : "—", hint: "staff advances less repayments", tone: owed > 0 ? "danger" : undefined },
            { label: "Service", value: e.startDate ? serviceLength(e.startDate, today) : "—" },
          ]}
        />
      </div>

      <RecordLayout
        aside={
          <>
          <Card title="Details" icon={IdCard}>
            <Facts
              items={[
                { label: "Job title", value: e.position },
                { label: "Phone", value: e.phone },
                { label: "ID / NSSF number", value: e.idNumber },
                { label: "Started", value: e.startDate ? dayFormat.format(e.startDate) : null },
                { label: "Declared to the NSSF", value: e.nssfEnrolled ? "Yes" : "No" },
                { label: "Yearly tax exemption", value: e.taxExemption ? formatMoney(e.taxExemption) : "None" },
                { label: "Notes", value: e.notes ? <span className="whitespace-pre-line">{e.notes}</span> : null },
              ]}
            />
          </Card>
          <RecordHistory slug={slug} entity="Employee" id={employeeId} />
          </>
        }
      >
        <Card title="Pay history" icon={Banknote} count={history.length} flush>
          {history.length === 0 ? (
            <EmptyState icon={Banknote} title="Not on a payroll yet" description="They are added to the next payroll of their pay frequency." />
          ) : (
            <div className="overflow-x-auto">
              <table className={`${table.table} min-w-[44rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Payroll</th>
                    <th scope="col" className={table.thNum}>Gross</th>
                    <th scope="col" className={table.thNum}>NSSF + tax</th>
                    <th scope="col" className={table.thNum}>Advance back</th>
                    <th scope="col" className={table.thNum}>Net</th>
                    <th scope="col" className={table.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(({ run, line }) => (
                    <OpenRow key={line.id} href={`/c/${slug}/payroll/${run.id}`} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`/c/${slug}/payroll/${run.id}`} className="font-medium text-brand hover:underline">
                          {run.label}
                        </Link>
                        <span className="block font-mono text-xs text-muted">{run.number}</span>
                      </td>
                      <td className={table.tdNum}>{formatMoney(line.gross)}</td>
                      <td className={table.tdNum}>{formatMoney(round2(line.nssfEmployee + line.incomeTax))}</td>
                      <td className={table.tdNum}>{line.advance ? formatMoney(line.advance) : "—"}</td>
                      <td className={`${table.tdNum} font-semibold`}>{formatMoney(line.net)}</td>
                      <td className={table.td}>
                        <Badge tone={TONE[run.status]}>{RUN_STATUS[run.status]}</Badge>
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </RecordLayout>

      {search.edit && (
        <Modal title={`Edit ${e.name}`} closeHref={base} size="md">
          <EmployeeForm key={crypto.randomUUID()} companySlug={slug} employee={e} defaultExemption={rules.defaultExemption} />
        </Modal>
      )}
    </>
  );
}

export default function EmployeePage({ params, searchParams }: PageProps<"/c/[company]/staff/[employeeId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Employee params={params} searchParams={searchParams as Promise<{ edit?: string; saved?: string }>} />
    </Suspense>
  );
}
