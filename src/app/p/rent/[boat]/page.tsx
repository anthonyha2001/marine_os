import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signedInToken } from "@/lib/customer-session";
import { AppBoat } from "../../_app/rent";
import { Door } from "../../_app/door";
import { APP_META } from "../../_app/meta";
import { Loading } from "../../_app/motion";

// D-103: a boat's page in the app, before signing in. Signed in, the same page opens on the account.

export const metadata: Metadata = { ...APP_META, title: "A boat to rent" };

type Props = { params: Promise<{ boat: string }>; searchParams: Promise<{ day?: string }> };

async function Boat({ params, searchParams }: Props) {
  const { boat } = await params;
  const { day } = await searchParams;
  const token = await signedInToken();
  if (token) redirect(`/p/${token}/rent/${boat}${day ? `?day=${day}` : ""}`);
  return (
    <Door which="rent">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <AppBoat base="/p/rent" boatId={boat} day={day} />
      </div>
    </Door>
  );
}

export default function BoatPage(props: Props) {
  return (
    <Suspense fallback={<Loading label="Getting the boat ready" />}>
      <Boat {...props} />
    </Suspense>
  );
}
