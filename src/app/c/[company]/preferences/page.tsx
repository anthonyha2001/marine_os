import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireCompany } from "@/lib/auth";
import { START_COOKIE, navFor, startPages } from "@/lib/navigation";
import { COMPANIES } from "@/lib/permissions";
import { PageHeader } from "@/components/ui";
import { PreferencesForm } from "./preferences-form";

// My preferences (D-072), after Odoo's user Preferences (Home Action): appearance, row density and the
// page to open after signing in. Kept on this device; syncing across devices needs a new table.

async function Preferences({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { user, slug } = await requireCompany(company);
  const pages = startPages(navFor(user, slug));
  const saved = (await cookies()).get(START_COOKIE)?.value ?? "";
  return (
    <>
      <PageHeader eyebrow={COMPANIES[slug].name} title="My preferences" description="How Marine OS looks and where it opens for you. Saved on this computer or phone." />
      <div className="mt-6 max-w-2xl">
        <PreferencesForm pages={pages} start={pages.some((p) => p.path === saved) ? saved : ""} admin={user.role === "ADMIN"} />
      </div>
    </>
  );
}

export default function PreferencesPage({ params }: PageProps<"/c/[company]/preferences">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Preferences params={params} />
    </Suspense>
  );
}
