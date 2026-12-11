import { Suspense } from "react";
import type { Metadata } from "next";
import { portalCustomer } from "@/lib/data/portal";
import { AppBoat } from "../../../_app/rent";
import { Loading } from "../../../_app/motion";
import { APP_META } from "../../../_app/meta";

// D-103: a boat's page in the customer app, signed in: the booking goes on the account.

export const metadata: Metadata = { ...APP_META, title: "A boat to rent" };

type Props = PageProps<"/p/[token]/rent/[boat]">;

async function Boat({ params, searchParams }: Props) {
  const { token, boat } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const sp = await searchParams;
  return (
    <AppBoat
      base={`/p/${token}/rent`}
      boatId={boat}
      day={typeof sp.day === "string" ? sp.day : undefined}
      me={{ token, name: customer.name, phone: customer.phone, email: customer.email }}
    />
  );
}

export default function PortalBoat(props: Props) {
  return (
    <Suspense fallback={<Loading label="Getting the boat ready" />}>
      <Boat {...props} />
    </Suspense>
  );
}
