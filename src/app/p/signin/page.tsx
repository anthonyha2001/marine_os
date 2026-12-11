import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cardClass } from "@/components/ui";
import { signedInToken } from "@/lib/customer-session";
import { INTERFACE_NAME, asInterface } from "@/lib/app-interface";
import { rentingCompanies } from "@/lib/data/customer-interface";
import { APP_META } from "../_app/meta";
import { appBrand } from "@/lib/data/app-brand";
import { Door } from "../_app/door";
import { AskLinkForm, SignInForm } from "../_app/forms";
import { Loading } from "../_app/motion";

type Props = { searchParams: Promise<{ for?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const which = asInterface((await searchParams).for) ?? "boat";
  return { ...APP_META, title: `Sign in · ${INTERFACE_NAME[which]}` };
}

async function SignIn({ searchParams }: Props) {
  const which = asInterface((await searchParams).for);
  const rent = which === "rent";
  const q = which ? `?for=${which}` : "";
  if (await signedInToken()) redirect(`/p/start${q}`);
  // The company they came from (D-100); renters otherwise go to the first rentals desk
  const brand = await appBrand();
  const desk = brand ?? (rent ? (await rentingCompanies())[0] : undefined);
  return (
    <Door which={which}>
      <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy">Sign in</h1>
          <p className="mt-1 text-sm text-muted">
            New here?{" "}
            <Link href={`/p/join${q}`} className="font-medium text-brand underline-offset-4 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
        <div className={`${cardClass} p-5`}>
          <SignInForm which={which} />
        </div>
        <details className={`${cardClass} p-5`}>
          <summary className="cursor-pointer text-sm font-semibold text-navy">Already a customer, but no password yet?</summary>
          <p className="mb-4 mt-2 text-sm text-muted">We send you your private link on WhatsApp. Open it once on this phone, then set a password under My details.</p>
          <AskLinkForm company={desk} />
        </details>
      </div>
    </Door>
  );
}

export default function SignInPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}
