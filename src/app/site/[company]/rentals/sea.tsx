import { compass, roughDay, seaState, skyKind, skyWord, windWord, type SeaDay } from "@/lib/sea";

// The sea forecast (D-105), on a boat's page and with a trip in the app. Only the numbers Open-Meteo gives, in plain
// words; a rough day is marked, nothing is advised. Small motions from the sea: the sun's rays turn, the wave line
// rolls, the wind arrow sways when it blows hard. All still with reduced motion.

const wd = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const dm = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const at = (s: string) => new Date(`${s}T00:00:00Z`);
const r1 = (n: number) => (Math.round(n * 10) / 10).toString();

function Sky({ code }: { code: number | null }) {
  const k = skyKind(code);
  if (!k) return null;
  return (
    <svg className={`sea-sky sea-sky--${k}`} viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      {(k === "sun" || k === "part") && (
        <g className="sea-sun">
          <circle cx={k === "sun" ? 16 : 12} cy={k === "sun" ? 16 : 12} r="5.5" fill="#f5b301" />
          <g stroke="#f5b301" strokeWidth="1.8" strokeLinecap="round" className="sea-rays" style={{ transformOrigin: k === "sun" ? "16px 16px" : "12px 12px" }}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1={k === "sun" ? 16 : 12} y1={k === "sun" ? 6 : 2.5} x2={k === "sun" ? 16 : 12} y2={k === "sun" ? 8.5 : 4.5} transform={`rotate(${a} ${k === "sun" ? 16 : 12} ${k === "sun" ? 16 : 12})`} />
            ))}
          </g>
        </g>
      )}
      {k !== "sun" && <path d="M9 24h15a5 5 0 0 0 0-10 7 7 0 0 0-13.4-1.6A5.5 5.5 0 0 0 9 24z" fill={k === "part" ? "#e2e8f0" : "#94a3b8"} />}
      {k === "rain" && (
        <g stroke="#3b82f6" strokeWidth="1.6" strokeLinecap="round" className="sea-rain">
          <line x1="12" y1="26" x2="11" y2="29" />
          <line x1="17" y1="26" x2="16" y2="29" />
          <line x1="22" y1="26" x2="21" y2="29" />
        </g>
      )}
      {k === "storm" && <path d="M17 23l-3 5h3l-2 4 5-6h-3l2-3z" fill="#f59e0b" />}
    </svg>
  );
}

/** Where the wind blows to: the arrow points downwind, as on a weather map. */
function Wind({ dir, strong }: { dir: number | null; strong: boolean }) {
  if (dir == null) return null;
  return (
    <svg className={`sea-wind ${strong ? "is-strong" : ""}`} viewBox="-8 -8 16 16" width="16" height="16" aria-hidden="true" style={{ transform: `rotate(${dir + 180}deg)` }}>
      <path d="M0-6l4 8-4-2-4 2z" fill="currentColor" />
    </svg>
  );
}

export function SeaWeek({ days, pick }: { days: SeaDay[]; pick?: string }) {
  return (
    <div className="sea">
      <ol className="sea-days">
        {days.map((d) => {
          const rough = roughDay(d);
          const sea = seaState(d.waveMax);
          const label = [
            long.format(at(d.date)),
            skyWord(d.code),
            d.tempMax != null && `${Math.round(d.tempMax)}°C`,
            d.windMax != null && `wind ${Math.round(d.windMax)} knots${compass(d.windDir) ? ` from the ${compass(d.windDir)}` : ""}${d.gustMax != null ? `, gusts ${Math.round(d.gustMax)}` : ""}`,
            d.waveMax != null && `waves up to ${r1(d.waveMax)} m, ${sea}`,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <li key={d.date} className={`sea-day ${rough ? "is-rough" : ""} ${pick === d.date ? "is-pick" : ""}`} aria-label={label}>
              <span className="sea-day__name" aria-hidden="true">
                {wd.format(at(d.date))}
                <small>{dm.format(at(d.date))}</small>
              </span>
              <Sky code={d.code} />
              {d.tempMax != null && (
                <span className="sea-day__temp" aria-hidden="true">
                  {Math.round(d.tempMax)}°
                </span>
              )}
              {d.windMax != null && (
                <span className="sea-day__wind" aria-hidden="true">
                  <Wind dir={d.windDir} strong={rough} />
                  {Math.round(d.windMax)} kn
                  {d.gustMax != null && <small>gusts {Math.round(d.gustMax)}</small>}
                </span>
              )}
              {d.waveMax != null && (
                <span className="sea-day__wave" aria-hidden="true">
                  <svg viewBox="0 0 24 8" width="24" height="8" className="sea-wave">
                    <path d="M0 5q3-4 6 0t6 0 6 0 6 0 6 0" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  {r1(d.waveMax)} m<small>{sea}</small>
                </span>
              )}
              {rough && (
                <span className="sea-day__flag" aria-hidden="true">
                  Rough
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <SeaCredit />
    </div>
  );
}

/** One day, with words: for a trip in the app. */
export function SeaDayCard({ d }: { d: SeaDay }) {
  const rough = roughDay(d);
  return (
    <div className={`sea-one ${rough ? "is-rough" : ""}`}>
      <Sky code={d.code} />
      <div>
        <p className="sea-one__main">
          {[skyWord(d.code), d.tempMax != null && `${Math.round(d.tempMax)}°C`].filter(Boolean).join(", ")}
        </p>
        <p className="sea-one__line">
          {d.windMax != null && (
            <>
              <Wind dir={d.windDir} strong={rough} /> Wind {Math.round(d.windMax)} knots{compass(d.windDir) ? ` from the ${compass(d.windDir)}` : ""} ({windWord(d.windMax)})
              {d.gustMax != null ? `, gusts ${Math.round(d.gustMax)}` : ""}
            </>
          )}
        </p>
        {d.waveMax != null && (
          <p className="sea-one__line">
            Waves up to {r1(d.waveMax)} m ({seaState(d.waveMax)})
          </p>
        )}
        {rough && <p className="sea-one__flag">A rough day is forecast. Questions about your trip? Message us from the app.</p>}
      </div>
      <SeaCredit />
    </div>
  );
}

function SeaCredit() {
  return (
    <p className="sea-credit">
      Forecast by{" "}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo.com
      </a>
      , updated every hour. It can change.
    </p>
  );
}
