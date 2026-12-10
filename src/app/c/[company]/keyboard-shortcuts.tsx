"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { activePage, matchesShortcut, visibleNav, type NavGroup } from "@/lib/navigation";
import { useFeedback } from "@/components/feedback";
import { X } from "lucide-react";
import { Kbd } from "@/components/ui";

/*
 * Global shortcuts for the company workspace.
 *   screen shortcuts   any `shortcut` set in src/lib/navigation.ts (none for now)
 *   Ctrl + ← / →   previous / next tab of the section (the tabs at the top of the page)
 *   Ctrl + N, Alt + N   create: the page's own "new" form, or the "+ New" menu
 *   Ctrl+S         save the form marked data-save-shortcut
 *   Ctrl+Shift+S   "save & add another" (button marked data-save-new)
 *   /              focus the search box marked data-shortcut-search
 *   ?              show this list
 * A form marked data-dirty="true" asks before a shortcut navigates away from it.
 */

/** The sheet behind "?": every key the workspace answers to, grouped by where it works. */
const SECTIONS: { title: string; keys: [string, string][] }[] = [
  {
    title: "Anywhere",
    keys: [
      ["Ctrl + K", "Command bar: search, go to a page, run a command, quick sums"],
      ["Ctrl + N", "Create something new (Alt + N also works)"],
      ["Ctrl + ← / →", "Previous / next tab of the section"],
      ["/", "Jump to the search box on the page"],
      ["?", "Show this list"],
      ["Esc", "Close the pop-up, preview or menu"],
    ],
  },
  {
    title: "Lists",
    keys: [
      ["↑ ↓", "Pick a row"],
      ["Enter", "Open the picked row"],
      ["Space", "Preview it on the side without leaving the list"],
      ["↑ ↓", "While previewing: the preview follows the picked row"],
    ],
  },
  {
    title: "Command bar",
    keys: [
      ["Enter", "Run or open the highlighted result"],
      ["Shift + Enter", "Preview a record instead of opening it"],
      ["Enter", "On a sum (vat 1200, 250 usd, today + 30 days): copy the answer"],
    ],
  },
  {
    title: "Forms",
    keys: [
      ["Ctrl + S", "Save the current form"],
      ["Ctrl + Shift + S", "Save and start a new one (products, services)"],
      ["Ctrl + P", "Open the PDF (on an offer or invoice)"],
      ["Enter", "Add a scanned barcode or product (on the scan fields)"],
    ],
  },
];

/**
 * First matching element on the page the user is looking at. Next keeps visited pages
 * alive but hidden, so a plain querySelector could pick a form on a hidden page.
 */
function visible<T extends Element>(selector: string) {
  // An open pop-up takes priority over the page behind it (whose form is visible too).
  const dialogs = [...document.querySelectorAll<HTMLElement>("[role=dialog]")].filter((d) => d.checkVisibility());
  const scope: ParentNode = dialogs.at(-1) ?? document;
  return [...scope.querySelectorAll<T>(selector)].find((el) => el.checkVisibility()) ?? null;
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

export function KeyboardShortcuts({ base, groups }: { base: string; groups: NavGroup[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const { confirm } = useFeedback();
  const items = useMemo(() => groups.flatMap((g) => g.items).filter((i) => i.shortcut), [groups]);

  useEffect(() => {
    // Warm up every shortcut target so the jump is instant.
    for (const item of items) router.prefetch(`${base}/${item.path}`);
  }, [router, base, items]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key.toLowerCase() === "s") {
        e.preventDefault(); // never open the browser's "Save page" dialog
        const form = visible<HTMLFormElement>("form[data-save-shortcut]");
        if (!form) return;
        const saveNew = e.shiftKey ? form.querySelector<HTMLButtonElement>("button[data-save-new]") : null;
        form.requestSubmit(saveNew ?? undefined);
        return;
      }

      // Leave without saving? Asked before any shortcut moves away from a form being edited.
      const go = (target: string) => {
        if (!visible("form[data-dirty='true']")) return router.push(target);
        void confirm({ title: "Leave without saving?", message: "You have unsaved changes on this page.", confirmLabel: "Leave", tone: "danger" }).then(
          (ok) => ok && router.push(target),
        );
      };
      const current = activePage(visibleNav(groups), base, pathname);

      if (ctrl && !e.shiftKey && !e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !isTyping(e.target)) {
        if (!current) return;
        const tabs = current.group.items.map((i) => `${base}/${i.path}`);
        const next = tabs[tabs.indexOf(current.href) + (e.key === "ArrowRight" ? 1 : -1)];
        e.preventDefault();
        if (next) go(next);
        return;
      }

      if (e.key.toLowerCase() === "n" && !e.shiftKey && ctrl !== e.altKey) {
        e.preventDefault(); // a browser tab may still open a new window on Ctrl+N; Alt+N always works
        // The page's own "new" (Offers → New offer); the section is looked up in the full list, where the create items are.
        const page = current?.href.slice(base.length + 1);
        const own = page
          ? (groups.find((g) => g.title === current?.group.title)?.items ?? []).filter(
              (i) => i.create && (i.path.startsWith(`${page}/`) || i.path.startsWith(`${page}?`)),
            )
          : [];
        if (own.length === 1) go(`${base}/${own[0].path}`);
        else {
          window.dispatchEvent(new Event("marine:new"));
          // Pick the first entry so ↑ / ↓ and Enter work straight away.
          setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" })), 60);
        }
        return;
      }

      const item = !ctrl && !e.altKey ? items.find((i) => matchesShortcut(i.shortcut!, e)) : undefined;
      if (item) {
        e.preventDefault();
        go(`${base}/${item.path}`);
        return;
      }

      if (e.key === "Escape") {
        if (helpOpen) setHelpOpen(false);
        else if (isTyping(e.target)) (e.target as HTMLElement).blur();
        return;
      }

      if (isTyping(e.target) || ctrl || e.altKey) return;

      if (e.key === "/") {
        const search = visible<HTMLInputElement>("[data-shortcut-search]");
        if (search) {
          e.preventDefault();
          search.focus();
          search.select();
        }
      } else if (e.key === "?") {
        e.preventDefault();
        setHelpOpen((open) => !open);
      }
    }

    // The sidebar and the user menu open this list with a "marine:shortcuts" event.
    const onOpen = () => setHelpOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("marine:shortcuts", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("marine:shortcuts", onOpen);
    };
  }, [items, groups, base, pathname, router, helpOpen, confirm]);

  return (
    <>
      {helpOpen && (
        <div className="mo-fade fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setHelpOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
            className="mo-in max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-surface shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-5 py-3.5">
              <h2 id="shortcuts-title" className="text-[15px] font-semibold text-foreground">
                Keyboard shortcuts
              </h2>
              <button type="button" onClick={() => setHelpOpen(false)} className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-foreground" aria-label="Close">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="grid gap-x-8 gap-y-5 px-5 py-4 md:grid-cols-2">
              {[...(items.length > 0 ? [{ title: "Go to", keys: items.map((i) => [i.shortcut!, i.label] as [string, string]) }] : []), ...SECTIONS].map((section) => (
                <section key={section.title}>
                  <h3 className="text-[12px] font-medium text-muted">{section.title}</h3>
                  <ul className="mt-1.5 divide-y divide-border">
                    {section.keys.map(([keys, label]) => (
                      <li key={keys + label} className="flex items-center justify-between gap-4 py-2 text-[13px] text-foreground">
                        {label}
                        <Kbd className="shrink-0 whitespace-nowrap text-xs">{keys}</Kbd>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
