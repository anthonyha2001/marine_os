import { Suspense } from "react";
import { Plus, Sailboat, Users } from "lucide-react";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { LIST_PAGE_SIZE, customerPage, type CustomerView } from "@/lib/data/lists";
import { businessToday } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { withParams } from "@/lib/url";
import { Pager, pageFrom } from "@/components/pager";
import { COMPANIES, canAccessModule } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { ButtonLink, EmptyState, PageHeader, SearchBar, cardClass } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, SortHeader, ViewTab, table } from "@/components/kit";
import { CustomerForm } from "./customer-form";

type Search = { new?: string; added?: string; sort?: string; q?: string; page?: string; view?: string };

const money = (n: number) => formatMoney(n);

async function CustomersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, { new: creating, added, sort, q = "", page: pageParam, view: viewParam }] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "customers");
  // Amounts due come from invoices, so only people who may see invoices see them (and the views built on them).
  const showDue = canAccessModule(user, slug, "invoices");
  const page = pageFrom(pageParam);
  const byDue = showDue && sort === "due";
  const view: CustomerView = showDue && (viewParam === "owing" || viewParam === "overdue") ? viewParam : "all";
  const list = await customerPage(slug, businessToday(), q, byDue ? "due" : "name", page, view);
  const customers = list.rows;
  const base = `/c/${slug}/customers`;
  const here = withParams(base, { q: q || null, sort: byDue ? "due" : null, view: view === "all" ? null : view });
  const viewHref = (v: CustomerView) => withParams(base, { q: q || null, sort: byDue ? "due" : null, view: v === "all" ? null : v });

  const empty =
    customers.length === 0 ? (
      q ? (
        <EmptyState icon={Users} title={`No customers match “${q}”`} description="Search looks at the name, contact person, phone and email." action={<Link href={withParams(base, { sort: byDue ? "due" : null, view: view === "all" ? null : view })} className="text-[13px] font-medium text-brand hover:underline">Clear the search</Link>} />
      ) : view !== "all" ? (
        <EmptyState icon={Users} title={view === "overdue" ? "Nobody is overdue" : "Nobody owes anything"} description={`Every invoice of ${COMPANIES[slug].name} is paid${view === "overdue" ? " or not yet due" : ""}.`} />
      ) : (
        <EmptyState icon={Users} title="No customers yet" description="Customers are shared by both companies. Add the first one to start offers, job cards and invoices." action={<ButtonLink icon={Plus} href={`${base}?new=1`}>New customer</ButtonLink>} />
      )
    ) : null;

  return (
    <>
      <PageHeader
        title="Customers"
        description={`${list.total} ${list.total === 1 ? "customer" : "customers"}, shared by both companies.`}
        action={<ButtonLink icon={Plus} href={`${base}?new=1`}>New customer</ButtonLink>}
      />

      {added && (
        <p role="status" className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-[13px] text-success">
          {added} was added.
        </p>
      )}

      {showDue && (
        <div className="mb-4">
          <MetricStrip
            metrics={[
              { label: "Owed to us", value: money(list.totalDue), hint: `by ${list.owing} of ${list.total} customers`, href: viewHref("owing") },
              { label: "Overdue", value: money(list.totalOverdue), hint: list.late ? `${list.late} ${list.late === 1 ? "customer" : "customers"} past the due date` : "Nothing past due", tone: list.totalOverdue > 0 ? "danger" : "default", href: viewHref("overdue") },
              { label: "Paid up", value: String(list.total - list.owing), hint: "customers with nothing due" },
            ]}
          />
        </div>
      )}

      {creating && (
        <Modal title="New customer" closeHref={base} size="md">
          <div className={`${cardClass} p-5`}>
            <CustomerForm key={crypto.randomUUID()} companySlug={slug} />
          </div>
        </Modal>
      )}

      <IndexFrame
        views={
          showDue ? (
            <>
              <ViewTab href={viewHref("all")} active={view === "all"} label="All" count={list.total} />
              <ViewTab href={viewHref("owing")} active={view === "owing"} label="Owing" count={list.owing} tone="amber" />
              <ViewTab href={viewHref("overdue")} active={view === "overdue"} label="Overdue" count={list.late} tone="red" />
            </>
          ) : undefined
        }
        toolbar={
          <div className="w-full sm:w-72">
            <SearchBar action={base} defaultValue={q} placeholder="Name, contact, phone or email" keep={{ sort: byDue ? "due" : undefined, view: view === "all" ? undefined : view }} />
          </div>
        }
      >
        {empty ?? (
          <>
            {/* Wide screens: a table */}
            <table className={`${table.table} max-md:hidden`}>
              <thead>
                <tr>
                  <SortHeader label="Customer" href={withParams(here, { sort: null, page: null })} active={!byDue} />
                  <th scope="col" className={table.th}>Phone</th>
                  <th scope="col" className={`${table.th} max-lg:hidden`}>Email</th>
                  <th scope="col" className={table.thNum}>Boats</th>
                  {showDue && <SortHeader label="Due" href={withParams(here, { sort: "due", page: null })} active={byDue} dir="desc" numeric />}
                  {showDue && <th scope="col" className={table.thNum}>Overdue</th>}
                  <th scope="col" className={`${table.th} w-10`}>
                    <span className="sr-only">Preview</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const href = `${base}/${c.id}`;
                  return (
                    <tr key={c.id} className={`${table.tr} relative`}>
                      <td className={table.td}>
                        <Link href={href} className="font-medium text-foreground before:absolute before:inset-0 before:content-['']">
                          {c.name}
                        </Link>
                        {c.contactName && <span className="block text-xs text-muted">{c.contactName}</span>}
                      </td>
                      <td className={`${table.td} sounding text-[12.5px] text-muted`}>{c.phone ?? "—"}</td>
                      <td className={`${table.td} max-w-[240px] truncate text-muted max-lg:hidden`}>{c.email ?? "—"}</td>
                      <td className={`${table.tdNum} text-muted`}>
                        {c.vessels > 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <Sailboat className="size-3.5 text-subtle" aria-hidden />
                            {c.vessels}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      {showDue && <td className={`${table.tdNum} ${c.balance.due > 0 ? "font-medium text-foreground" : "text-subtle"}`}>{c.balance.due > 0 ? money(c.balance.due) : "—"}</td>}
                      {showDue && <td className={`${table.tdNum} ${c.balance.overdue > 0 ? "font-medium text-danger" : "text-subtle"}`}>{c.balance.overdue > 0 ? money(c.balance.overdue) : "—"}</td>}
                      <td className={`${table.td} relative z-10 w-10`}>
                        <PeekButton href={href} label={c.name} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Phones: one line per customer, what they owe on the right */}
            <ul className="divide-y divide-border md:hidden">
              {customers.map((c) => (
                <li key={c.id}>
                  <Link href={`${base}/${c.id}`} data-nav-row className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-foreground">{c.name}</span>
                      <span className="block truncate text-xs text-muted">{[c.contactName, c.phone].filter(Boolean).join(" · ") || "No details"}</span>
                    </span>
                    {showDue && c.balance.due > 0 && (
                      <span className="shrink-0 text-right">
                        <span className="sounding block text-[13px] font-medium text-foreground">{money(c.balance.due)}</span>
                        {c.balance.overdue > 0 && <span className="block text-[11px] font-medium text-danger">overdue</span>}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </IndexFrame>
      <Pager href={here} page={page} pageSize={LIST_PAGE_SIZE} total={list.shown} />
    </>
  );
}

export default function CustomersPage({ params, searchParams }: PageProps<"/c/[company]/customers">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <CustomersContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}

function ListSkeleton() {
  return (
    <div aria-label="Loading customers" className="space-y-4">
      <div className="h-7 w-40 animate-pulse rounded-md bg-surface-3" />
      <div className="h-[76px] animate-pulse rounded-lg bg-surface-3/70" />
      <div className="h-80 animate-pulse rounded-lg bg-surface-3/50" />
    </div>
  );
}
