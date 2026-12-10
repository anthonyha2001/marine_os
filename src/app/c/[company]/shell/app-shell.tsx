"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { activePage, type NavGroup } from "@/lib/navigation";
import { applyTheme, prefs, usePrefs } from "@/lib/shell/prefs";
import { OBJECT_LABEL, objectFromPath } from "@/lib/shell/registry";
import { FeedbackProvider } from "@/components/feedback";
import { InstallApp } from "@/components/install-app";
import { OfflineStatus } from "@/components/offline";
import { KeyboardShortcuts } from "../keyboard-shortcuts";
import { CommandPalette } from "./command-palette";
import { Flash } from "./flash";
import { PayDialog } from "./pay-dialog";
import { PeekPanel } from "./peek-panel";
import { RowKeys } from "./row-keys";
import { SectionTabs } from "./section-tabs";
import { Sidebar, type Attention } from "./sidebar";
import { Topbar, type Notice } from "./topbar";

type CompanyOption = { slug: string; name: string; logo: string };

/** Workspace frame: sidebar (drawer on phones), slim top bar, the page, and the overlays (command bar, peek, pay). */
export function AppShell({
  base,
  allGroups,
  sidebarGroups,
  company,
  companies,
  user,
  notices,
  initialCollapsed,
  canPay,
  tabCounts,
  children,
}: {
  base: string;
  allGroups: NavGroup[];
  sidebarGroups: NavGroup[];
  company: CompanyOption;
  companies: CompanyOption[];
  user: { name: string; email: string; roleLabel: string };
  notices: Notice[];
  initialCollapsed: boolean;
  canPay: boolean; // accounting: payment pop-ups (?pay=…) open on any page
  tabCounts: Record<string, number>; // counters on pages, by page path (e.g. unread customer messages)
  children: React.ReactNode;
}) {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    setCollapsed((was) => {
      const next = !was;
      // A cookie, so the server draws the menu at the right width (no jump on load).
      document.cookie = `sidebar=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  };
  useEffect(() => {
    const on = () => toggle();
    window.addEventListener("marine:toggle-menu", on);
    return () => window.removeEventListener("marine:toggle-menu", on);
  }, []);

  // What needs attention, per page: the notices (e.g. "3 overdue invoices") counted on their page.
  const attention = useMemo(() => {
    const out: Attention = {};
    const rank = { red: 3, amber: 2, blue: 1 } as const;
    for (const n of notices) {
      const page = activePage(allGroups, base, n.href.split("?")[0]);
      const item = page?.group.items.find((i) => `${base}/${i.path}` === page.href);
      if (!item) continue;
      const count = Number(/^\d+/.exec(n.label)?.[0] ?? 1);
      const prev = out[item.path];
      out[item.path] = { count: (prev?.count ?? 0) + count, tone: prev && rank[prev.tone] > rank[n.tone] ? prev.tone : n.tone };
    }
    for (const [path, count] of Object.entries(tabCounts)) if (count > 0) out[path] = { count, tone: "blue" };
    return out;
  }, [notices, tabCounts, allGroups, base]);

  return (
    <div data-company={company.slug} className="min-h-screen bg-background">
      <FeedbackProvider>
        <ThemeSync />
        <RecentTracker base={base} groups={allGroups} />

        <aside className={`fixed inset-y-0 left-0 z-40 hidden border-r border-border lg:block ${collapsed ? "w-[60px]" : "w-[244px]"}`}>
          <Sidebar base={base} groups={sidebarGroups} company={company} companies={companies} user={user} attention={attention} collapsed={collapsed} />
        </aside>

        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="mo-fade absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} aria-hidden />
            <aside className="mo-slide-in absolute inset-y-0 left-0 w-[280px] border-r border-border shadow-pop">
              <Sidebar base={base} groups={sidebarGroups} company={company} companies={companies} user={user} attention={attention} onNavigate={() => setDrawer(false)} />
              <button
                type="button"
                onClick={() => setDrawer(false)}
                className="absolute -right-11 top-3 flex size-8 items-center justify-center rounded-md bg-surface text-foreground shadow-pop"
                aria-label="Close menu"
              >
                <X className="size-4" />
              </button>
            </aside>
          </div>
        )}

        <div className={collapsed ? "lg:pl-[60px]" : "lg:pl-[244px]"}>
          <Topbar base={base} groups={allGroups} company={company} notices={notices} onMenu={() => setDrawer(true)} collapsed={collapsed} onToggleMenu={toggle} />
          <OfflineStatus companySlug={company.slug} />
          <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <SectionTabs base={base} groups={sidebarGroups} counts={tabCounts} alwaysVisible={collapsed} />
            {children}
          </main>
        </div>

        <CommandPalette companySlug={company.slug} base={base} groups={allGroups} />
        <PeekPanel companySlug={company.slug} />
        <KeyboardShortcuts base={base} groups={allGroups} />
        <RowKeys />
        <Suspense>
          <Flash />
        </Suspense>
        {canPay && (
          <Suspense>
            <PayDialog companySlug={company.slug} />
          </Suspense>
        )}
        <InstallApp />
      </FeedbackProvider>
    </div>
  );
}

/** Keeps <html data-theme> right after client navigation and when the system appearance changes. */
function ThemeSync() {
  const { theme } = usePrefs();
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);
  return null;
}

/** Remembers the records and pages opened, for the command bar's "Recent". */
function RecentTracker({ base, groups }: { base: string; groups: NavGroup[] }) {
  const pathname = usePathname();
  useEffect(() => {
    const obj = objectFromPath(pathname);
    const page = activePage(groups, base, pathname);
    const item = page?.group.items.find((i) => `${base}/${i.path}` === page.href);
    // The page title is set after render; read it a moment later.
    const t = setTimeout(() => {
      const title = document.title.replace(/\s*·\s*Marine OS$/, "").trim();
      if (obj) prefs.addRecent({ href: pathname, label: title || OBJECT_LABEL[obj.type], kind: OBJECT_LABEL[obj.type] });
      else if (item && page?.href === pathname) prefs.addRecent({ href: pathname, label: item.label, kind: "Page" });
    }, 400);
    return () => clearTimeout(t);
  }, [pathname, base, groups]);
  return null;
}
