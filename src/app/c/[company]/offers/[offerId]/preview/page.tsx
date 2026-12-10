import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { getOffer } from "@/lib/data/sales";
import { OfferView } from "@/app/p/offer-view";

/**
 * The offer exactly as the customer sees it on their private link (Odoo's "Preview"), read-only:
 * the answer buttons are disabled so staff can't accept or decline by mistake.
 */
async function Preview({ params }: { params: Promise<{ company: string; offerId: string }> }) {
  const { company, offerId } = await params;
  const { slug } = await requireModule(company, "offers");
  const offer = await getOffer(slug, offerId);
  if (!offer) notFound();
  const back = `/c/${slug}/offers/${offer.id}`;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-800">
        <span className="flex items-center gap-2">
          <Eye className="size-4 shrink-0" aria-hidden />
          This is what the customer sees on the private link (Share for approval). Nothing here can be answered.
        </span>
        <Link href={back} className="inline-flex items-center gap-1 font-medium hover:underline">
          <ChevronLeft className="size-4" aria-hidden /> Back to {offer.number}
        </Link>
      </div>
      <div className="mx-auto max-w-4xl">
        <OfferView
          slug={slug}
          offerId={offer.id}
          pdfHref={`/c/${slug}/offers/${offer.id}/pdf`}
          where={{ shareToken: "" }} // not used: the answer form is not shown in a preview
          responded={{ at: offer.respondedAt, name: offer.respondedName }}
          preview
        />
      </div>
    </>
  );
}

export default function OfferPreviewPage({ params }: PageProps<"/c/[company]/offers/[offerId]/preview">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Preview params={params} />
    </Suspense>
  );
}
