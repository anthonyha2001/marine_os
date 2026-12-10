"use client";

// Personal settings of the workspace, kept in this browser: appearance, favourite pages, recently
// opened records and pages, the command bar's history. One small external store; no server change
// (docs/next/DECISIONS.md D-006).

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";
export type Density = "comfortable" | "compact";
export type Recent = { href: string; label: string; kind: string; at: number };
export type Prefs = {
  version: 1;
  theme: Theme;
  density: Density;
  favourites: string[]; // page paths relative to /c/[company]/, e.g. "finance/receipts"
  recent: Recent[]; // newest first, per company href
  commands: string[]; // command ids, newest first
};

const KEY = "marine.prefs.v1";
const THEME_KEY = "marine.theme"; // read before paint by app/layout.tsx
const DENSITY_KEY = "marine.density"; // read before paint by app/layout.tsx
const EMPTY: Prefs = { version: 1, theme: "system", density: "comfortable", favourites: [], recent: [], commands: [] };

let state: Prefs = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && raw.version === 1) {
      state = {
        ...EMPTY,
        favourites: Array.isArray(raw.favourites) ? raw.favourites.filter((f: unknown) => typeof f === "string").slice(0, 20) : [],
        recent: Array.isArray(raw.recent) ? raw.recent.filter((r: Recent) => typeof r?.href === "string" && typeof r.label === "string").slice(0, 30) : [],
        commands: Array.isArray(raw.commands) ? raw.commands.slice(0, 30) : [],
      };
    }
    const t = localStorage.getItem(THEME_KEY);
    state = { ...state, theme: t === "light" || t === "dark" ? t : "system", density: localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "comfortable" };
  } catch {
    state = EMPTY;
  }
}

function update(fn: (p: Prefs) => Prefs) {
  load();
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, theme: undefined, density: undefined }));
    localStorage.setItem(THEME_KEY, state.theme);
    localStorage.setItem(DENSITY_KEY, state.density);
  } catch {
    /* private mode or full storage: still works for this visit */
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    subscribe,
    () => (load(), state),
    () => EMPTY,
  );
}

/** The theme actually shown, after resolving "system". */
export function resolvedTheme(theme: Theme) {
  if (theme !== "system") return theme;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = resolvedTheme(theme);
}

export const prefs = {
  setTheme(theme: Theme) {
    update((p) => ({ ...p, theme }));
    applyTheme(theme);
  },
  setDensity(density: Density) {
    update((p) => ({ ...p, density }));
    if (density === "compact") document.documentElement.dataset.density = "compact";
    else delete document.documentElement.dataset.density;
  },
  toggleFavourite(path: string) {
    update((p) => ({ ...p, favourites: p.favourites.includes(path) ? p.favourites.filter((f) => f !== path) : [...p.favourites, path].slice(-20) }));
  },
  addRecent(r: Omit<Recent, "at">) {
    update((p) => ({ ...p, recent: [{ ...r, at: Date.now() }, ...p.recent.filter((x) => x.href !== r.href)].slice(0, 30) }));
  },
  usedCommand(id: string) {
    update((p) => ({ ...p, commands: [id, ...p.commands.filter((c) => c !== id)].slice(0, 30) }));
  },
};
