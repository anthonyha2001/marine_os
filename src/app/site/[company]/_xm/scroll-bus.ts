import type Lenis from "lenis";
import type { VirtualScrollData } from "lenis";

// The site's one smooth-scroll instance (made in motion.tsx) and the scenes that want to steer it.
// A "gate" sees every wheel / touch move before Lenis does; returning false means the gate handled it.

type Gate = (d: VirtualScrollData) => boolean;
let current: Lenis | null = null;
const gates = new Set<Gate>();

export function setLenis(l: Lenis | null) {
  current = l;
  if (l) window.dispatchEvent(new Event("cx:lenis"));
}

/** Runs fn with the Lenis instance now, or as soon as it exists. Returns an undo. */
export function withLenis(fn: (l: Lenis) => void | (() => void)) {
  let undo: void | (() => void);
  if (current) undo = fn(current);
  const late = () => current && (undo = fn(current));
  if (!current) window.addEventListener("cx:lenis", late, { once: true });
  return () => {
    window.removeEventListener("cx:lenis", late);
    if (undo) undo();
  };
}

export const runGates = (d: VirtualScrollData) => {
  for (const g of gates) if (!g(d)) return false;
  return true;
};

// starts at once and settles softly (an ease-in made the first moment feel stuck)
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * One gesture, one step: while the page is inside a scene that has stops (a photo strip, a gallery),
 * each wheel notch, trackpad flick or finger swipe glides to the next or previous stop and settles there.
 * Past the first or last stop the page scrolls on as usual. `stops` returns scroll positions, low to high.
 */
export function stepScroll(lenis: Lenis, stops: () => number[], { duration = 0.9, enterPastFirst = false } = {}) {
  let busy = false;
  let lastT = 0;
  let lastAbs = 0;
  let touchUsed = false;
  let touchAcc = 0;
  let settle = 0;

  const go = (y: number) => {
    busy = true;
    lenis.scrollTo(y, { duration, easing: ease, lock: true, force: true, onComplete: () => (busy = false) });
  };

  // Lenis skips an event its gate refuses without cancelling it, so the browser would scroll the page
  // natively under the glide (the stutter): cancel what this gate takes
  const take = (d: VirtualScrollData) => {
    if (d.event.cancelable) d.event.preventDefault();
    return false;
  };

  const gate: Gate = (d) => {
    const dy = d.deltaY;
    if (!dy) return true;
    const isTouch = d.event.type.startsWith("touch");
    // a trackpad keeps sending a fading tail after one flick: watch it even during a glide, so only a new push counts
    const now = performance.now();
    const fresh = isTouch || now - lastT > 180 || Math.abs(dy) > lastAbs * 1.6 + 4;
    if (!isTouch) {
      lastT = now;
      lastAbs = Math.abs(dy);
    }
    const p = stops();
    if (p.length < 2) return true;
    const y = lenis.scroll;
    const dir = dy > 0 ? 1 : -1;
    const near = innerHeight * 0.5;
    const first = p[0];
    const last = p[p.length - 1];
    const inside = y > first - 2 && y < last + 2;
    const before = dir > 0 && y <= first - 2 && y > first - near;
    const after = dir < 0 && y >= last + 2 && y < last + near;
    if (!inside && !before && !after) return true;
    if (busy) return take(d);

    if (isTouch) {
      if (touchUsed) return take(d);
      touchAcc += dy;
      if (Math.abs(touchAcc) < 12) return take(d);
    } else if (!fresh) return take(d);

    let target: number | undefined;
    // a scene whose first stop is only a waiting state (a closed window) opens on the scroll that reaches it
    if (before) target = enterPastFirst ? p[1] : first;
    else if (after) target = last;
    else target = dir > 0 ? p.find((v) => v > y + 2) : [...p].reverse().find((v) => v < y - 2);
    if (target === undefined) return true; // past the last stop: carry on down (or up) the page
    if (isTouch) touchUsed = true;
    go(target);
    return take(d);
  };

  // a scroll that stops between two stops (scrollbar, keys, a long fling into the scene) carries on to the
  // next stop in the direction it was going, so a scene never rests half played or springs back
  let lastDir = 1;
  const onScroll = () => {
    window.clearTimeout(settle);
    if (busy) return;
    if (lenis.direction) lastDir = lenis.direction;
    settle = window.setTimeout(() => {
      const p = stops();
      const y = lenis.scroll;
      if (busy || p.length < 2 || y < p[0] - 2 || y > p[p.length - 1] + 2) return;
      if (p.some((v) => Math.abs(v - y) <= 2)) return;
      const target = lastDir > 0 ? p.find((v) => v > y) : [...p].reverse().find((v) => v < y);
      if (target !== undefined) go(target);
    }, 140);
  };
  const onTouchStart = () => {
    touchUsed = false;
    touchAcc = 0;
  };

  gates.add(gate);
  const offScroll = lenis.on("scroll", onScroll);
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  return () => {
    gates.delete(gate);
    offScroll();
    window.removeEventListener("touchstart", onTouchStart);
    window.clearTimeout(settle);
  };
}
