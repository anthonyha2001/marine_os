"use client";

import { createContext, useContext, useEffect, useState } from "react";

/*
 * Select rows of a list: the checkbox in each row (and "all" in the header), or click the row:
 * click = this row, Ctrl+click = add or remove one, Shift+click = a range, Ctrl+A = all,
 * Esc = none. Double-click still opens a row. The list's action bar reads the selection here.
 */

type Selection = {
  selected: string[];
  ids: string[];
  pick: (id: string, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => void;
  toggle: (id: string, shift?: boolean) => void;
  setAll: (on: boolean) => void;
  clear: () => void;
};

const SelectionContext = createContext<Selection | null>(null);

export const useRowSelection = () => useContext(SelectionContext);

function isTyping(el: Element | null) {
  return !!el && ((el as HTMLElement).isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** `ids` are the rows in the order shown (for Shift+click ranges and Ctrl+A). */
export function RowSelection({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  // Rows that left the list (search, filter) leave the selection too.
  const shown = selected.filter((id) => ids.includes(id));

  const pick: Selection["pick"] = (id, e) => {
    if (e.shiftKey && anchor && ids.includes(anchor)) {
      const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)].sort((x, y) => x - y);
      const range = ids.slice(a, b + 1);
      setSelected((s) => [...new Set([...(e.ctrlKey || e.metaKey ? s : []), ...range])]);
      return;
    }
    setAnchor(id);
    if (e.ctrlKey || e.metaKey) setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    else setSelected((s) => (s.length === 1 && s[0] === id ? [] : [id]));
  };
  const clear = () => setSelected([]);
  // Checkbox: adds or removes one row; Shift extends from the last one ticked.
  const toggle = (id: string, shift = false) => {
    if (shift && anchor && ids.includes(anchor)) {
      const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)].sort((x, y) => x - y);
      setSelected((s) => [...new Set([...s, ...ids.slice(a, b + 1)])]);
    } else setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setAnchor(id);
  };
  const setAll = (on: boolean) => setSelected(on ? ids : []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(document.activeElement) || document.querySelector("[role=dialog]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelected(ids);
      } else if (e.key === "Escape") setSelected([]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ids]);

  return <SelectionContext.Provider value={{ selected: shown, ids, pick, toggle, setAll, clear }}>{children}</SelectionContext.Provider>;
}

const box = "size-4 cursor-pointer rounded-[4px] border-border-strong accent-[var(--brand)]";

/** The checkbox at the start of a selectable row. */
export function SelectBox({ id, label }: { id: string; label: string }) {
  const s = useRowSelection();
  if (!s) return null;
  return (
    <input
      type="checkbox"
      className={box}
      checked={s.selected.includes(id)}
      onChange={() => {}}
      onClick={(e) => {
        e.stopPropagation();
        s.toggle(id, e.shiftKey);
      }}
      aria-label={`Select ${label}`}
    />
  );
}

/** "Select all on this page" in the header; shows a dash when only some are ticked. */
export function SelectAllBox({ label = "Select all on this page" }: { label?: string }) {
  const s = useRowSelection();
  if (!s || s.ids.length === 0) return null;
  const all = s.selected.length === s.ids.length;
  const some = s.selected.length > 0 && !all;
  return (
    <input
      type="checkbox"
      className={box}
      checked={all}
      ref={(el) => {
        if (el) el.indeterminate = some;
      }}
      onChange={() => s.setAll(!all)}
      aria-label={label}
    />
  );
}
