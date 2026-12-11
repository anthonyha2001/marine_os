import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Anchor, LogIn, UserPlus } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { signedInToken } from "@/lib/customer-session";
import { APP_META } from "../_app/meta";
import { Loading, Propeller } from "../_app/motion";

// Where the installed customer app opens (D-090): a signed-in customer goes straight to their account.

export const metadata: Metadata = { ...APP_META, title: "My boat · Eliche Radice & Xpert Marine" };

const DOORS = [
  { href: "/p/rent", icon: Anchor, title: "Rent a boat", text: "See the boats, the free days and hours, and book." },
  { href: "/p/signin", icon: LogIn, title: "Sign in", text: "Your trips, your boat's work, invoices, offers and messages." },
  { href: "/p/join", icon: UserPlus, title: "Create an account", text: "New to us? It takes a minute." },
] as const;

async function Start() {
  const token = await signedInToken();
  if (token) redirect(`/p/${token}`);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-16 pt-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Propeller size={56} />
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-navy">Your boat, and a boat for the day</h1>
        <p className="text-sm text-muted">Eliche Radice and Xpert Marine in one app.</p>
      </div>
      <nav className="flex flex-col gap-3" aria-label="Start">
        {DOORS.map((d) => (
          <Link key={d.href} href={d.href} className="mo-press flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-border-strong">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
              <d.icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold text-navy">{d.title}</span>
              <span className="text-sm text-muted">{d.text}</span>
            </span>
          </Link>
        ))}
      </nav>
      <InstallApp title="Install the app" dismissKey="customer-app:install-dismissed" />
    </div>
  );
}

export default function StartPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Start />
    </Suspense>
  );
}
