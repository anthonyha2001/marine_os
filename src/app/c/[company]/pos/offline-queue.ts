"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { syncOfflineSale } from "@/lib/actions/pos";
import type { ReceiptSale } from "@/lib/receipt-html";

// Offline till, stage B (D-066). After Shopify POS offline mode (sales kept on the device and sent
// when the connection is back, with a count of waiting sales) and Odoo POS (orders queued in the
// browser and synced later). A sale made offline gets a temporary number (OFF-<till>-0001) and keeps
// it on the receipt; the server gives it the real POS number when it arrives.
// Kept in this browser only. Never removed on sign-out: an unsent sale is money already taken.

export type OfflinePayload = {
  lines: { productId: string; quantity: number; unitPriceHT: number }[];
  discountPct: number;
  customerId: string | null;
  customerName?: string;
  customerTaxNumber?: string;
  paidUsd: number;
  paidLbp: number;
  paidCard: number;
  changeCurrency: "USD" | "LBP";
  rate: number;
};

export type QueuedSale = {
  offlineId: string;
  offlineNumber: string;
  offlineAt: string;
  userId: string;
  userName: string;
  shiftId: string;
  totalTTC: number;
  payload: OfflinePayload;
  /** What the till printed, so the receipt can be printed again before the sale is sent. */
  receipt: Omit<ReceiptSale, "createdAt"> & { createdAt: string };
  /** The server's answer when it refused the sale (it stays queued until fixed or sent). */
  error?: string;
};

const queueKey = (slug: string) => `pos:queue:${slug}`;
const listeners = new Set<() => void>();

export function readQueue(slug: string) {
  try {
    return localStorage.getItem(queueKey(slug)) ?? "[]";
  } catch {
    return "[]";
  }
}
export function parseQueue(raw: string): QueuedSale[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeQueue(slug: string, list: QueuedSale[]) {
  // Throws when the device storage is full: the caller must not tell the cashier the sale is kept.
  localStorage.setItem(queueKey(slug), JSON.stringify(list));
  listeners.forEach((l) => l());
}
function updateQueue(slug: string, change: (list: QueuedSale[]) => QueuedSale[]) {
  writeQueue(slug, change(parseQueue(readQueue(slug))));
}
export const subscribeQueue = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};

export function useQueue(slug: string) {
  const raw = useSyncExternalStore(subscribeQueue, () => readQueue(slug), () => "[]");
  return useMemo(() => parseQueue(raw), [raw]);
}

export function queueSale(slug: string, sale: QueuedSale) {
  updateQueue(slug, (list) => [...list, sale]);
}

/** A short code for this till, made once per browser, so two tills never make the same number. */
function tillCode(slug: string) {
  const key = `pos:till:${slug}`;
  let code = localStorage.getItem(key);
  if (!code) {
    code = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
    localStorage.setItem(key, code);
  }
  return code;
}

export function nextOfflineNumber(slug: string) {
  const key = `pos:offseq:${slug}`;
  const n = Number(localStorage.getItem(key) ?? 0) + 1;
  localStorage.setItem(key, String(n));
  return `OFF-${tillCode(slug)}-${String(n).padStart(4, "0")}`;
}

export const newOfflineId = () => crypto.randomUUID();

/** True when the error is the connection, not an answer from the server. */
export function isNetworkError(e: unknown) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  return e instanceof TypeError || (e instanceof Error && /fetch|network|load failed/i.test(e.message));
}

export const OFFLINE_WARN_HOURS = 24;

/**
 * Sends this cashier's waiting sales, oldest first, whenever the till is online: at start, when the
 * connection comes back, and every 30 seconds while some are waiting. Sales of another cashier wait
 * for that cashier to sign in on this till, so they are recorded under the right person and shift.
 */
export function useOfflineSync(slug: string, userId: string, onSent: (sale: QueuedSale, number: string) => void) {
  const queue = useQueue(slug);
  const mine = queue.filter((s) => s.userId === userId);
  const busy = useRef(false);
  const sent = useRef(onSent);
  useEffect(() => {
    sent.current = onSent;
  });
  const waiting = mine.length;

  useEffect(() => {
    if (!waiting) return;
    const run = async () => {
      if (busy.current || !navigator.onLine) return;
      busy.current = true;
      try {
        for (const sale of parseQueue(readQueue(slug)).filter((s) => s.userId === userId)) {
          let res: Awaited<ReturnType<typeof syncOfflineSale>>;
          try {
            res = await syncOfflineSale(slug, { ...sale.payload, offlineId: sale.offlineId, offlineNumber: sale.offlineNumber, offlineAt: sale.offlineAt, shiftId: sale.shiftId });
          } catch {
            return; // Still offline: try again later.
          }
          if (res.saleId && res.number) {
            updateQueue(slug, (list) => list.filter((s) => s.offlineId !== sale.offlineId));
            sent.current(sale, res.number);
          } else {
            updateQueue(slug, (list) => list.map((s) => (s.offlineId === sale.offlineId ? { ...s, error: res.error ?? "The sale couldn't be sent." } : s)));
          }
        }
      } finally {
        busy.current = false;
      }
    };
    run();
    window.addEventListener("online", run);
    const timer = setInterval(run, 30_000);
    return () => {
      window.removeEventListener("online", run);
      clearInterval(timer);
    };
  }, [slug, userId, waiting]);

  return { mine, others: queue.filter((s) => s.userId !== userId) };
}
