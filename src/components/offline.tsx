"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { WifiOff } from "lucide-react";
import { useFeedback } from "@/components/feedback";

// Offline, stage A (reading). After Odoo's offline mode (a visible "working offline" state, for short
// outages) and Shopify POS (what works offline is spelled out): pages opened while online stay
// readable from this device; nothing is sent while offline, and the app says so instead of failing.

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

// The time stamped by the service worker into a saved copy (none on a live page).
const SAVED = 'meta[name="marine-saved-at"]';
const savedListeners = new Set<() => void>();
const subscribeSaved = (cb: () => void) => {
  savedListeners.add(cb);
  return () => savedListeners.delete(cb);
};
const readSaved = () => document.querySelector(SAVED)?.getAttribute("content") ?? null;
function forgetSaved() {
  document.querySelectorAll(SAVED).forEach((m) => m.remove());
  savedListeners.forEach((l) => l());
}

const clock = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Lists kept on the device for lookups when the connection drops, refreshed at most every 2 hours.
const WARM = ["customers", "vessels", "inventory", "workshop", "invoices", "offers"];
const WARM_EVERY = 2 * 3600_000;
const warmKey = (slug: string) => `marineos:warmed:${slug}`;

/** Banner, form guard and background saving of key lists. Lives in the staff app shell. */
export function OfflineStatus({ companySlug }: { companySlug: string }) {
  const online = useOnline();
  const { toast } = useFeedback();
  const savedAt = useSyncExternalStore(subscribeSaved, readSaved, () => null);
  const [loadedAt] = useState(() => new Date());
  // Once online, moving to another page loads it live: the "saved copy" stamp no longer applies.
  const pathname = usePathname();
  const firstPath = useRef(pathname);
  useEffect(() => {
    if (pathname !== firstPath.current && navigator.onLine) forgetSaved();
  }, [pathname]);

  // Nothing is sent while offline: stop form submissions before they start and say why.
  useEffect(() => {
    const onSubmit = (e: Event) => {
      if (navigator.onLine) return;
      // The till keeps its sales on the device while offline (stage B).
      if (e.target instanceof HTMLElement && e.target.closest("[data-offline-ok]")) return;
      e.preventDefault();
      e.stopPropagation();
      toast.error("You're offline. Nothing was sent: try again when the connection is back.");
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, [toast]);

  // Save the key lists in the background while online.
  useEffect(() => {
    if (!online || !("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    try {
      if (Date.now() - Number(localStorage.getItem(warmKey(companySlug)) ?? 0) < WARM_EVERY) return;
    } catch {
      return;
    }
    // The time is written when the saving starts, so a cancelled timer doesn't block the next try.
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(warmKey(companySlug), String(Date.now()));
      } catch {}
      for (const page of WARM) fetch(`/c/${companySlug}/${page}`, { headers: { "X-Marine-Warm": "1" }, credentials: "same-origin" }).catch(() => {});
    }, 5000);
    return () => clearTimeout(timer);
  }, [online, companySlug]);

  if (online && !savedAt) return null;
  const atTill = /\/pos$/.test(pathname);
  const when = savedAt ? clock.format(new Date(savedAt)) : clock.format(loadedAt);
  return (
    <div role="status" className={`sticky top-12 z-20 flex items-center gap-2 border-b px-4 py-1.5 text-[12.5px] ${online ? "border-blue-200 bg-blue-50 text-blue-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      {online ? (
        <span>
          Back online. This is the copy saved at {when}.{" "}
          <button type="button" onClick={() => location.reload()} className="font-medium underline">
            Load the latest
          </button>
        </span>
      ) : (
        <span>
          <span className="font-medium">Offline.</span> {atTill
            ? "Keep selling: sales are kept on this till and sent when the connection is back."
            : <>{savedAt ? `Showing the copy saved on this device at ${when}.` : `Showing this page as it was at ${when}.`} Changes can&apos;t be sent until the connection is back.</>}
        </span>
      )}
    </div>
  );
}

/** On the sign-in page: remove pages and till data kept on this device (sign-out or session ended).
 *  Sales made offline (pos:queue:*) stay: they are money already taken and go out at the next sign-in. */
export function ClearOfflineData() {
  useEffect(() => {
    navigator.serviceWorker?.controller?.postMessage("clear-offline-data");
    if ("caches" in window) caches.delete("marineos-pages-v1").catch(() => {});
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith("pos:held:") || key.startsWith("marineos:warmed:")) localStorage.removeItem(key);
    } catch {}
  }, []);
  return null;
}
