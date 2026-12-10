import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { LIST_PAGE_SIZE } from "@/lib/data/lists";
import { letterPage } from "@/lib/data/letters";
import { COMPANIES } from "@/lib/permissions";
import { ButtonLink, PageHeader, SearchBar } from "@/components/ui";
import { IndexFrame, PeekButton, table } from "@/components/kit";
import { OpenRow } from "@/components/open-row";
import { Pager, pageFrom } from "@/components/pager";
import { withParams } from "@/lib/url";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

type Search = { q?: string; page?: string };

async function LettersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, { q = "", page: pageParam }] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "offers");
  const page = pageFrom(pageParam);
  const list = await letterPage(slug, q, page);
  const base = `/c/${slug}/letters`;

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Letters"
        description="Official letters on the company letterhead, to customers or anyone else."
        action={<ButtonLink icon={Plus} href={`${base}/new`}>New letter</ButtonLink>}
      />

      <IndexFrame
        toolbar={<SearchBar action={base} defaultValue={q} placeholder="Number, addressee or subject" />}
        footer={list.total > LIST_PAGE_SIZE ? <Pager href={withParams(base, { q: q || null })} page={page} pageSize={LIST_PAGE_SIZE} total={list.total} /> : undefined}
      >
        {list.rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-[13px] text-muted">{q ? `No letters match "${q}".` : "No letters yet. Use New letter to write one."}</p>
        ) : (
          <>
            <table className={`${table.table} max-md:hidden`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th}>Letter</th>
                  <th scope="col" className={table.th}>To</th>
                  <th scope="col" className={table.th}>Subject</th>
                  <th scope="col" className={table.th}>Offer</th>
                  <th scope="col" className={`${table.th} w-12`}>
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((l) => (
                  <OpenRow key={l.id} href={`${base}/${l.id}`} className={table.tr}>
                    <td className={`${table.td} whitespace-nowrap`}>
                      <Link href={`${base}/${l.id}`} className="font-medium text-foreground hover:underline">
                        {l.number}
                      </Link>
                      <span className="block text-xs text-muted">{dateFormat.format(l.letterDate)}</span>
                    </td>
                    <td className={`${table.td} max-w-[260px]`}>
                      <span className="block truncate text-foreground">{l.customerName}</span>
                      <span className="block truncate text-xs text-muted">{l.title}</span>
                    </td>
                    <td className={`${table.td} max-w-[380px]`}>
                      <span className="block truncate text-muted">{l.subject ?? "—"}</span>
                    </td>
                    <td className={`${table.td} whitespace-nowrap`}>
                      {l.offer ? (
                        <Link href={`/c/${slug}/offers/${l.offer.id}`} className="text-brand hover:underline">
                          {l.offer.number}
                        </Link>
                      ) : (
                        <span className="text-subtle">—</span>
                      )}
                    </td>
                    <td className={`${table.td} text-right`}>
                      <PeekButton href={`${base}/${l.id}`} label={l.number} />
                    </td>
                  </OpenRow>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-border md:hidden">
              {list.rows.map((l) => (
                <li key={l.id}>
                  <Link href={`${base}/${l.id}`} data-nav-row className="block px-4 py-3 active:bg-surface-2">
                    <span className="block truncate text-[13px] font-medium text-foreground">{l.customerName}</span>
                    <span className="block truncate text-xs text-muted">
                      {l.number} · {dateFormat.format(l.letterDate)}
                      {l.subject ? ` · ${l.subject}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </IndexFrame>
    </>
  );
}

export default function LettersPage({ params, searchParams }: PageProps<"/c/[company]/letters">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading letters…</p>}>
      <LettersContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
