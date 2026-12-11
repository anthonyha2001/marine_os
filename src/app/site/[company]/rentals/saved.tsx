"use client";

import { useState, useSyncExternalStore } from "react";

// Saved boats (D-103), the wishlist of the boat-rental apps (Airbnb's heart): kept on this device only, so it works
// without an account. The same list on the website and in the app opened in the same browser. No server, no data sent.

const KEY = "mos-saved-boats";
const EVENT = "mos-saved-boats";
const NONE: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: NONE };

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return NONE; // storage blocked (private mode on some browsers): nothing saved
  }
  if (raw === cache.raw) return cache.list;
  let list: string[] = NONE;
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    list = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 100) : NONE;
  } catch {
    list = NONE;
  }
  cache = { raw, list };
  return list;
}

function subscribe(on: () => void) {
  window.addEventListener("storage", on); // another tab
  window.addEventListener(EVENT, on); // this tab
  return () => {
    window.removeEventListener("storage", on);
    window.removeEventListener(EVENT, on);
  };
}

/** The saved boat ids, and a way to save or unsave one. False if the browser refuses to keep it. */
export function useSaved() {
  const saved = useSyncExternalStore(subscribe, read, () => NONE);
  const toggle = (id: string): boolean => {
    const now = read();
    const next = now.includes(id) ? now.filter((x) => x !== id) : [id, ...now];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return false;
    }
    window.dispatchEvent(new Event(EVENT));
    return true;
  };
  return { saved, toggle, has: (id: string) => saved.includes(id) };
}

/** The heart on a boat. Saving it pops the heart and lets a few bubbles rise, as from under the water. */
export function SaveHeart({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  const { has, toggle } = useSaved();
  const on = has(id);
  const [burst, setBurst] = useState(0); // bubbles only right after saving, not on every page load
  return (
    <button
      type="button"
      className={`rn-heart ${on ? "is-on" : ""} ${className}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from saved boats` : `Save ${name}`}
      title={on ? "Saved on this device" : "Save this boat"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (toggle(id) && !on) setBurst((n) => n + 1);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.7 3.6 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.6 3.2 4.3 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" />
      </svg>
      {on && burst > 0 && (
        <span key={burst} className="rn-heart__bubbles" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}
