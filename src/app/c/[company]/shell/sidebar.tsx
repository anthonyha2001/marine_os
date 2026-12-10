"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown, ChevronsUpDown, Keyboard, LogOut, Monitor, Moon, Search, SlidersHorizontal, Sparkles, Star, Sun } from "lucide-react";
import { logout } from "@/lib/actions/auth";
import { activePage, type NavGroup, type NavItem } from "@/lib/navigation";
import { prefs, usePrefs, type Theme } from "@/lib/shell/prefs";
import { Kbd } from "@/components/ui";
import { NAV_ICONS } from "./nav-icons";
import { Dropdown } from "./dropdown";

type CompanyOption = { slug: string; name: string; logo: string };
export type Attention = Record<string, { count: number; tone: "red" | "amber" | "blue" }>; // by page path

const INITIALS: Record<string, string> = { "xpert-marine": "XM", "eliche-radice": "ER" };

/**
 * The workspace's navigation: company, search, favourites, then every section with its pages.
 * The section of the current page is open; others open on click. Shrinks to icons on request.
 */
export function Sidebar({
  base,
  groups,
  company,
  companies,
  user,
  attention = {},
  collapsed = false,
  onNavigate,
}: {
  base: string;
  groups: NavGroup[];
  company: CompanyOption;
  companies: CompanyOption[];
  user: { name: string; email: string; roleLabel: string };
  attention?: Attention;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const current = activePage(groups, base, pathname);
  const { favourites } = usePrefs();
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const isOpen = (g: NavGroup) => opened[g.title] ?? g.title === current?.group.title;

  const allItems = groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));
  const favItems = favourites.map((f) => allItems.find((i) => i.path === f)).filter((i): i is (typeof allItems)[number] => Boolean(i));
  const groupCount = (g: NavGroup) => g.items.reduce((n, i) => n + (attention[i.path]?.count ?? 0), 0);
  const groupTone = (g: NavGroup) => (g.items.some((i) => attention[i.path]?.tone === "red") ? "red" : "amber");

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-text">
      {/* Company */}
      <div className={`flex h-14 shrink-0 items-center gap-1 ${collapsed ? "justify-center px-2" : "px-3"}`}>
        <Link
          href={`${base}/dashboard`}
          onClick={onNavigate}
          aria-label={`${company.name}: dashboard`}
          className={`flex min-w-0 items-center rounded-md transition hover:opacity-90 ${collapsed ? "" : "flex-1"}`}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand text-[11.5px] font-semibold tracking-wide text-white shadow-[inset_0_-1px_0_rgba(0,0,0,0.15)]">
            {INITIALS[company.slug] ?? company.name[0]}
          </span>
          {!collapsed && (
            <span className="ml-2.5 min-w-0">
              <span className="block truncate text-[13.5px] font-semibold leading-4 text-foreground">{company.name}</span>
              <span className="block truncate text-[11.5px] leading-4 text-sidebar-muted">Marine OS</span>
            </span>
          )}
        </Link>
        {!collapsed && companies.length > 1 && (
          <Dropdown
            label="Switch company"
            width="w-60"
            align="left"
            buttonClass="flex size-8 items-center justify-center rounded-md text-sidebar-muted transition hover:bg-sidebar-hover hover:text-foreground"
            button={<ChevronsUpDown className="size-4" aria-hidden />}
          >
            {(close) => (
              <div className="p-1">
                <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-muted">Switch company</p>
                {companies.map((c) => (
                  <Link key={c.slug} href={`/c/${c.slug}/dashboard`} onClick={close} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] hover:bg-surface-2">
                    <span className="flex size-6 items-center justify-center rounded bg-brand-soft text-[10px] font-semibold text-brand" data-company={c.slug}>
                      {INITIALS[c.slug]}
                    </span>
                    <span className="flex-1 font-medium text-foreground">{c.name}</span>
                    {c.slug === company.slug && <Check className="size-4 text-brand" aria-hidden />}
                  </Link>
                ))}
              </div>
            )}
          </Dropdown>
        )}
      </div>

      {/* Search */}
      <div className={collapsed ? "px-2 pb-2" : "px-3 pb-2"}>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("marine:search"))}
          aria-label="Search or run a command"
          title="Search or run a command (Ctrl K)"
          className={`flex h-8 w-full items-center gap-2 rounded-md border border-border bg-surface text-[13px] text-muted transition hover:border-border-strong hover:text-foreground ${collapsed ? "justify-center" : "px-2.5"}`}
        >
          <Search className="size-3.5 shrink-0" aria-hidden />
          {!collapsed && (
            <>
              <span className="truncate">Search or run…</span>
              <Kbd className="ml-auto">Ctrl K</Kbd>
            </>
          )}
        </button>
      </div>

      <nav className={`flex-1 overflow-y-auto pb-3 ${collapsed ? "px-2" : "px-3"}`} aria-label="Main">
        {/* Favourites */}
        {!collapsed && favItems.length > 0 && (
          <div className="mb-3">
            <p className="px-2 pb-1 pt-2 text-[11px] font-medium text-sidebar-muted">Favourites</p>
            <ul className="space-y-px">
              {favItems.map((i) => (
                <PageLink key={`fav-${i.path}`} item={i} base={base} active={current?.href === `${base}/${i.path}`} attention={attention[i.path]} onNavigate={onNavigate} icon />
              ))}
            </ul>
          </div>
        )}

        {!collapsed && favItems.length > 0 && <p className="px-2 pb-1 pt-1 text-[11px] font-medium text-sidebar-muted">Workspace</p>}
        <ul className="space-y-px">
          {groups.map((group) => {
            const Icon = NAV_ICONS[group.icon];
            const pages = group.items.filter((i) => !i.hidden);
            const isCurrent = group.title === current?.group.title;
            const count = groupCount(group);

            if (collapsed || pages.length === 1) {
              const first = pages[0] ?? group.items[0];
              return (
                <li key={group.title}>
                  <Link
                    href={`${base}/${first.path}`}
                    onClick={onNavigate}
                    title={collapsed ? group.title : undefined}
                    aria-label={collapsed ? group.title : undefined}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`relative flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium transition ${collapsed ? "justify-center" : "px-2"} ${
                      isCurrent ? "bg-sidebar-active text-foreground shadow-card" : "hover:bg-sidebar-hover hover:text-foreground"
                    }`}
                  >
                    <Icon className={`size-4 shrink-0 ${isCurrent ? "text-brand" : "text-sidebar-muted"}`} aria-hidden />
                    {!collapsed && <span className="truncate">{group.title}</span>}
                    {count > 0 && (collapsed ? <span className={`absolute right-1 top-1 size-1.5 rounded-full ${groupTone(group) === "red" ? "bg-danger" : "bg-warning"}`} aria-hidden /> : <Count n={count} tone={groupTone(group)} />)}
                  </Link>
                </li>
              );
            }

            const open = isOpen(group);
            return (
              <li key={group.title}>
                <button
                  type="button"
                  onClick={() => setOpened((o) => ({ ...o, [group.title]: !open }))}
                  aria-expanded={open}
                  className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] font-medium transition hover:bg-sidebar-hover hover:text-foreground ${isCurrent ? "text-foreground" : ""}`}
                >
                  <Icon className={`size-4 shrink-0 ${isCurrent ? "text-brand" : "text-sidebar-muted"}`} aria-hidden />
                  <span className="truncate">{group.title}</span>
                  {!open && count > 0 && <Count n={count} tone={groupTone(group)} />}
                  <ChevronDown className={`size-3.5 shrink-0 text-sidebar-muted transition-transform duration-150 ${open ? "" : "-rotate-90"} ${!open && count > 0 ? "ml-1" : "ml-auto"}`} aria-hidden />
                </button>
                {open && (
                  <ul className="relative mb-1 mt-px space-y-px pl-[26px] before:absolute before:inset-y-1 before:left-[15px] before:w-px before:bg-border">
                    {pages.map((i) => (
                      <PageLink key={i.path} item={i} base={base} active={current?.href === `${base}/${i.path}`} attention={attention[i.path]} onNavigate={onNavigate} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <UserMenu user={user} collapsed={collapsed} base={base} />
    </div>
  );
}

function Count({ n, tone }: { n: number; tone: "red" | "amber" | "blue" }) {
  const cls = tone === "red" ? "bg-red-50 text-red-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700";
  return <span className={`sounding ml-auto rounded px-1.5 text-[11px] font-medium leading-[18px] ${cls}`}>{n}</span>;
}

function PageLink({
  item,
  base,
  active,
  attention,
  onNavigate,
  icon = false,
}: {
  item: NavItem & { group?: NavGroup };
  base: string;
  active: boolean;
  attention?: { count: number; tone: "red" | "amber" | "blue" };
  onNavigate?: () => void;
  icon?: boolean;
}) {
  const { favourites } = usePrefs();
  const fav = favourites.includes(item.path);
  const Icon = icon && item.icon ? NAV_ICONS[item.icon] : null;
  return (
    <li className="group/page relative">
      <Link
        href={`${base}/${item.path}`}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        title={item.shortcut ? `${item.label} (${item.shortcut})` : undefined}
        className={`flex h-7 items-center gap-2 rounded-md pl-2 pr-7 text-[13px] transition ${
          active ? "bg-sidebar-active font-medium text-foreground shadow-card" : "hover:bg-sidebar-hover hover:text-foreground"
        }`}
      >
        {Icon && <Icon className={`size-4 shrink-0 ${active ? "text-brand" : "text-sidebar-muted"}`} aria-hidden />}
        <span className="truncate">{item.tab && !icon ? item.tab : item.label}</span>
        {attention && attention.count > 0 && <Count n={attention.count} tone={attention.tone} />}
      </Link>
      <button
        type="button"
        onClick={() => prefs.toggleFavourite(item.path)}
        aria-label={fav ? `Remove ${item.label} from favourites` : `Add ${item.label} to favourites`}
        aria-pressed={fav}
        className={`absolute right-1 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-sidebar-muted transition hover:text-foreground focus-visible:opacity-100 ${
          fav ? "opacity-100" : "opacity-0 group-hover/page:opacity-100"
        }`}
      >
        <Star className={`size-3 ${fav ? "fill-current text-warning" : ""}`} aria-hidden />
      </button>
    </li>
  );
}

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function UserMenu({ user, collapsed, base }: { user: { name: string; email: string; roleLabel: string }; collapsed: boolean; base: string }) {
  const { theme } = usePrefs();
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className={`shrink-0 border-t border-border py-2 ${collapsed ? "px-2" : "px-3"}`}>
      <Dropdown
        label="Account and appearance"
        width="w-64"
        align="left"
        placement="top"
        buttonClass={`flex w-full items-center gap-2.5 rounded-md py-1.5 text-left transition hover:bg-sidebar-hover ${collapsed ? "justify-center" : "px-2"}`}
        button={
          <>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white">{initials}</span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-foreground">{user.name}</span>
                <span className="block truncate text-[11.5px] text-sidebar-muted">{user.roleLabel}</span>
              </span>
            )}
          </>
        }
      >
        {(close) => (
          <div>
            <div className="border-b border-border px-3 py-2.5">
              <p className="truncate text-[13px] font-semibold text-foreground">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <div className="border-b border-border p-2">
              <p className="px-1 pb-1.5 text-[11px] font-medium text-muted">Appearance</p>
              <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-md bg-surface-2 p-0.5">
                {THEMES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={theme === t.value}
                    onClick={() => prefs.setTheme(t.value)}
                    className={`flex h-7 items-center justify-center gap-1.5 rounded text-xs font-medium transition ${theme === t.value ? "bg-surface text-foreground shadow-card" : "text-muted hover:text-foreground"}`}
                  >
                    <t.icon className="size-3.5" aria-hidden /> {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-1">
              <button
                type="button"
                onClick={() => {
                  close();
                  window.dispatchEvent(new Event("marine:shortcuts"));
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-surface-2"
              >
                <Keyboard className="size-4 text-muted" aria-hidden /> Keyboard shortcuts
                <Kbd className="ml-auto">?</Kbd>
              </button>
              <Link
                href={`${base}/preferences`}
                onClick={close}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-surface-2"
              >
                <SlidersHorizontal className="size-4 text-muted" aria-hidden /> My preferences
              </Link>
              <Link
                href={`${base}/whats-new`}
                onClick={close}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-surface-2"
              >
                <Sparkles className="size-4 text-muted" aria-hidden /> What&apos;s new
              </Link>
              <form action={logout}>
                <button type="submit" className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-danger hover:bg-red-50">
                  <LogOut className="size-4" aria-hidden /> Sign out
                </button>
              </form>
            </div>
          </div>
        )}
      </Dropdown>
    </div>
  );
}
