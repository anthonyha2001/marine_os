import { Suspense } from "react";
import type { Metadata } from "next";
import { portalCustomer } from "@/lib/data/portal";
import { cardClass } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { INTERFACE_NAME, interfaceHome } from "@/lib/app-interface";
import { currentInterface, customerKinds, lastInterface, rentingCompanies } from "@/lib/data/customer-interface";
import { appMeta } from "../../_app/meta";
import { PageHead } from "../_parts";
import { PasswordForm, SignOutButton } from "../../_app/forms";
import { NotificationsCard } from "../../_app/trip-forms";
import { pushPublicKey } from "@/lib/push";
import { ProfileForm } from "../portal-forms";

/** Both interfaces have this page (D-098): it installs the one the customer is in. */
export async function generateMetadata(): Promise<Metadata> {
  return appMeta((await lastInterface()) ?? "boat");
}

async function Profile({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const [which, kinds, renting] = await Promise.all([currentInterface(customer.id), customerKinds(customer.id), rentingCompanies()]);
  const other = which === "boat" ? "rent" : "boat";
  const both = kinds.boat && kinds.rent; // these have the switch at the top of every page
  const password = (await prisma.customer.findUnique({ where: { id: customer.id }, select: { passwordSetAt: true } }))?.passwordSetAt;
  return (
    <div className="max-w-xl">
      <PageHead title="My details" sub={`How we reach ${customer.name}. Keep them up to date so ${which === "rent" ? "we can reach you about your trips" : "invoices and reminders reach you"}.`} />
      <div className={`${cardClass} p-5`}>
        <ProfileForm token={token} customer={{ contactName: customer.contactName, phone: customer.phone, email: customer.email, address: customer.address }} />
      </div>
      <section className={`${cardClass} mt-6 p-5`} aria-labelledby="pw-title">
        <h2 id="pw-title" className="text-base font-semibold text-navy">
          Sign in on another phone or computer
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          {password ? "You sign in with your phone number or email and your password." : "Set a password, then sign in anywhere with your phone number or email."}
        </p>
        <PasswordForm token={token} hasPassword={!!password} />
      </section>
      <section className={`${cardClass} mt-6 p-5`} aria-labelledby="nt-title">
        <h2 id="nt-title" className="mb-3 text-base font-semibold text-navy">
          Notifications on this device
        </h2>
        <NotificationsCard token={token} publicKey={pushPublicKey()} which={both ? undefined : which} />
      </section>
      {!both && (other === "boat" || renting.length > 0) && (
        <p className="mt-6 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {other === "rent" ? "Want a boat for the day?" : "Do we look after your own boat?"}
          <Link href={interfaceHome(token, other, kinds.rent)} className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
            Open {INTERFACE_NAME[other]}
          </Link>
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">This account is private: don&apos;t share its link. Ask us for a new link if needed.</p>
        <SignOutButton />
      </div>
    </div>
  );
}

export default function PortalProfile({ params }: PageProps<"/p/[token]/profile">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Profile params={params} />
    </Suspense>
  );
}
