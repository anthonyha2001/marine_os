"use client";

import { Minus, Plus, RotateCcw, UserRound } from "lucide-react";
import { hourSteps, type BoatSearch, type SearchBoat } from "@/lib/rental-search";
import { rentalUsd } from "@/lib/rentals";
import { DatePick } from "./date-pick";

// The search bar above the boats (D-101): a day, guests, the price per hour, the kind of boat and an order, like the
// boat-rental apps (Samboat, Click&Boat, Docklyne). Its small motions come from the sea: a sonar ping on the count
// when the results change, a buoy for the price handle, people popping in as guests are added.

const MAX_GUESTS = 30;
export const emptySearch: BoatSearch = { day: "", guests: 0, maxHour: null, kind: null, order: "suggested" };

type Props = {
  boats: SearchBoat[];
  search: BoatSearch;
  setSearch: (s: BoatSearch) => void;
  shown: number;
  tomorrow: string;
  isOpen: (day: string) => boolean;
  /** D-103: boats saved on this device, and whether only they are shown */
  saved?: { count: number; only: boolean; setOnly: (v: boolean) => void };
};

export function BoatSearchBar({ boats, search, setSearch, shown, tomorrow, isOpen, saved }: Props) {
  const set = (p: Partial<BoatSearch>) => setSearch({ ...search, ...p });
  const steps = hourSteps(boats);
  const kinds = [...new Set(boats.map((b) => b.kind).filter((k): k is string => !!k))];
  const most = Math.min(MAX_GUESTS, Math.max(0, ...boats.map((b) => b.guests ?? 0)) || MAX_GUESTS);
  const guests = search.guests ?? 0;
  const active = !!search.day || guests > 0 || search.maxHour != null || !!search.kind || (search.order ?? "suggested") !== "suggested";
  // A new key each time the result changes replays the ping.
  const ping = `${search.day}|${guests}|${search.maxHour}|${search.kind}|${saved?.only}|${shown}`;
  return (
    <div className="rn-search" role="search" aria-label="Find a boat">
      <div className="rn-search__row">
        <div className="rn-search__f">
          <DatePick label="Day" value={search.day ?? ""} onChange={(day) => set({ day })} min={tomorrow} placeholder="Any day" clearable dayState={(d) => (isOpen(d) ? undefined : "closed")} />
        </div>

        <div className="rn-search__f">
          <span id="rn-guests">Guests</span>
          <div className="rn-step" role="group" aria-labelledby="rn-guests">
            <button type="button" onClick={() => set({ guests: Math.max(0, guests - 1) })} disabled={guests === 0} aria-label="One guest less">
              <Minus aria-hidden />
            </button>
            <output aria-live="polite">{guests ? guests : "Any"}</output>
            <button type="button" onClick={() => set({ guests: Math.min(most, guests + 1) })} disabled={guests >= most} aria-label="One guest more">
              <Plus aria-hidden />
            </button>
          </div>
          <span className="rn-people" aria-hidden="true">
            {Array.from({ length: Math.min(guests, 10) }, (_, i) => (
              <UserRound key={i} />
            ))}
          </span>
        </div>

        {steps.length > 0 && (
          <label className="rn-search__f rn-search__f--price">
            <span>
              Price per hour <b>{search.maxHour != null ? `up to ${rentalUsd(search.maxHour)}` : "any"}</b>
            </span>
            <input
              type="range"
              className="rn-buoy"
              style={{ "--fill": `${((search.maxHour == null ? steps.length : Math.max(0, steps.indexOf(search.maxHour))) / steps.length) * 100}%` } as React.CSSProperties}
              min={0}
              max={steps.length}
              step={1}
              value={search.maxHour == null ? steps.length : Math.max(0, steps.indexOf(search.maxHour))}
              onChange={(e) => {
                const i = Number(e.target.value);
                set({ maxHour: i >= steps.length ? null : steps[i] });
              }}
              aria-valuetext={search.maxHour != null ? `up to ${rentalUsd(search.maxHour)} an hour` : "any price"}
            />
          </label>
        )}

        <label className="rn-search__f">
          <span>Order</span>
          <select value={search.order ?? "suggested"} onChange={(e) => set({ order: e.target.value as BoatSearch["order"] })}>
            <option value="suggested">Suggested</option>
            <option value="price">Lowest day price</option>
            {steps.length > 0 && <option value="hourPrice">Lowest hour price</option>}
            <option value="guests">Most guests</option>
          </select>
        </label>
      </div>

      {kinds.length > 1 && (
        <div className="rn-chips" role="group" aria-label="Kind of boat">
          {[null, ...kinds].map((k) => (
            <button key={k ?? "all"} type="button" aria-pressed={search.kind === k} onClick={() => set({ kind: k })} className="rn-chip">
              {k ?? "All boats"}
            </button>
          ))}
        </div>
      )}

      <div className="rn-search__foot">
        <p className="rn-count" aria-live="polite">
          <span key={ping} className="rn-sonar" aria-hidden="true" />
          {shown} {shown === 1 ? "boat" : "boats"}
          {search.day ? " free that day" : ""}
          {saved?.only ? ", saved" : ""}
        </p>
        {saved && (saved.count > 0 || saved.only) && (
          <button type="button" className="rn-chip rn-chip--saved" aria-pressed={saved.only} onClick={() => saved.setOnly(!saved.only)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.7 3.6 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.6 3.2 4.3 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" />
            </svg>
            Saved ({saved.count})
          </button>
        )}
        {(active || saved?.only) && (
          <button
            type="button"
            className="rn-reset"
            onClick={() => {
              setSearch(emptySearch);
              saved?.setOnly(false);
            }}
          >
            <RotateCcw aria-hidden /> Clear
          </button>
        )}
      </div>
    </div>
  );
}
