import { Suspense } from "react";
import { portalCustomer } from "@/lib/data/portal";
import { cardClass } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { PageHead } from "../_parts";
import { PasswordForm, SignOutButton } from "../../_app/forms";
import { NotificationsCard } from "../../_app/trip-forms";
import { pushPublicKey } from "@/lib/push";
import { ProfileForm } from "../portal-forms";

async function Profile({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return null;
  const password = (await prisma.customer.findUnique({ where: { id: customer.id }, select: { passwordSetAt: true } }))?.passwordSetAt;
  return (
    <div className="max-w-xl">
      <PageHead title="My details" sub={`How we reach ${customer.name}. Keep them up to date so invoices and reminders reach you.`} />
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
        <NotificationsCard token={token} publicKey={pushPublicKey()} />
      </section>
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
