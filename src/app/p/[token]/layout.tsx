import { Suspense } from "react";
import type { Metadata } from "next";
import { homeInterface } from "@/lib/app-interface";
import { customerKinds, lastInterface } from "@/lib/data/customer-interface";
import { portalCustomer } from "@/lib/data/portal";
import { prisma } from "@/lib/prisma";
import { Loading } from "../_app/motion";
import { AppShell } from "./portal-nav";
import { appMeta } from "../_app/meta";
import { RememberDevice } from "../_app/forms";

/** Installs as My boat unless the page says Boat rentals (D-098); opening a private link keeps this device signed in. */
export const metadata: Metadata = appMeta("boat");

async function Frame({ params, children }: { params: Promise<{ token: string }>; children: React.ReactNode }) {
  const { token } = await params;
  const customer = await portalCustomer(token);
  if (!customer) return <p className="mx-auto max-w-5xl px-4 py-10 text-muted">This link is no longer valid. Please contact us for a new one.</p>;
  const [unread, kinds, last] = await Promise.all([prisma.portalThread.count({ where: { customerId: customer.id, customerUnread: true } }), customerKinds(customer.id), lastInterface()]);
  const home = homeInterface(kinds, last);
  return (
    <AppShell token={token} name={customer.name} unread={unread} kinds={kinds} home={home} last={last ?? home}>
      <RememberDevice token={token} />
      {children}
    </AppShell>
  );
}

/** The customer's own app: menu + page. Every page checks the token again before reading anything. */
export default function PortalTokenLayout({ params, children }: LayoutProps<"/p/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Frame params={params}>{children}</Frame>
    </Suspense>
  );
}
