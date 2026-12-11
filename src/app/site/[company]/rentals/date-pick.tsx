"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

// A day picker in the site's own style (D-102), in place of the browser's date field: a button with the chosen day
// opens a month. Days before the first allowed one and closed days are greyed out; days the boat is already booked
// are struck through. The chosen day drops in with the app's ring. On a phone the month opens as a sheet from the
// bottom, so it never runs off the screen. The value is a plain yyyy-mm-dd, sent with the form under `name`.

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const asDate = (s: string) => new Date(`${s}T00:00:00Z`);

export type DayState = "closed" | "taken" | undefined;

type Props = {
  label: string;
  value: string;
  onChange: (day: string) => void;
  min: string;
  name?: string;
  placeholder?: string;
  dayState?: (day: string) => DayState;
  clearable?: boolean;
};

export function DatePick({ label, value, onChange, min, name, placeholder = "Choose a day", dayState, clearable = false }: Props) {
  const [open, setOpen] = useState(false);
  const start = asDate(value || min);
  const [view, setView] = useState({ y: start.getUTCFullYear(), m: start.getUTCMonth() });
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const show = () => {
    const d = asDate(value || min);
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
    setOpen((o) => !o);
  };
  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => iso(view.y, view.m, i + 1))];
  const canBack = iso(view.y, view.m, 1) > min.slice(0, 8) + "01";
  const move = (n: number) => setView((v) => ({ y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 }));

  return (
    <div className="rn-date" ref={box}>
      <span className="rn-date__label" id={`${id}-l`}>
        {label}
      </span>
      {name && <input type="hidden" name={name} value={value} />}
      <div className="rn-date__field">
        <button type="button" className={`rn-date__btn${value ? " has-value" : ""}`} aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${id}-l ${id}-v`} onClick={show}>
          <CalendarDays aria-hidden />
          <span id={`${id}-v`}>{value ? longDay.format(asDate(value)) : placeholder}</span>
        </button>
        {clearable && value && (
          <button type="button" className="rn-date__clear" onClick={() => onChange("")} aria-label={`Clear ${label.toLowerCase()}`}>
            <X aria-hidden />
          </button>
        )}
      </div>
      {open && (
        <div className="rn-cal" role="dialog" aria-label={label}>
          <div className="rn-cal__head">
            <button type="button" onClick={() => move(-1)} disabled={!canBack} aria-label="Previous month">
              <ChevronLeft aria-hidden />
            </button>
            <strong aria-live="polite">{monthName.format(first)}</strong>
            <button type="button" onClick={() => move(1)} aria-label="Next month">
              <ChevronRight aria-hidden />
            </button>
          </div>
          <div className="rn-cal__grid" role="grid">
            {WEEK.map((w) => (
              <span key={w} className="rn-cal__wk" aria-hidden="true">
                {w}
              </span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const state = d < min ? "closed" : dayState?.(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={state === "closed" || state === "taken"}
                  aria-pressed={d === value}
                  aria-label={`${fullDay.format(asDate(d))}${state === "taken" ? ", booked" : state === "closed" ? ", not available" : ""}`}
                  className={`rn-cal__day${state ? ` is-${state}` : ""}`}
                  onClick={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          {dayState && (
            <p className="rn-cal__key">
              <span>
                <i className="is-taken" /> Booked
              </span>
              <span>
                <i className="is-closed" /> Closed
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
