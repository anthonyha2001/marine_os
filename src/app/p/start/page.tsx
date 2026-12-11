import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Anchor, Sailboat } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { primaryButton, secondaryButton } from "@/components/ui";
import { INTERFACE_NAME, asInterface } from "@/lib/app-interface";
import { customerHome, rentingCompanies } from "@/lib/data/customer-interface";
import { portalCustomer } from "@/lib/data/portal";
import { COMPANIES } from "@/lib/permissions";
import { signedInToken } from "@/lib/customer-session";
import { APP_META } from "../_app/meta";
import { appBrand } from "@/lib/data/app-brand";
import { Loading, Propeller } from "../_app/motion";

// Where the installed customer app opens (D-090). A signed-in customer goes straight to their interface; anyone else
// picks one of two doors (D-098): the boat they own, or a boat to rent.

type Props = { searchParams: Promise<{ for?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const which = asInterface((await searchParams).for) ?? "boat";
  const brand = await appBrand();
  return { ...APP_META, title: `${INTERFACE_NAME[which]} · ${brand ? COMPANIES[brand].name : "Eliche Radice & Xpert Marine"}` };
}

const wide = "mo-press h-12 flex-1 text-base";

async function Start({ searchParams }: Props) {
  const wanted = asInterface((await searchParams).for);
  const token = await signedInToken();
  const me = token ? await portalCustomer(token) : null;
  if (token && me) redirect(await customerHome(token, me.id, wanted));
  const [renting, brand] = await Promise.all([rentingCompanies().then((r) => r.length > 0), appBrand()]);
  if (wanted === "rent" && renting) redirect("/p/signin?for=rent"); // sign in or create an account first (D-101)
  if (wanted === "boat") redirect("/p/signin?for=boat");
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-10 md:max-w-3xl">
      <div className="flex flex-col items-center gap-3 text-center">
        <Propeller size={56} />
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-navy">{renting ? "Your boat, or one of ours?" : "Everything about your boat"}</h1>
        <p className="text-sm text-muted">{brand ? COMPANIES[brand].name : "Eliche Radice and Xpert Marine"}</p>
      </div>
      <div className={`grid gap-4 ${renting ? "md:grid-cols-2" : "mx-auto w-full max-w-md"}`}>
        <section data-app="boat" aria-labelledby="door-boat" className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          <div className="app-band flex items-center gap-3 p-5">
            <Sailboat className="size-7" aria-hidden />
            <h2 id="door-boat" className="text-xl font-semibold">
              I have a boat
            </h2>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-5 p-5">
            <p className="text-sm text-muted">Follow the work on your boat, answer offers, see your invoices and book a service.</p>
            <div className="flex gap-2">
              <Link href="/p/signin?for=boat" className={`${primaryButton} ${wide}`}>
                Sign in
              </Link>
              <Link href="/p/join?for=boat" className={`${secondaryButton} ${wide}`}>
                New account
              </Link>
            </div>
          </div>
        </section>
        {renting && (
          <section data-app="rent" aria-labelledby="door-rent" className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            <div className="app-band flex items-center gap-3 p-5">
              <Anchor className="size-7" aria-hidden />
              <h2 id="door-rent" className="text-xl font-semibold">
                I want to rent a boat
              </h2>
            </div>
            <div className="flex flex-1 flex-col justify-between gap-5 p-5">
              <p className="text-sm text-muted">See the boats with their free days and hours, book, and keep your trips.</p>
              <div className="flex gap-2">
                <Link href="/p/rent" className={`${primaryButton} ${wide}`}>
                  See the boats
                </Link>
                <Link href="/p/signin?for=rent" className={`${secondaryButton} ${wide}`}>
                  My trips
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>
      <InstallApp title="Install the app" dismissKey="customer-app:install-dismissed" />
    </div>
  );
}

export default function StartPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Start searchParams={searchParams} />
    </Suspense>
  );
}
