"use client";

import { useState } from "react";
import { Monitor, Moon, Rows3, Rows4, Sun } from "lucide-react";
import { prefs, usePrefs, type Density, type Theme } from "@/lib/shell/prefs";
import { START_COOKIE } from "@/lib/navigation";
import { useFeedback } from "@/components/feedback";
import { cardClass, inputClass } from "@/components/ui";

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Same as this device", icon: Monitor },
];
const DENSITIES: { value: Density; label: string; hint: string; icon: typeof Rows3 }[] = [
  { value: "comfortable", label: "Comfortable", hint: "Taller rows, easier to tap", icon: Rows3 },
  { value: "compact", label: "Compact", hint: "More rows on the screen", icon: Rows4 },
];

function Choice<T extends string>({ name, value, current, onPick, children }: { name: string; value: T; current: T; onPick: (v: T) => void; children: React.ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${current === value ? "border-brand bg-brand-soft/40" : "border-border hover:bg-surface-2"}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onPick(value)} className="size-4 accent-brand" />
      {children}
    </label>
  );
}

export function PreferencesForm({ pages, start, admin }: { pages: { group: string; label: string; path: string }[]; start: string; admin: boolean }) {
  const { theme, density } = usePrefs();
  const [startPage, setStartPage] = useState(start);
  const { toast } = useFeedback();
  const groups = [...new Set(pages.map((p) => p.group))];

  const saveStart = (path: string) => {
    setStartPage(path);
    document.cookie = path ? `${START_COOKIE}=${encodeURIComponent(path)}; path=/; max-age=31536000; samesite=lax` : `${START_COOKIE}=; path=/; max-age=0; samesite=lax`;
    toast.success(path ? "Start page saved. It opens the next time you sign in." : "You'll start on the dashboard.");
  };

  return (
    <div className="space-y-5">
      <section className={`${cardClass} p-5`}>
        <h2 className="text-[15px] font-semibold text-foreground">Appearance</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {THEMES.map((t) => (
            <Choice key={t.value} name="theme" value={t.value} current={theme} onPick={(v) => prefs.setTheme(v)}>
              <t.icon className="size-4 text-muted" aria-hidden /> {t.label}
            </Choice>
          ))}
        </div>
      </section>

      <section className={`${cardClass} p-5`}>
        <h2 className="text-[15px] font-semibold text-foreground">Lists and tables</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {DENSITIES.map((d) => (
            <Choice key={d.value} name="density" value={d.value} current={density} onPick={(v) => prefs.setDensity(v)}>
              <d.icon className="size-4 text-muted" aria-hidden />
              <span>
                {d.label}
                <span className="block text-xs text-muted">{d.hint}</span>
              </span>
            </Choice>
          ))}
        </div>
      </section>

      <section className={`${cardClass} p-5`}>
        <h2 className="text-[15px] font-semibold text-foreground">Start page</h2>
        {admin ? (
          <p className="mt-2 text-sm text-muted">Admins choose the company after signing in, so they always start on the company list.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">The page that opens after you sign in.</p>
            <select value={startPage} onChange={(e) => saveStart(e.target.value)} aria-label="Start page" className={`${inputClass} mt-3 max-w-sm`}>
              <option value="">Dashboard (default)</option>
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {pages
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <option key={p.path} value={p.path}>
                        {p.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </>
        )}
      </section>

      <p className="text-xs text-subtle">These choices are saved in this browser. On another computer or phone, set them again.</p>
    </div>
  );
}
