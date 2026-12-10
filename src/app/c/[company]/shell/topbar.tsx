"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Check, ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Star } from "lucide-react";
import { activePage, type NavGroup } from "@/lib/navigation";
import { prefs, usePrefs } from "@/lib/shell/prefs";
import { payHref } from "@/lib/url";
import { Kbd } from "@/components/ui";
import { Dropdown } from "./dropdown";

import type { Notice } from "@/lib/data/notices";
export type { Notice };
type CompanyOption = { slug: string; name: string; logo: string };

const TONE_DOT = { red: "bg-danger", amber: "bg-warning", blue: "bg-brand" } as const;

export function Topbar({
  base,
  groups,
  company,
  notices,
  onMenu,
  collapsed,
  onToggleMenu,
}: {
  base: string;
  groups: NavGroup[];
  company: CompanyOption;
  notices: Notice[];
  onMenu: () => void;
  collapsed: boolean;
  onToggleMenu: () => void;
}) {
  const pathname = usePathname();
  const current = activePage(groups, base, pathname);
  const { favourites } = usePrefs();
  const rest = pathname.slice(current?.href.length ?? pathname.length).split("/").filter(Boolean);
  const item = current?.group.items.find((i) => `${base}/${i.path}` === current.href);
  const crumbs = [
    ...(current && current.group.title !== "Dashboard" ? (current.group.title === item?.label ? [] : [{ label: current.group.title, href: null as string | null }]) : [{ label: company.name, href: null as string | null }]),
    ...(item ? [{ label: item.label, href: rest.length ? current!.href : null }] : []),
    ...(rest.length ? [{ label: rest[0] === "new" ? "New" : "Details", href: null }] : []),
  ];
  const pagePath = item && !rest.length ? item.path : null;
  const isFav = pagePath ? favourites.includes(pagePath) : false;
  const creates = groups.map((g) => ({ title: g.title, items: g.items.filter((i) => i.create) })).filter((g) => g.items.length > 0);
  const urgent = notices.some((n) => n.tone === "red");

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-1.5 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:px-4 lg:px-5">
      <button type="button" onClick={onMenu} className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground lg:hidden" aria-label="Open menu">
        <Menu className="size-[18px]" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onToggleMenu}
        title={collapsed ? "Show the menu" : "Shrink the menu to icons"}
        aria-label={collapsed ? "Expand menu" : "Collapse menu"}
        className="hidden size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground lg:flex"
      >
        {collapsed ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[13px]">
        {crumbs.map((c, i) => (
          <span key={`${c.label}${i}`} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-subtle" aria-hidden />}
            {c.href ? (
              <Link href={c.href} className="truncate rounded px-1 text-muted hover:text-foreground">
                {c.label}
              </Link>
            ) : (
              <span className={`truncate px-1 ${i === crumbs.length - 1 ? "font-medium text-foreground" : "text-muted"}`} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                {c.label}
              </span>
            )}
          </span>
        ))}
        {pagePath && (
          <button
            type="button"
            onClick={() => prefs.toggleFavourite(pagePath)}
            aria-pressed={isFav}
            aria-label={isFav ? "Remove this page from favourites" : "Add this page to favourites"}
            title={isFav ? "In your favourites" : "Add to favourites"}
            className="ml-0.5 hidden size-7 shrink-0 items-center justify-center rounded-md text-subtle hover:bg-surface-3 hover:text-foreground sm:flex"
          >
            <Star className={`size-3.5 ${isFav ? "fill-current text-warning" : ""}`} aria-hidden />
          </button>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("marine:search"))}
          aria-label="Search or run a command"
          className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground lg:hidden"
        >
          <Search className="size-4" aria-hidden />
        </button>

        {creates.length > 0 && (
          <Dropdown
            label="Create new"
            openEvent="marine:new"
            width="w-64"
            buttonClass="flex h-8 items-center gap-1.5 rounded-md bg-navy px-2.5 text-[13px] font-medium text-white transition hover:bg-navy/90"
            button={
              <>
                <Plus className="size-4" aria-hidden /> <span className="hidden sm:inline">New</span>
              </>
            }
          >
            {(close) => (
              <div className="max-h-[70vh] overflow-y-auto p-1">
                {creates.map((g) => (
                  <div key={g.title} className="pb-1">
                    <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted">{g.title}</p>
                    {g.items.map((i) => (
                      <Link
                        key={i.path}
                        href={i.pay ? payHref(pathname, i.pay) : `${base}/${i.path}`}
                        scroll={!i.pay}
                        onClick={close}
                        data-nav-row
                        className="flex h-8 items-center justify-between rounded-md px-2.5 text-[13px] text-foreground hover:bg-surface-2"
                      >
                        {i.label}
                        {i.shortcut && <Kbd>{i.shortcut}</Kbd>}
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Dropdown>
        )}

        <Dropdown
          label={`Notifications${notices.length ? `: ${notices.length}` : ""}`}
          width="w-80"
          buttonClass="relative flex size-8 items-center justify-center rounded-md text-muted transition hover:bg-surface-3 hover:text-foreground"
          button={
            <>
              <Bell className="size-4" aria-hidden />
              {notices.length > 0 && (
                <span className={`sounding absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded px-0.5 text-[9.5px] font-semibold text-white ${urgent ? "bg-danger" : "bg-brand"}`}>
                  {notices.length}
                </span>
              )}
            </>
          }
        >
          {(close) => (
            <div>
              <p className="flex items-center justify-between border-b border-border px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                Needs attention
                {notices.length > 0 && <span className="sounding text-xs font-normal text-muted">{notices.length}</span>}
              </p>
              {notices.length === 0 ? (
                <p className="flex items-center gap-2 px-3.5 py-6 text-[13px] text-muted">
                  <Check className="size-4 text-success" aria-hidden /> All clear. Nothing needs attention.
                </p>
              ) : (
                <ul className="max-h-[60vh] overflow-y-auto p-1">
                  {notices.map((n) => (
                    <li key={n.href + n.label}>
                      <Link href={n.href} onClick={close} className="flex gap-2.5 rounded-md px-2.5 py-2 hover:bg-surface-2">
                        <span className={`mt-[7px] size-1.5 shrink-0 rounded-full ${TONE_DOT[n.tone]}`} aria-hidden />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium text-foreground">{n.label}</span>
                          <span className="block text-xs text-muted">{n.detail}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
