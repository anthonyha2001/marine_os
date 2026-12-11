import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireCompany } from "@/lib/auth";
import { noticesFor } from "@/lib/data/notices";
import { rentalsEnabled } from "@/lib/data/rentals";
import { threadCounts } from "@/lib/data/portal-inbox";
import { navFor, visibleNav } from "@/lib/navigation";
import { COMPANIES, ROLE_LABELS, allowedCompanies, canAccessModule } from "@/lib/permissions";
import { AppShell } from "./shell/app-shell";

async function Shell({ params, children }: { params: Promise<{ company: string }>; children: React.ReactNode }) {
  const { company } = await params;
  const { user, slug } = await requireCompany(company);
  const groups = navFor(user, slug, { rentals: await rentalsEnabled(slug) });
  const [notices, jar, threads] = await Promise.all([
    noticesFor(user, slug),
    cookies(),
    canAccessModule(user, slug, "customers") ? threadCounts(slug) : { unread: 0 },
  ]);
  const option = (s: keyof typeof COMPANIES) => ({ slug: s, name: COMPANIES[s].name, logo: COMPANIES[s].mark });

  return (
    <AppShell
      base={`/c/${slug}`}
      allGroups={groups}
      sidebarGroups={visibleNav(groups)}
      company={option(slug)}
      companies={allowedCompanies(user).map(option)}
      user={{ name: user.name, email: user.email, roleLabel: ROLE_LABELS[user.role] }}
      notices={notices}
      tabCounts={{ "customers/messages": threads.unread }}
      canPay={canAccessModule(user, slug, "accounting")}
      initialCollapsed={jar.get("sidebar")?.value === "collapsed"}
    >
      {children}
    </AppShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-background lg:pl-[244px]">
      <div className="fixed inset-y-0 left-0 hidden w-[244px] border-r border-border bg-sidebar lg:block" />
      <div className="h-12 border-b border-border" />
      <div className="mx-auto max-w-[1440px] space-y-4 px-8 py-6">
        <div className="h-7 w-56 animate-pulse rounded-md bg-surface-3" />
        <div className="h-40 animate-pulse rounded-lg bg-surface-3/70" />
      </div>
    </div>
  );
}

export default function CompanyLayout({ params, children }: LayoutProps<"/c/[company]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}
