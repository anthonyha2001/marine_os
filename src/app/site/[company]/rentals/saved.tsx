"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { setSavedBoat, syncSavedBoats } from "@/lib/actions/saved-boats";

// Saved boats (D-103), the wishlist of the boat-rental apps (Airbnb's heart): kept on this device, so it works
// without an account. Signed in to the app (D-105), the list is also kept on the account and follows the customer.

const KEY = "mos-saved-boats";
const EVENT = "mos-saved-boats";
const NONE: string[] = [];
const SYNCED = "mos-saved-boats-synced";
let account: string | null = null; // the signed-in customer's app token, while a page with SavedSync is open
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
    if (account) void setSavedBoat(account, id, !now.includes(id)).catch(() => undefined); // the device keeps it either way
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

function write(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(EVENT));
}

/** D-105: signed in to the app, keep the device's saved boats and the account's the same. Renders nothing. */
export function SavedSync({ token }: { token: string }) {
  useEffect(() => {
    account = token;
    let mark = "";
    try {
      mark = localStorage.getItem(SYNCED) ?? "";
    } catch {
      return; // no storage: the account list is still kept by each heart
    }
    const me = token.slice(0, 10); // enough to know the account, the token itself stays out of storage
    let gone = false;
    syncSavedBoats(token, read(), mark !== me)
      .then((list) => {
        if (gone || !list) return;
        write(list);
        localStorage.setItem(SYNCED, me);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      account = null;
    };
  }, [token]);
  return null;
}
