import { Suspense } from "react";
import Link from "next/link";
import { requireCompany } from "@/lib/auth";
import { navFor } from "@/lib/navigation";
import { COMPANIES, canAccessModule } from "@/lib/permissions";
import { PageHeader } from "@/components/ui";
import { Card } from "@/components/kit/record";

// What's new (phase 13): a short list of what changed in the new version, by area. Each line links to
// the page only when this person's role can open it, so nobody is sent to a refused page.

type Item = { text: string; path?: string };
const AREAS: { title: string; items: Item[] }[] = [
  {
    title: "Finding your way",
    items: [
      {
        text: "The menu is grouped by job: Sales, Customers, Workshop, Purchasing, Stock, Money, Accounting, People.",
      },
      {
        text: "Search everything and run actions from the search box (Ctrl K). Press ? for all keyboard shortcuts.",
      },
      {
        text: "My preferences: light or dark, compact rows, and the page that opens after you sign in.",
        path: "preferences",
      },
    ],
  },
  {
    title: "Every list and record",
    items: [
      {
        text: "Lists open on tabs (for example Unpaid, Overdue) with totals on top, and you can sort by any column.",
      },
      {
        text: "Records show their details, related documents and a History of who changed what.",
      },
      {
        text: "The Audit log is now a timeline by day with filters for person, record and dates.",
        path: "audit",
      },
    ],
  },
  {
    title: "Sales and customers",
    items: [
      {
        text: "Offers can be marked lost with a reason; invoices show what is paid and what is still owed.",
        path: "offers",
      },
      {
        text: "Customer pages bring together vessels, invoices, payments and the statement.",
        path: "customers",
      },
    ],
  },
  {
    title: "Workshop",
    items: [
      {
        text: "Job cards show the boat, the work, parts used and the invoice in one place.",
        path: "workshop",
      },
    ],
  },
  {
    title: "Point of sale",
    items: [
      {
        text: "The till keeps working when the internet drops: sales are kept on the device, printed with an OFF- number and sent when the line is back.",
        path: "pos",
      },
      {
        text: "Counter sales has a To check tab for offline sales whose price or stock needs a look.",
        path: "pos/sales",
      },
    ],
  },
  {
    title: "Purchasing and stock",
    items: [
      {
        text: "Reorder suggestions list what is below its minimum and who you usually buy it from.",
        path: "purchase-orders/reorder",
      },
      {
        text: "Stock counts, transfers and serial numbers each have their own page.",
        path: "inventory",
      },
    ],
  },
  {
    title: "Money and accounting",
    items: [
      {
        text: "Ageing shows who owes what by 30, 60 and 90 days.",
        path: "finance/ageing",
      },
      {
        text: "Cash forecast and bank reconciliation are new.",
        path: "finance/forecast",
      },
    ],
  },
  {
    title: "People and marketing",
    items: [
      {
        text: "Payroll summary by month: gross, NSSF, income tax, net and staff cost.",
        path: "payroll/summary",
      },
      {
        text: "Each employee has a page with salary, this year's pay and length of service.",
        path: "staff",
      },
      {
        text: "Website messages can be turned into a customer or an offer in one click.",
        path: "marketing/website",
      },
    ],
  },
];

async function WhatsNew({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { user, slug } = await requireCompany(company);
  const base = `/c/${slug}`;
  const allowed = new Set(
    navFor(user, slug).flatMap((g) => g.items.map((i) => i.path)),
  );
  allowed.add("preferences");
  if (canAccessModule(user, slug, "audit")) allowed.add("audit");
  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="What's new"
        description="The main changes in this version of Marine OS. Your data, numbers and documents are the same."
      />
      <div className="mt-6 grid max-w-4xl gap-4 md:grid-cols-2">
        {AREAS.map((area) => (
          <Card key={area.title} title={area.title}>
            <ul className="space-y-2.5 text-[13px] text-foreground">
              {area.items.map((item) => (
                <li key={item.text} className="leading-relaxed">
                  {item.text}{" "}
                  {item.path && allowed.has(item.path) && (
                    <Link
                      href={`${base}/${item.path}`}
                      className="font-medium text-brand underline underline-offset-2"
                    >
                      Open
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function WhatsNewPage({
  params,
}: PageProps<"/c/[company]/whats-new">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <WhatsNew params={params} />
    </Suspense>
  );
}
