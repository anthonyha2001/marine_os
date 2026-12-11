import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cardClass } from "@/components/ui";
import { signedInToken } from "@/lib/customer-session";
import { APP_META } from "../_app/meta";
import { JoinForm } from "../_app/forms";
import { Loading } from "../_app/motion";

export const metadata: Metadata = { ...APP_META, title: "Create an account · My boat" };

async function Join() {
  if (await signedInToken()) redirect("/p/start");
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy">Create an account</h1>
        <p className="mt-1 text-sm text-muted">
          Already have one?{" "}
          <Link href="/p/signin" className="font-medium text-brand underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
      <div className={`${cardClass} p-5`}>
        <JoinForm />
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Join />
    </Suspense>
  );
}
