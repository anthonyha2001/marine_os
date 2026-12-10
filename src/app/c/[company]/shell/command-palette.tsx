"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Calculator, Clock, CornerDownLeft, FileText, Keyboard, Link2, Monitor, Moon, PanelLeft, Plus, RefreshCw, Search, Star, Sun } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { lbpRate } from "@/lib/actions/peek";
import { globalSearch, type SearchResult } from "@/lib/actions/search";
import { activePage, type NavGroup } from "@/lib/navigation";
import { answer } from "@/lib/shell/calc";
import { rank } from "@/lib/shell/fuzzy";
import { prefs, usePrefs } from "@/lib/shell/prefs";
import { PEEKABLE, objectFromPath } from "@/lib/shell/registry";
import { payHref } from "@/lib/url";
import { useFeedback } from "@/components/feedback";
import { Kbd } from "@/components/ui";
import { NAV_ICONS } from "./nav-icons";

/**
 * The command bar (Ctrl+K, or the "marine:search" event): go to any page, open a record, create
 * something, run a command, or get a quick answer (sums, VAT, USD↔LBP, dates). Shift+Enter on a
 * record previews it in the peek panel instead of opening it.
 */
export function CommandPalette({ companySlug, base, groups }: { companySlug: string; base: string; groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("marine:search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("marine:search", onOpen);
    };
  }, []);

  // Mounted only while open, so every opening starts fresh.
  return open ? <PaletteDialog companySlug={companySlug} base={base} groups={groups} onClose={() => setOpen(false)} /> : null;
}

type Entry = {
  id: string;
  group: string;
  title: string;
  detail?: string;
  icon: LucideIcon;
  hint?: string;
  keywords?: string[];
  peek?: string; // href that can open in the peek panel
  run: () => void;
};

const rates = new Map<string, number | null>();

