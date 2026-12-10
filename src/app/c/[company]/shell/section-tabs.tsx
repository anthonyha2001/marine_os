"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activePage, type NavGroup } from "@/lib/navigation";

/**
 * The pages of the current section, as tabs above the page. The sidebar lists them on wide screens, so
 * the tabs show on phones and tablets, and on desktop only while the sidebar is shrunk to icons.
 */
export function SectionTabs({ base, groups, counts = {}, alwaysVisible = false }: { base: string; groups: NavGroup[]; counts?: Record<string, number>; alwaysVisible?: boolean }) {
  const pathname = usePathname();
  const current = activePage(groups, base, pathname);
  if (!current || current.group.items.length < 2 || current.href !== pathname) return null;

  return (
    <nav
      aria-label={`${current.group.title} pages`}
      className={`sticky top-12 z-20 -mx-4 -mt-5 mb-5 flex gap-0.5 overflow-x-auto overflow-y-hidden border-b border-border bg-background px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:-mt-6 lg:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${alwaysVisible ? "" : "lg:hidden"}`}
    >
      {current.group.items.map((item) => {
        const href = `${base}/${item.path}`;
        const on = href === current.href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            title="Ctrl + ← / → to switch tabs"
            className={`-mb-px flex h-10 items-center whitespace-nowrap border-b-2 px-3 text-[13px] font-medium transition ${
              on ? "border-brand text-foreground" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {item.tab ?? item.label}
            {(counts[item.path] ?? 0) > 0 && <span className="sounding ml-1.5 rounded bg-blue-50 px-1 text-[10.5px] font-semibold text-blue-700">{counts[item.path]}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
