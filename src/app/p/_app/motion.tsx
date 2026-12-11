// The customer app's small marine pictures that move (D-090). Their motion is in ../app.css.

/** The propeller, Eliche Radice's own subject: it turns while the app waits. */
export function Propeller({ size = 44 }: { size?: number }) {
  return (
    <svg className="mo-prop" viewBox="-44 -44 88 88" width={size} height={size} aria-hidden="true">
      {[0, 120, 240].map((a) => (
        <path key={a} d="M0 0C14-11 34-15 41-5C37 6 14 7 0 0Z" transform={`rotate(${a})`} fill="#c9a24a" />
      ))}
      <circle r="7" fill="#0a1929" />
    </svg>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="mo-loading" role="status">
      <Propeller />
      <span>{label}…</span>
    </div>
  );
}

/** An empty list: a boat at anchor, rocking three times. */
export function Anchored({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mo-anchored flex flex-col items-center gap-3 px-4 py-10 text-center">
      <svg viewBox="-70 -40 140 100" width="140" height="100" aria-hidden="true">
        <path d="M-70 18q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0V60H-70Z" fill="#dbe7f3" />
        <g className="mo-anchored__boat">
          <path d="M-34 4H34L24 18H-26Z" fill="#0a1929" />
          <path d="M-10 4V-26L18 4Z" fill="#c9a24a" />
        </g>
        <path d="M20 18L34 48" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M28 50h12M34 44v10" stroke="#94a3b8" strokeWidth="2" />
      </svg>
      <p className="text-sm text-muted">{children}</p>
      {action}
    </div>
  );
}
