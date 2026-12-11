"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";

// The customer app on the website (D-095): a phone that turns through three real screens of the app (the work on
// your boat, a boarding pass for a rental, messages), every 3.5 s. It stops on hover or focus, has a pause button,
// and stays on the first screen with reduced motion. The screens copy the app's own layout; no customer data.

const QUERY = "(prefers-reduced-motion: reduce)";
const watchMotion = (on: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener("change", on);
  return () => m.removeEventListener("change", on);
};

type Screen = { key: string; tab: string };

export function PhoneShowcase({ name, rentals }: { name: string; rentals: boolean }) {
  const screens: Screen[] = [{ key: "work", tab: "Work" }, ...(rentals ? [{ key: "trip", tab: "Trips" }] : []), { key: "messages", tab: "Messages" }];
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const still = useSyncExternalStore(watchMotion, () => matchMedia(QUERY).matches, () => true);
  const n = screens.length;
  useEffect(() => {
    if (still || paused || held) return;
    const t = setInterval(() => setAt((v) => (v + 1) % n), 3500);
    return () => clearInterval(t);
  }, [still, paused, held, n]);
  return (
    <div className="er-show" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="er-phone" aria-hidden="true">
        <div className="er-phone__glow" />
        <div className="er-phone__screen">
          <span className="er-phone__notch" />
          {screens.map((sc, i) => (
            <div key={sc.key} className={`er-phone__page${i === at ? " is-on" : ""}`}>
              {sc.key === "work" && <Work name={name} />}
              {sc.key === "trip" && <Trip name={name} />}
              {sc.key === "messages" && <Messages name={name} />}
            </div>
          ))}
          <nav className="er-phone__tabs">
            {screens.map((sc, i) => (
              <span key={sc.key} className={i === at ? "is-on" : undefined}>
                {sc.tab}
              </span>
            ))}
          </nav>
        </div>
      </div>
      <div className="er-show__ctrl">
        {screens.map((sc, i) => (
          <button key={sc.key} type="button" onClick={() => { setAt(i); setPaused(true); }} aria-pressed={i === at} className="er-show__dot">
            {sc.tab}
          </button>
        ))}
        {!still && (
          <button type="button" onClick={() => setPaused((p) => !p)} className="er-show__pause" aria-label={paused ? "Play the app tour" : "Pause the app tour"}>
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
        )}
      </div>
    </div>
  );
}

function Work({ name }: { name: string }) {
  return (
    <>
      <span className="er-phone__hi">{name}</span>
      <span className="er-phone__title">Your work</span>
      <div className="er-phone__card">
        <small>Work order</small>
        <b>Propeller repair</b>
        <ul className="er-track">
          {["Received", "Inspection & quote", "Repair & balancing", "Ready"].map((t, i) => (
            <li key={t} className={i < 2 ? "is-on" : undefined}>
              <i />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="er-phone__row">
        <div className="er-phone__tile">
          Your boats<b>Engines & history</b>
        </div>
        <div className="er-phone__tile">
          Invoices<b>Statements</b>
        </div>
      </div>
    </>
  );
}

function Trip({ name }: { name: string }) {
  return (
    <>
      <span className="er-phone__hi">{name}</span>
      <span className="er-phone__title">Your trip</span>
      <div className="er-pass">
        <div className="er-pass__top">
          <small>Boarding pass</small>
          <b>Your rental boat</b>
          <span>Date · start time · meeting point</span>
        </div>
        <div className="er-pass__cut" />
        <div className="er-pass__qr">
          {Array.from({ length: 49 }, (_, i) => (
            <i key={i} className={(i * 7 + (i % 5) * 3) % 4 === 0 || [0, 1, 7, 8, 5, 6, 12, 13, 35, 36, 42, 43].includes(i) ? "is-on" : undefined} />
          ))}
        </div>
        <span className="er-pass__note">Show it at the dock</span>
      </div>
      <div className="er-phone__row">
        <div className="er-phone__tile">
          Check in<b>Sign ahead</b>
        </div>
        <div className="er-phone__tile">
          Calendar<b>Add the trip</b>
        </div>
      </div>
    </>
  );
}

function Messages({ name }: { name: string }) {
  return (
    <>
      <span className="er-phone__hi">{name}</span>
      <span className="er-phone__title">Messages</span>
      <div className="er-chat">
        <p className="er-chat__me">Is my propeller ready?</p>
        <p className="er-chat__us">Balancing today. We tell you here as soon as it is ready.</p>
        <p className="er-chat__note">Notifications on your phone</p>
      </div>
      <div className="er-phone__row">
        <div className="er-phone__tile">
          Offers<b>Accept online</b>
        </div>
        <div className="er-phone__tile">
          Appointments<b>Book a visit</b>
        </div>
      </div>
    </>
  );
}
