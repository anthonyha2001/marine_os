import { Suspense } from "react";
import type { Metadata } from "next";
import { portalCustomer } from "@/lib/data/portal";
import { AppRent } from "../../_app/rent";
import { Loading } from "../../_app/motion";
import { APP_META } from "../../_app/meta";
import { appBrand } from "@/lib/data/app-brand";
import { PageHead, Welcome } from "../_parts";

export const metadata: Metadata = { ...APP_META, title: "Rent a boat" };

type Props = PageProps<"/p/[token]/rent">;

async function Rent({ params, searchParams }: Props) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return (
    <>
      {sp.welcome && (
        <div className="mb-5">
          <Welcome />
        </div>
      )}
      <PageHead title="Rent a boat" sub="Pick a boat, a day or a few hours. It goes straight into your trips. Nothing is paid online." />
      <AppRent
        base={`/p/${token}/rent`}
        company={one(sp.company) ?? (await appBrand()) ?? undefined}
        boat={one(sp.boat)}
        me={{ token, name: customer.name, phone: customer.phone, email: customer.email }}
      />
    </>
  );
}

export default function PortalRent(props: Props) {
  return (
    <Suspense fallback={<Loading label="Finding free boats" />}>
      <Rent {...props} />
    </Suspense>
  );
}
