import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cardClass } from "@/components/ui";
import { signedInToken } from "@/lib/customer-session";
import { APP_META } from "../_app/meta";
import { AskLinkForm, SignInForm } from "../_app/forms";
import { Loading } from "../_app/motion";

export const metadata: Metadata = { ...APP_META, title: "Sign in · My boat" };

async function SignIn() {
  if (await signedInToken()) redirect("/p/start");
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy">Sign in</h1>
        <p className="mt-1 text-sm text-muted">
          New here?{" "}
          <Link href="/p/join" className="font-medium text-brand underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
      <div className={`${cardClass} p-5`}>
        <SignInForm />
      </div>
      <details className={`${cardClass} p-5`}>
        <summary className="cursor-pointer text-sm font-semibold text-navy">Already a customer, but no password yet?</summary>
        <p className="mb-4 mt-2 text-sm text-muted">We send you your private link on WhatsApp. Open it once on this phone, then set a password under My details.</p>
        <AskLinkForm />
      </details>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SignIn />
    </Suspense>
  );
}
