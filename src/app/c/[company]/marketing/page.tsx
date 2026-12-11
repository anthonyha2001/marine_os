import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Globe, Inbox } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { getSite, websiteMessages } from "@/lib/data/website";
import { addDays } from "@/lib/dashboard/compute";
import { businessToday } from "@/lib/dates";
import { COMPANIES } from "@/lib/permissions";
import { Badge, PageHeader, secondaryButton } from "@/components/ui";
import { Card, CardLink, Facts, MetricStrip } from "@/components/kit";

// Marketing overview (D-067): what the website brings in, and the messages still to answer.
// Only tools that exist are shown; the ones not built yet are in the roadmap, not here.

const KIND: Record<string, string> = { CONTACT: "Message", QUOTE: "Quote request", BOOKING: "Booking request", RENTAL: "Rental request" };
const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });

async function Hub({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { slug } = await requireModule(company, "marketing");
  const [site, messages] = await Promise.all([getSite(slug), websiteMessages(slug)]);
  const base = `/c/${slug}/marketing`;
  const inbox = `${base}/website?tab=messages`;
  const since = new Date(`${addDays(businessToday(), -30)}T00:00:00Z`);
  const recent = messages.filter((m) => m.createdAt >= since);
  const unread = messages.filter((m) => m.status === "NEW");
  const count = (kind: string) => recent.filter((m) => m.kind === kind).length;
  const pages = site.pages.filter((p) => p.published).length;

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Marketing"
        description="What your website brings in, and the messages still to answer."
        action={
          <Link href={`${base}/website`} className={secondaryButton}>
            <Globe className="size-4" aria-hidden /> Website editor
          </Link>
        }
      />

      <div className="mt-6">
        <MetricStrip
          metrics={[
            { label: "To answer", value: String(unread.length), hint: "new website messages", tone: unread.length ? "danger" : undefined, href: inbox },
            { label: "Quote requests", value: String(count("QUOTE")), hint: "last 30 days" },
            { label: "Booking requests", value: String(count("BOOKING")), hint: "last 30 days" },
            { label: "Messages", value: String(count("CONTACT")), hint: "last 30 days" },
          ]}
        />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="To answer" icon={Inbox} count={unread.length} action={<CardLink href={inbox}>All messages</CardLink>} flush>
          {unread.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">Nothing waiting. Messages, quote requests and booking requests from the website arrive here.</p>
          ) : (
            <ul className="divide-y divide-border">
              {unread.slice(0, 8).map((m) => (
                <li key={m.id}>
                  <Link href={inbox} className="block px-4 py-3 hover:bg-surface-2">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium text-foreground">{m.name}</span>
                      <Badge tone={m.kind === "QUOTE" ? "blue" : m.kind === "BOOKING" ? "amber" : "gray"}>{KIND[m.kind] ?? m.kind}</Badge>
                      <span className="text-xs text-subtle">{stamp.format(m.createdAt)}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">
                      {m.productName ? `${m.productName}: ` : ""}
                      {m.message}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Website" icon={Globe} action={<CardLink href={`${base}/website`}>Edit</CardLink>}>
          <Facts
            items={[
              { label: "Status", value: <Badge tone={site.published ? "green" : "amber"}>{site.published ? "Published" : "Not published"}</Badge> },
              { label: "Pages", value: String(pages) },
              { label: "Products shown", value: String(site.listings.length) },
              { label: "Gallery photos", value: String(site.gallery.length) },
            ]}
          />
          {site.published && (
            <a href={`/site/${slug}`} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
              Open the website <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </Card>
      </div>
    </>
  );
}

export default function MarketingPage({ params }: PageProps<"/c/[company]/marketing">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Hub params={params} />
    </Suspense>
  );
}
