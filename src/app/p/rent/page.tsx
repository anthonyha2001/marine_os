import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signedInToken } from "@/lib/customer-session";
import { AppRent } from "../_app/rent";
import { Door } from "../_app/door";
import { APP_META } from "../_app/meta";
import { appBrand } from "@/lib/data/app-brand";
import { Loading } from "../_app/motion";

export const metadata: Metadata = { ...APP_META, title: "Rent a boat" };

type Props = { searchParams: Promise<{ company?: string; boat?: string }> };

async function Rent({ searchParams }: Props) {
  const sp = await searchParams;
  const token = await signedInToken();
  if (token) redirect(`/p/${token}/rent${sp.company ? `?company=${sp.company}` : ""}`);
  return (
    <Door which="rent">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-navy">Rent a boat</h1>
            <p className="mt-1 text-sm text-muted">Pick a boat, a day or a few hours. Nothing is paid online: you pay at pick-up.</p>
          </div>
          <Link href="/p/signin?for=rent" className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
            Sign in to see your trips
          </Link>
        </div>
        <AppRent base="/p/rent" company={sp.company ?? (await appBrand()) ?? undefined} boat={sp.boat} />
      </div>
    </Door>
  );
}

export default function RentPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading label="Finding free boats" />}>
      <Rent searchParams={searchParams} />
    </Suspense>
  );
}
