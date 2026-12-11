import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cardClass } from "@/components/ui";
import { signedInToken } from "@/lib/customer-session";
import { INTERFACE_NAME, asInterface } from "@/lib/app-interface";
import { rentingCompanies } from "@/lib/data/customer-interface";
import { appMeta } from "../_app/meta";
import { Door } from "../_app/door";
import { JoinForm } from "../_app/forms";
import { Loading } from "../_app/motion";

type Props = { searchParams: Promise<{ for?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const which = asInterface((await searchParams).for) ?? "boat";
  return { ...appMeta(which), title: `Create an account · ${INTERFACE_NAME[which]}` };
}

async function Join({ searchParams }: Props) {
  const which = asInterface((await searchParams).for);
  const rent = which === "rent";
  const q = which ? `?for=${which}` : "";
  if (await signedInToken()) redirect(`/p/start${q}`);
  const desk = rent ? (await rentingCompanies())[0] : undefined;
  return (
    <Door which={which}>
      <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy">Create an account</h1>
          <p className="mt-1 text-sm text-muted">
            Already have one?{" "}
            <Link href={`/p/signin${q}`} className="font-medium text-brand underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
        <div className={`${cardClass} p-5`}>
          <JoinForm which={which} company={desk} />
        </div>
      </div>
    </Door>
  );
}

export default function JoinPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Join searchParams={searchParams} />
    </Suspense>
  );
}
