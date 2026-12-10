import { Suspense } from "react";
import Link from "next/link";
import { Plus, Wrench } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { SERVICE_UNITS } from "@/lib/catalogue";
import { listServices } from "@/lib/data/inventory";
import { itemSales } from "@/lib/data/stock";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2, withVat } from "@/lib/money";
import { withParams } from "@/lib/url";
import { Modal } from "@/components/modal";
import { OpenRow } from "@/components/open-row";
import { ButtonLink, EmptyState, PageHeader, SavedNotice } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, ViewTab, table } from "@/components/kit";
import { ServiceForm } from "./service-form";

// Services price list with what each one earned this year (Odoo sales analysis by product): what sells,
// and what has not been billed in 12 months.

const VIEWS = { all: "All", billed: "Billed this year", idle: "Not billed in 12 months" } as const;
type View = keyof typeof VIEWS;
type Search = { q?: string; v?: string; saved?: string; new?: string };

async function ServicesContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "services");
  const q = search.q ?? "";
  const [services, sales] = await Promise.all([listServices(q), itemSales(slug, addDays(businessToday(), -365))]);
  const base = `/c/${slug}/services`;
  const rows = services.map((s) => ({ ...s, sold: sales[s.id] ?? null }));
  type Row = (typeof rows)[number];
  const test: Record<View, (r: Row) => boolean> = { all: () => true, billed: (r) => !!r.sold, idle: (r) => !r.sold };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const shown = rows.filter(test[view]);
  if (view === "billed") shown.sort((a, b) => (b.sold?.revenue ?? 0) - (a.sold?.revenue ?? 0));
  const revenue = round2(rows.reduce((s, r) => s + (r.sold?.revenue ?? 0), 0));
  const top = [...rows].sort((a, b) => (b.sold?.revenue ?? 0) - (a.sold?.revenue ?? 0))[0];

  return (
    <>
      <PageHeader
        title="Services"
        description="Labour, repairs and other services. Shared by both companies; no stock is tracked. Figures are this company's invoices."
        action={<ButtonLink icon={Plus} href={withParams(base, { new: "1" })}>New service</ButtonLink>}
      />
      {search.saved && !search.new && <SavedNotice code={search.saved} label="Service" />}
      {search.new && (
        <Modal title="New service" closeHref={base} size="lg">
          {search.saved && <SavedNotice code={search.saved} label="Service" />}
          {/* New key per open: an empty form every time, including after "save & add another". */}
          <ServiceForm key={crypto.randomUUID()} companySlug={slug} />
        </Modal>
      )}
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Services", value: String(rows.length), hint: `${rows.filter(test.billed).length} billed in 12 months` },
            { label: "Billed, 12 months", value: formatMoney(revenue), hint: "excl. VAT, on invoices" },
            { label: "Earns the most", value: top?.sold ? top.name : "—", hint: top?.sold ? `${formatMoney(top.sold.revenue)} excl. VAT` : "nothing billed yet" },
            { label: "Not billed in 12 months", value: String(rows.filter(test.idle).length), hint: "check the price or retire", href: withParams(base, { v: "idle" }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k, q: q || null })} active={view === k} label={VIEWS[k]} count={rows.filter(test[k]).length} />
          ))}
          toolbar={
            <form action={base} className="flex items-center gap-2">
              {view !== "all" && <input type="hidden" name="v" value={view} />}
              <input name="q" defaultValue={q} placeholder="Name or 4-digit code" aria-label="Search services" className="h-8 w-64 max-w-full rounded-md border border-border bg-surface px-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            </form>
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={Wrench} title={rows.length === 0 && !q ? "No services yet" : "No service here"} description="Use New service to add labour rates and fixed-price jobs." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[52rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Service</th>
                    <th scope="col" className={table.th}>Charged</th>
                    <th scope="col" className={table.thNum}>Price excl. VAT</th>
                    <th scope="col" className={table.thNum}>Price incl. VAT</th>
                    <th scope="col" className={table.thNum}>Billed, 12 months</th>
                    <th scope="col" className={`${table.th} w-10`}><span className="sr-only">Preview</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <OpenRow key={r.id} href={`${base}/${r.id}`} className={`${table.tr} group/row`}>
                      <td className={table.td}>
                        <Link href={`${base}/${r.id}`} className="font-medium text-foreground hover:text-brand hover:underline">{r.name}</Link>
                        <span className="ml-2 font-mono text-xs text-muted">{r.code}</span>
                        {r.description && <span className="block max-w-md truncate text-xs text-muted">{r.description}</span>}
                      </td>
                      <td className={`${table.td} text-muted`}>{r.unit ? SERVICE_UNITS[r.unit] : "—"}</td>
                      <td className={table.tdNum}>{formatMoney(r.priceHT)}</td>
                      <td className={`${table.tdNum} font-medium`}>{formatMoney(withVat(r.priceHT))}</td>
                      <td className={table.tdNum}>
                        {r.sold ? formatMoney(r.sold.revenue) : <span className="text-muted">—</span>}
                        {r.sold && <span className="block text-xs text-muted">{r.sold.times} line{r.sold.times === 1 ? "" : "s"}</span>}
                      </td>
                      <td className={table.td}>
                        <PeekButton href={`${base}/${r.id}`} label={r.name} />
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function ServicesPage({ params, searchParams }: PageProps<"/c/[company]/services">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading services…</p>}>
      <ServicesContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
