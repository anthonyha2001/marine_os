"use client";

import { useState } from "react";
import { pitchAdvice } from "@/lib/propeller-guide";

// How to read a propeller (D-097): general facts, as Mercury Marine, West Marine, BoatUS and boating magazines
// publish them; nothing here is a product specification. Pick a part to see it on the drawing.

const PARTS = [
  { key: "size", title: "The size: 14 x 19", text: "Two numbers are stamped on the hub. The first is the diameter, the width of the circle the blade tips draw. The second is the pitch. A 14 x 19 propeller is 14 inches across with a 19 inch pitch." },
  { key: "pitch", title: "Pitch", text: "How far the propeller would move forward in one turn if it slid through the water like a screw through wood. More pitch: fewer engine revolutions and more speed at the top, less push from a standstill. Less pitch: the opposite." },
  { key: "blades", title: "Blades", text: "Most planing boats run three blades: a good balance of speed, grip and smoothness. Four or five blades hold the water better in turns, rough sea and with heavy loads, usually for a little top speed." },
  { key: "rotation", title: "Rotation", text: "Seen from behind the boat, a right-hand propeller turns clockwise to go forward, a left-hand one anticlockwise. Twin engines often turn opposite ways so the boat runs straight. The wrong hand pushes backwards." },
  { key: "material", title: "Material", text: "Aluminium is light and the cheapest to replace. Stainless steel is stronger and thinner, so it often gives more speed, but it passes a hard knock on to the gearbox. Bronze and nibral (nickel, bronze and aluminium) are used on inboard and larger boats." },
  { key: "grip", title: "Cavitation and ventilation", text: "Two different problems. Cavitation is water boiling at the very low pressure behind the blade; it eats pits into the metal. Ventilation is air or exhaust sucked into the blades in a tight turn, with the engine trimmed too high or mounted too high: the engine races and the boat slows." },
] as const;

type Key = (typeof PARTS)[number]["key"];

export function PropellerGuide({ calculator }: { calculator: boolean }) {
  const [on, setOn] = useState<Key>("size");
  const part = PARTS.find((p) => p.key === on)!;
  return (
    <div className="pg">
      <div className="pg__grid">
        <div className="pg__draw" data-on={on} aria-hidden="true">
          <Drawing />
        </div>
        <div>
          <div className="pg__parts" role="tablist" aria-label="Parts of a propeller">
            {PARTS.map((p) => (
              <button key={p.key} type="button" role="tab" aria-selected={p.key === on} aria-controls="pg-panel" id={`pg-${p.key}`} onClick={() => setOn(p.key)} className="er-chip">
                {p.title.split(":")[0]}
              </button>
            ))}
          </div>
          <div id="pg-panel" role="tabpanel" aria-labelledby={`pg-${on}`} className="pg__panel" key={on}>
            <h3>{part.title}</h3>
            <p>{part.text}</p>
          </div>
        </div>
      </div>
      {calculator && <PitchCheck />}
      <p className="pg__src">
        Sources: Mercury Marine, West Marine, BoatUS, Boating Magazine. General guidance; your engine&apos;s manual comes first.
      </p>
    </div>
  );
}

function Drawing() {
  return (
    <svg viewBox="0 0 400 440" className="pg__svg">
      <circle className="pg__dia" cx="200" cy="200" r="168" />
      <g className="pg__dia-line">
        <line x1="32" y1="372" x2="368" y2="372" />
        <text x="200" y="392" textAnchor="middle">diameter</text>
      </g>
      <g className="pg__prop">
        {[0, 120, 240].map((a) => (
          <path key={a} className="pg__blade" transform={`rotate(${a} 200 200)`} d="M200 200 C 168 150, 150 70, 196 34 C 238 52, 250 128, 214 196 Z" />
        ))}
        <circle className="pg__hub" cx="200" cy="200" r="34" />
        <text className="pg__stamp" x="200" y="205" textAnchor="middle">14 x 19</text>
      </g>
      <g className="pg__turn">
        <path d="M 330 110 A 160 160 0 0 1 350 210" />
        <path d="M 342 198 L 350 214 L 360 200" />
      </g>
      <g className="pg__pitch">
        <path d="M 40 404 C 100 384, 140 424, 200 404 S 300 384, 360 404" />
        <text x="200" y="436" textAnchor="middle">one turn = the pitch, forward</text>
      </g>
      <g className="pg__bubbles">
        {[[262, 110], [276, 128], [256, 140], [120, 250], [136, 262]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 2 ? 4 : 6} style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
      </g>
    </svg>
  );
}

function PitchCheck() {
  const [v, setV] = useState({ low: "", high: "", now: "" });
  const [asked, setAsked] = useState(false);
  const r = pitchAdvice(Number(v.low), Number(v.high), Number(v.now));
  const field = (k: keyof typeof v, label: string, hint: string) => (
    <label className="pg__field">
      <span>{label}</span>
      <input inputMode="numeric" pattern="[0-9]*" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) })} placeholder={hint} />
    </label>
  );
  return (
    <form
      className="pg__check"
      onSubmit={(e) => {
        e.preventDefault();
        setAsked(true);
      }}
    >
      <h3>Is your pitch right?</h3>
      <p className="pg__lead">Run the boat at full throttle with a normal load and read the engine speed. Compare it with the full-throttle range in the engine&apos;s manual.</p>
      <div className="pg__fields">
        {field("low", "Range in the manual: from", "5000")}
        {field("high", "to (RPM)", "6000")}
        {field("now", "Your boat at full throttle", "4600")}
      </div>
      <button type="submit" className="er-chip pg__go">
        Check
      </button>
      {asked && (
        <p className={`pg__answer pg__answer--${r.kind}`} role="status">
          {r.kind === "invalid" && r.reason}
          {r.kind === "ok" && "Your engine reaches its range: the pitch suits the way you use the boat."}
          {r.kind === "lower" && `The engine is ${r.gap} RPM short. A propeller with about ${r.from === r.to ? r.from : `${r.from} to ${r.to}`} inch${r.to > 1 ? "es" : ""} less pitch should bring it into range.`}
          {r.kind === "raise" && `The engine turns ${r.gap} RPM too fast. A propeller with about ${r.from === r.to ? r.from : `${r.from} to ${r.to}`} inch${r.to > 1 ? "es" : ""} more pitch should bring it into range.`}
          {(r.kind === "lower" || r.kind === "raise") && " This is a rule of thumb; hull, load and engine height change it, so we confirm on the water."}
        </p>
      )}
    </form>
  );
}
