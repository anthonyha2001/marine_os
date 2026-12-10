import { Suspense } from "react";
import Link from "next/link";
import { Banknote, CalendarRange, Plus, Settings2 } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { dayFormat } from "@/lib/dates";
import { getPayrollRules, listEmployees, listPayrollRuns } from "@/lib/data/payroll";
import { formatMoney, round2 } from "@/lib/money";
import { PAY_FREQUENCIES, RUN_STATUS } from "@/lib/payroll";
import { COMPANIES } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";
import { NewRunForm } from "./new-run-form";
import { PayrollSettingsForm } from "./settings-form";

const TONE = { DRAFT: "gray", APPROVED: "amber", PAID: "green" } as const;
type Search = { new?: string; settings?: string; settingsSaved?: string; v?: string };
const VIEWS = { all: "All", DRAFT: "Draft", APPROVED: "Approved, to pay", PAID: "Paid" } as const;

async function PayrollContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, { new: creating, settings, settingsSaved, v }] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "payroll");
  const base = `/c/${slug}/payroll`;
  const [runs, staff, rules] = await Promise.all([listPayrollRuns(slug), listEmployees(slug), getPayrollRules(slug)]);
  const active = staff.filter((e) => e.active);
  const year = new Date().getUTCFullYear();
  const paidThisYear = round2(runs.filter((r) => r.status === "PAID" && r.periodStart.getUTCFullYear() === year).reduce((s, r) => s + r.totalNet, 0));
  const waiting = runs.filter((r) => r.status !== "PAID");
  const view = v && v in VIEWS ? (v as keyof typeof VIEWS) : "all";
  const shown = view === "all" ? runs : runs.filter((r) => r.status === view);

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Payroll"
        description="One payroll per month or per week: adjust bonuses and deductions, approve, print the sheet for staff to sign, then pay."
        action={
          <>
            <ButtonLink icon={CalendarRange} href={`${base}/summary`} variant="secondary">
              Summary by month
            </ButtonLink>
            <ButtonLink icon={Settings2} href={`${base}?settings=1`} variant="secondary">
              NSSF & tax settings
            </ButtonLink>
            <ButtonLink icon={Plus} href={`${base}?new=1`}>New payroll</ButtonLink>
          </>
        }
      />
      {settingsSaved && (
        <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Payroll settings saved. New payrolls (and drafts you save again) use them.
        </p>
      )}
      {!rules.saved && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          NSSF uses default rates and no income tax is withheld yet.{" "}
          <Link href={`${base}?settings=1`} className="font-medium underline">
            Review the NSSF & tax settings
          </Link>{" "}
          with your accountant before the first real payroll.
        </p>
      )}
      <div className="mt-6">
        <MetricStrip
          metrics={[
            { label: `Paid in ${year}`, value: formatMoney(paidThisYear), hint: "net salaries paid out", href: `${base}/summary` },
            { label: "Waiting to be paid", value: formatMoney(round2(waiting.reduce((s, r) => s + r.totalNet, 0))), hint: `${waiting.length} payroll${waiting.length === 1 ? "" : "s"} in draft or approved`, href: waiting.length ? withParams(base, { v: "APPROVED" }) : undefined },
            { label: "Active staff", value: String(active.length), hint: "manage on the Staff page", href: `/c/${slug}/staff` },
          ]}
        />
      </div>

      <div className="mt-5">
        <IndexFrame
          views={(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k })} active={view === k} label={VIEWS[k]} count={k === "all" ? runs.length : runs.filter((r) => r.status === k).length} tone={k === "APPROVED" ? "amber" : undefined} />
          ))}
        >
          <div className="overflow-x-auto">
            {shown.length === 0 ? (
              <EmptyState
                icon={Banknote}
                title={runs.length ? "No payroll in this view" : "No payroll yet"}
                description={runs.length ? undefined : active.length ? "Start the first one for this month or week." : "Add your staff first, then start a payroll."}
                action={!runs.length && !active.length && <ButtonLink href={`/c/${slug}/staff?new=1`} variant="secondary">Add staff</ButtonLink>}
              />
            ) : (
              <table className={`${table.table} min-w-[52rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Payroll</th>
                    <th scope="col" className={table.th}>Period</th>
                    <th scope="col" className={table.th}>Frequency</th>
                    <th scope="col" className={table.thNum}>Staff</th>
                    <th scope="col" className={table.thNum}>Gross</th>
                    <th scope="col" className={table.thNum}>Net to pay</th>
                    <th scope="col" className={table.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <OpenRow key={r.id} href={`${base}/${r.id}`} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`${base}/${r.id}`} className="font-mono text-xs font-medium text-brand hover:underline">
                          {r.number}
                        </Link>
                      </td>
                      <td className={`${table.td} font-medium text-foreground`}>{r.label}</td>
                      <td className={`${table.td} text-muted`}>{PAY_FREQUENCIES[r.frequency]}</td>
                      <td className={table.tdNum}>{r.lines.length}</td>
                      <td className={table.tdNum}>{formatMoney(r.totalGross)}</td>
                      <td className={`${table.tdNum} font-semibold`}>{formatMoney(r.totalNet)}</td>
                      <td className={table.td}>
                        <Badge tone={TONE[r.status]}>{RUN_STATUS[r.status]}</Badge>
                        {r.payDate && <span className="ml-2 text-xs text-muted">{dayFormat.format(r.payDate)}</span>}
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </IndexFrame>
      </div>

      {settings && (
        <Modal title="NSSF & income-tax settings" closeHref={base} size="lg">
          <PayrollSettingsForm key={crypto.randomUUID()} companySlug={slug} rules={rules} />
        </Modal>
      )}
      {creating && (
        <Modal title="New payroll" closeHref={base} size="md">
          <NewRunForm
            key={crypto.randomUUID()}
            companySlug={slug}
            counts={{ MONTHLY: active.filter((e) => e.payFrequency === "MONTHLY").length, WEEKLY: active.filter((e) => e.payFrequency === "WEEKLY").length }}
          />
        </Modal>
      )}
    </>
  );
}

export default function PayrollPage({ params, searchParams }: PageProps<"/c/[company]/payroll">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading payroll…</p>}>
      <PayrollContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
