"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Anchor, CalendarDays, FileText, Hammer, Home, LifeBuoy, Menu, MessageCircle, Receipt, Sailboat, ShieldCheck, Ticket, UserRound, X, type LucideIcon } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { INTERFACE_COOKIE, INTERFACE_NAME, interfaceHome, pageInterface, type AppInterface, type CustomerKinds } from "@/lib/app-interface";

// The customer app's two interfaces (D-098). My boat is for people whose boat we look after; Boat rentals is for
// people who rent one of ours. Neither menu shows anything of the other one.

type Item = { path: string; query?: string; label: string; icon: LucideIcon };
const PHONE_BAR = 4; // the first four on the phone's bottom bar, the rest under "More"
const MENUS: Record<AppInterface, { icon: LucideIcon; items: Item[] }> = {
  boat: {
    icon: Sailboat,
    items: [
      { path: "", query: "?app=boat", label: "Home", icon: Home },
      { path: "/work", label: "Work", icon: Hammer },
      { path: "/invoices", label: "Invoices", icon: Receipt },
      { path: "/messages", label: "Messages", icon: MessageCircle },
      { path: "/boats", label: "My boats", icon: Sailboat },
      { path: "/offers", label: "Offers", icon: FileText },
      { path: "/appointments", label: "Appointments", icon: CalendarDays },
      { path: "/warranties", label: "Warranties", icon: ShieldCheck },
      { path: "/profile", label: "My details", icon: UserRound },
    ],
  },
  rent: {
    icon: Anchor,
    items: [
      { path: "/rent", label: "Rent", icon: LifeBuoy },
      { path: "/rentals", label: "Trips", icon: Ticket },
      { path: "/messages", label: "Messages", icon: MessageCircle },
      { path: "/profile", label: "My details", icon: UserRound },
    ],
  },
};

const keepInterface = (which: AppInterface) => {
  document.cookie = `${INTERFACE_COOKIE}=${which}; path=/p; max-age=${180 * 24 * 60 * 60}; samesite=lax`;
};

type Props = { token: string; name: string; unread: number; kinds: CustomerKinds; home: AppInterface; last: AppInterface; children: React.ReactNode };

/** One interface around its pages: name and colour on top, tabs on a computer, a bottom bar on a phone. */
export function AppShell({ token, name, unread, kinds, home, last, children }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [more, setMore] = useState(false);
  const [used, setUsed] = useState(last);
  const base = `/p/${token}`;
  // The page says which interface it is in; messages and my details stay in the one the customer came from.
  const own = pathname === base ? (search.get("app") === "boat" ? "boat" : home) : pageInterface(pathname);
  if (own && own !== used) setUsed(own);
  const mode = own ?? used;
  useEffect(() => keepInterface(mode), [mode]);

  const { icon: ModeIcon, items } = MENUS[mode];
  const underMore = items.slice(PHONE_BAR);
  // "/rent" must not light up on "/rentals"
  const active = (path: string) => (path ? pathname === base + path || pathname.startsWith(`${base}${path}/`) : pathname === base);
  const badge = (path: string) =>
    path === "/messages" && unread > 0 ? (
      <span className="ml-1 rounded-full bg-danger px-1.5 text-[10px] font-semibold leading-4 text-white">{unread}</span>
    ) : null;

  return (
    <div data-app={mode}>
      <div className="app-band">
        <div className="mx-auto flex min-h-12 max-w-5xl items-center justify-between gap-3 px-4 py-1">
          <span className="flex shrink-0 items-center gap-2 text-sm font-semibold">
            <ModeIcon className="size-4" aria-hidden /> {INTERFACE_NAME[mode]}
          </span>
          {kinds.boat && kinds.rent ? (
            <nav aria-label="Switch between your boat and your rentals" className="flex rounded-full bg-black/25 p-0.5">
              {(["boat", "rent"] as const).map((which) => (
                <Link
                  key={which}
                  href={interfaceHome(token, which, kinds.rent)}
                  aria-current={which === mode ? "true" : undefined}
                  className={`mo-press flex min-h-11 items-center rounded-full px-4 text-xs font-semibold ${which === mode ? "app-band__on" : "opacity-85 hover:opacity-100"}`}
                >
                  {which === "boat" ? "My boat" : "Rentals"}
                </Link>
              ))}
            </nav>
          ) : (
            <span className="truncate text-xs opacity-80 md:hidden">{name}</span>
          )}
        </div>
      </div>

      {/* Computer: tabs under the header */}
      <nav aria-label={INTERFACE_NAME[mode]} className="sticky top-0 z-20 hidden border-b border-border bg-surface/95 backdrop-blur md:block">
        <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none]">
          <span className="mr-3 shrink-0 py-3 text-sm font-semibold text-navy">{name}</span>
          {items.map((i) => (
            <Link
              key={i.path}
              href={base + i.path + (i.query ?? "")}
              aria-current={active(i.path) ? "page" : undefined}
              className={`mo-tab flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-medium transition ${
                active(i.path) ? "border-brand text-navy" : "border-transparent text-muted hover:text-navy"
              }`}
            >
              <i.icon className="size-4" aria-hidden /> {i.label}
              {badge(i.path)}
            </Link>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-5xl px-4 pb-28 pt-6 md:pb-12">{children}</div>

      {/* Phone: bottom bar */}
      <nav aria-label={INTERFACE_NAME[mode]} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className={`grid ${underMore.length ? "grid-cols-5" : "grid-cols-4"}`}>
          {items.slice(0, PHONE_BAR).map((i) => (
            <Link
              key={i.path}
              href={base + i.path + (i.query ?? "")}
              aria-current={active(i.path) ? "page" : undefined}
              className={`mo-tab mo-press relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active(i.path) ? "text-brand" : "text-muted"}`}
            >
              <i.icon className="size-5" aria-hidden />
              {i.label}
              {i.path === "/messages" && unread > 0 && <span className="absolute right-[calc(50%-18px)] top-1.5 size-2 rounded-full bg-danger" aria-label={`${unread} unread`} />}
            </Link>
          ))}
          {underMore.length > 0 && (
            <button type="button" onClick={() => setMore(true)} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${underMore.some((i) => active(i.path)) ? "text-brand" : "text-muted"}`}>
              <Menu className="size-5" aria-hidden />
              More
            </button>
          )}
        </div>
      </nav>
      {more && underMore.length > 0 && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-label="More">
          <div className="absolute inset-0 bg-navy-deep/40" onClick={() => setMore(false)} aria-hidden />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-2xl">
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-sm font-semibold text-navy">{name}</span>
              <button type="button" onClick={() => setMore(false)} aria-label="Close" className="rounded-lg p-1.5 text-muted">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {underMore.map((i) => (
              <Link key={i.path} href={base + i.path} onClick={() => setMore(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-navy hover:bg-surface-2">
                <i.icon className="size-5 text-brand" aria-hidden /> {i.label}
                {badge(i.path)}
              </Link>
            ))}
          </div>
        </div>
      )}
      <InstallApp title={`Install ${INTERFACE_NAME[mode]}`} dismissKey="customer-app:install-dismissed" />
    </div>
  );
}
