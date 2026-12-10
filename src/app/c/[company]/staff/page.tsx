import { Suspense } from "react";
import Link from "next/link";
import { IdCard, Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { dayFormat } from "@/lib/dates";
import { getPayrollRules, listEmployees, outstandingAdvances } from "@/lib/data/payroll";
import { formatMoney, round2 } from "@/lib/money";
import { PAY_FREQUENCIES, monthlyEquivalent } from "@/lib/payroll";
import { COMPANIES } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { Badge, ButtonLink, EmptyState, PageHeader, SearchBar } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { withParams } from "@/lib/url";
import { ActiveToggle } from "./active-toggle";
import { EmployeeForm } from "./employee-form";

type Search = { q?: string; new?: string; edit?: string; saved?: string; left?: string };

async function StaffContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "payroll");
  const base = `/c/${slug}/staff`;
  const [all, advances, rules] = await Promise.all([listEmployees(slug), outstandingAdvances(slug), getPayrollRules(slug)]);
  const active = all.filter((e) => e.active);
  const needle = (search.q ?? "").trim().toLowerCase();
  const shown = all.filter((e) => (search.left ? !e.active : e.active) && (!needle || e.name.toLowerCase().includes(needle) || (e.position ?? "").toLowerCase().includes(needle)));
  const monthly = round2(active.reduce((s, e) => s + monthlyEquivalent(e.payFrequency, e.baseSalary), 0));
  const editing = search.edit ? all.find((e) => e.id === search.edit) : undefined;
  const advanceOf = (e: (typeof all)[number]) => round2((advances.byName.get(e.name.trim().toLowerCase()) ?? 0) - (advances.repaid.get(e.id) ?? 0));

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Staff"
        description="Everyone on the payroll, how often they are paid and their base salary. Staff don't need a login."
        action={<ButtonLink icon={Plus} href={`${base}?new=1`}>New employee</ButtonLink>}
      />
      {search.saved && (
        <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Employee saved.
        </p>
      )}
      <div className="mt-6">
        <MetricStrip
          metrics={[
            { label: "Active staff", value: String(active.length), hint: `${active.filter((e) => e.payFrequency === "MONTHLY").length} monthly · ${active.filter((e) => e.payFrequency === "WEEKLY").length} weekly` },
            { label: "Base salaries per month", value: formatMoney(monthly), hint: "weekly pay counted as 52 weeks ÷ 12" },
            { label: "Advances to pay back", value: formatMoney(round2(all.reduce((s, e) => s + Math.max(0, advanceOf(e)), 0))), hint: "staff advances less payroll repayments" },
          ]}
        />
      </div>

      <div className="mt-5">
        <IndexFrame
          views={
            <>
              <ViewTab href={withParams(base, { q: search.q, left: null })} active={!search.left} label="Active" count={active.length} />
              <ViewTab href={withParams(base, { q: search.q, left: "1" })} active={!!search.left} label="Left" count={all.length - active.length} />
            </>
          }
          toolbar={
            <div className="w-full sm:w-72">
              <SearchBar action={base} defaultValue={search.q} placeholder="Search by name or job title" keep={{ left: search.left }} />
            </div>
          }
        >
          <div className="overflow-x-auto">
            {shown.length === 0 ? (
              <EmptyState icon={IdCard} title={search.left ? "Nobody has left" : needle ? "No staff match this search" : "No staff yet"} description="Add employees, then start a payroll for the month or the week." />
            ) : (
              <table className={`${table.table} min-w-[52rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Name</th>
                    <th scope="col" className={table.th}>Job title</th>
                    <th scope="col" className={table.th}>Paid</th>
                    <th scope="col" className={table.thNum}>Base salary</th>
                    <th scope="col" className={table.thNum}>Advance owed</th>
                    <th scope="col" className={table.th}>Since</th>
                    <th scope="col" className={table.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e) => {
                    const owed = advanceOf(e);
                    return (
                      <OpenRow key={e.id} href={`${base}/${e.id}`} className={table.tr}>
                        <td className={table.td}>
                          <Link href={`${base}/${e.id}`} className="font-medium text-foreground hover:text-brand hover:underline">
                            {e.name}
                          </Link>
                          {e.phone && <span className="block text-xs text-muted">{e.phone}</span>}
                        </td>
                        <td className={`${table.td} text-muted`}>{e.position ?? "—"}</td>
                        <td className={table.td}>
                          <Badge tone={e.payFrequency === "MONTHLY" ? "blue" : "amber"}>{PAY_FREQUENCIES[e.payFrequency]}</Badge>
                        </td>
                        <td className={`${table.tdNum} font-semibold`}>
                          {formatMoney(e.baseSalary)}
                          <span className="block text-xs font-normal text-muted">per {e.payFrequency === "MONTHLY" ? "month" : "week"}</span>
                        </td>
                        <td className={`${table.tdNum} ${owed > 0 ? "font-medium text-amber-700" : "text-muted"}`}>{owed > 0 ? formatMoney(owed) : "—"}</td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>{e.startDate ? dayFormat.format(e.startDate) : "—"}</td>
                        <td className={`${table.td} text-right`}>
                          <ActiveToggle companySlug={slug} employeeId={e.id} name={e.name} active={e.active} />
                        </td>
                      </OpenRow>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </IndexFrame>
      </div>

      {(search.new || editing) && (
        <Modal title={editing ? `Edit ${editing.name}` : "New employee"} closeHref={base} size="md">
          <EmployeeForm key={crypto.randomUUID()} companySlug={slug} employee={editing} defaultExemption={rules.defaultExemption} />
        </Modal>
      )}
    </>
  );
}

export default function StaffPage({ params, searchParams }: PageProps<"/c/[company]/staff">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading staff…</p>}>
      <StaffContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