function PaletteDialog({ companySlug, base, groups, onClose }: { companySlug: string; base: string; groups: NavGroup[]; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useFeedback();
  const { favourites, recent, commands: used, theme } = usePrefs();
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<SearchResult[]>([]);
  const [highlight, setHighlight] = useState(0);
  const [rate, setRate] = useState<number | null | undefined>(rates.get(companySlug));
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const requestId = useRef(0);
  const restoreFocus = useRef<Element | null>(null);

  useEffect(() => {
    restoreFocus.current = document.activeElement;
    input.current?.focus();
    if (!rates.has(companySlug))
      lbpRate(companySlug)
        .then((r) => {
          rates.set(companySlug, r);
          setRate(r);
        })
        .catch(() => setRate(null));
    return () => (restoreFocus.current as HTMLElement | null)?.focus?.();
  }, [companySlug]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  // ---- the registry: pages, creates, commands
  const pages: Entry[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.items
          .filter((i) => !i.create)
          .map((i) => ({
            id: `page:${i.path}`,
            group: "Pages",
            title: i.label,
            detail: g.title === i.label ? undefined : g.title,
            icon: NAV_ICONS[i.icon ?? g.icon],
            hint: i.shortcut,
            keywords: [g.title, i.tab ?? ""],
            run: () => go(i.pay ? payHref(pathname, i.pay) : `${base}/${i.path}`),
          })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, base, pathname],
  );
  const creates: Entry[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.items
          .filter((i) => i.create)
          .map((i) => ({
            id: `new:${i.path}`,
            group: "Create",
            title: i.label,
            detail: g.title,
            icon: Plus,
            hint: i.shortcut,
            keywords: ["new", "create", "add"],
            run: () => go(i.pay ? payHref(pathname, i.pay) : `${base}/${i.path}`),
          })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, base, pathname],
  );
  const current = activePage(groups, base, pathname);
  const currentItem = current?.group.items.find((i) => `${base}/${i.path}` === current.href && current.href === pathname);
  const commandList: Entry[] = [
    ...(theme !== "dark" ? [{ id: "cmd:dark", title: "Switch to dark appearance", icon: Moon, keywords: ["theme", "night", "appearance"], run: () => (prefs.setTheme("dark"), onClose()) }] : []),
    ...(theme !== "light" ? [{ id: "cmd:light", title: "Switch to light appearance", icon: Sun, keywords: ["theme", "day", "appearance"], run: () => (prefs.setTheme("light"), onClose()) }] : []),
    ...(theme !== "system" ? [{ id: "cmd:system", title: "Use the system appearance", icon: Monitor, keywords: ["theme", "auto", "appearance"], run: () => (prefs.setTheme("system"), onClose()) }] : []),
    ...(currentItem
      ? [
          {
            id: "cmd:fav",
            title: favourites.includes(currentItem.path) ? `Remove “${currentItem.label}” from favourites` : `Add “${currentItem.label}” to favourites`,
            icon: Star,
            keywords: ["favourite", "pin", "star"],
            run: () => (prefs.toggleFavourite(currentItem.path), onClose()),
          },
        ]
      : []),
    {
      id: "cmd:copy-link",
      title: "Copy a link to this page",
      icon: Link2,
      keywords: ["share", "url", "clipboard"],
      run: () => {
        navigator.clipboard?.writeText(location.href).then(
          () => toast.success("Link copied."),
          () => toast.error("The browser didn't allow copying."),
        );
        onClose();
      },
    },
    { id: "cmd:menu", title: "Show or shrink the menu", icon: PanelLeft, keywords: ["sidebar", "collapse", "expand"], run: () => (window.dispatchEvent(new Event("marine:toggle-menu")), onClose()) },
    { id: "cmd:refresh", title: "Reload this page's data", icon: RefreshCw, keywords: ["refresh", "update"], run: () => (router.refresh(), onClose()) },
    { id: "cmd:shortcuts", title: "Keyboard shortcuts", icon: Keyboard, hint: "?", keywords: ["keys", "help"], run: () => (onClose(), window.dispatchEvent(new Event("marine:shortcuts"))) },
  ].map((c) => ({ ...c, group: "Commands" }));

  // ---- results
  const q = query.trim();
  const calc = q ? answer(q, { lbpPerUsd: rate ?? null }) : null;
  const usedBoost = (e: Entry) => {
    const i = used.indexOf(e.id);
    return i < 0 ? 0 : 8 - Math.min(7, i);
  };

  let entries: Entry[];
  if (!q) {
    const favEntries = favourites.map((f) => pages.find((p) => p.id === `page:${f}`)).filter((p): p is Entry => Boolean(p)).map((p) => ({ ...p, group: "Favourites" }));
    const recentEntries: Entry[] = recent
      .filter((r) => r.href.startsWith(`${base}/`) && r.href !== pathname)
      .slice(0, 6)
      .map((r) => {
        const obj = objectFromPath(r.href);
        return { id: `recent:${r.href}`, group: "Recent", title: r.label, detail: r.kind, icon: r.kind === "Page" ? Clock : FileText, peek: obj && PEEKABLE.has(obj.type) ? r.href : undefined, run: () => go(r.href) };
      });
    const usedEntries = used
      .map((id) => [...creates, ...commandList].find((e) => e.id === id))
      .filter((e): e is Entry => Boolean(e))
      .slice(0, 3)
      .map((e) => ({ ...e, group: "Used lately" }));
    entries = [...recentEntries, ...favEntries, ...usedEntries, ...creates.slice(0, 4).filter((c) => !usedEntries.some((u) => u.id === c.id))];
  } else {
    const get = (e: Entry) => ({ title: e.title, keywords: [...(e.keywords ?? []), e.detail ?? ""] });
    entries = [
      ...(calc
        ? [
            {
              id: "answer",
              group: "Answer",
              title: calc.value,
              detail: calc.detail,
              icon: Calculator,
              run: () => {
                if (!calc.copy) return;
                navigator.clipboard?.writeText(calc.copy).then(
                  () => toast.success(`Copied ${calc.copy}`),
                  () => toast.error("The browser didn't allow copying."),
                );
                onClose();
              },
            },
          ]
        : []),
      ...rank(q, pages, get, usedBoost).slice(0, 6),
      ...rank(q, creates, get, usedBoost).slice(0, 4),
      ...rank(q, commandList, get, usedBoost).slice(0, 3),
      ...records.map((r, i) => {
        const obj = objectFromPath(r.href);
        return { id: `rec:${r.href}:${i}`, group: r.group, title: r.label, detail: r.detail, icon: FileText, peek: obj && PEEKABLE.has(obj.type) ? r.href : undefined, run: () => go(r.href) };
      }),
    ];
  }

  const active = Math.min(highlight, Math.max(0, entries.length - 1));
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onChange(value: string) {
    setQuery(value);
    setHighlight(0);
    const id = ++requestId.current;
    if (value.trim().length < 2 || answer(value, { lbpPerUsd: 1 })) {
      setRecords([]);
      return;
    }
    startTransition(async () => {
      await new Promise((r) => setTimeout(r, 120)); // let fast typing settle
      if (id !== requestId.current) return;
      try {
        const found = await globalSearch(companySlug, value);
        if (id === requestId.current) setRecords(found);
      } catch {
        if (id === requestId.current) setRecords([]);
      }
    });
  }

  function choose(e: Entry | undefined, peek = false) {
    if (!e) return;
    if (e.id.startsWith("new:") || e.id.startsWith("cmd:")) prefs.usedCommand(e.id);
    if (peek && e.peek) {
      onClose();
      window.dispatchEvent(new CustomEvent("marine:peek", { detail: { href: e.peek } }));
      return;
    }
    e.run();
  }
  return (
    <div className="mo-fade fixed inset-0 z-[60] flex items-start justify-center bg-black/30 p-3 pt-[10vh] sm:p-4 sm:pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
        onMouseDown={(e) => e.stopPropagation()}
        className="mo-in flex max-h-[76vh] w-full max-w-[620px] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-pop"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <input
            ref={input}
            value={query}
            onChange={(e) => onChange(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={entries[active] ? `cmd-${active}` : undefined}
            aria-label="Search pages and records, run a command, or type a sum"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((h) => Math.min(h + 1, entries.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => Math.max(h - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(entries[active], e.shiftKey);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Search, jump to a page, or type 250 usd to lbp…"
            className="h-12 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-subtle"
          />
          {pending && <span className="size-3.5 animate-spin rounded-full border-2 border-border border-t-brand" aria-label="Searching" />}
          <Kbd>Esc</Kbd>
        </div>

        <ul ref={list} id="command-results" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {entries.length === 0 && q.length >= 2 && !pending && (
            <li className="px-4 py-10 text-center text-[13px] text-muted">
              Nothing matches “{q}”.
              <span className="mt-1 block text-xs text-subtle">Try a customer, an invoice number, a boat name or a page.</span>
            </li>
          )}
          {entries.map((e, i) => {
            const header = i === 0 || entries[i - 1].group !== e.group ? e.group : null;
            const on = i === active;
            const isAnswer = e.id === "answer";
            return (
              <li key={e.id} role="presentation">
                {header && <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-muted first:pt-1">{header}</p>}
                <button
                  id={`cmd-${i}`}
                  data-index={i}
                  type="button"
                  role="option"
                  aria-selected={on}
                  tabIndex={-1}
                  onMouseMove={() => highlight !== i && setHighlight(i)}
                  onClick={(ev) => choose(e, ev.shiftKey)}
                  className={`flex w-full items-center gap-3 rounded-md px-2.5 text-left ${isAnswer ? "py-2.5" : "h-9"} ${on ? "bg-surface-3" : ""}`}
                >
                  <e.icon className={`size-4 shrink-0 ${on ? "text-brand" : "text-subtle"}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${isAnswer ? "sounding text-[18px] font-semibold text-foreground" : "text-[13.5px] text-foreground"}`}>{e.title}</span>
                    {isAnswer && e.detail && <span className="block truncate text-xs text-muted">{e.detail}</span>}
                  </span>
                  {!isAnswer && e.detail && <span className="hidden max-w-[40%] truncate text-xs text-muted sm:block">{e.detail}</span>}
                  {e.hint && <Kbd>{e.hint}</Kbd>}
                  {on && <CornerDownLeft className="size-3.5 shrink-0 text-muted" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-border bg-surface-2 px-4 py-2 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>Enter</Kbd> open
          </span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <Kbd>Shift</Kbd>
            <Kbd>Enter</Kbd> peek
          </span>
          <span className="ml-auto hidden sm:inline">Try: vat 1200 · 250 usd · today + 30 days</span>
        </div>
      </div>
    </div>
  );
}
