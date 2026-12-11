import { Suspense } from "react";
import { portalCustomer } from "@/lib/data/portal";
import { AppRent } from "../../_app/rent";
import { Loading } from "../../_app/motion";
import { PageHead } from "../_parts";

type Props = PageProps<"/p/[token]/rent">;

async function Rent({ params, searchParams }: Props) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return (
    <>
      <PageHead title="Rent a boat" sub="Pick a boat, a day or a few hours. It goes straight into your trips. Nothing is paid online." />
      <AppRent
        base={`/p/${token}/rent`}
        company={one(sp.company)}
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
