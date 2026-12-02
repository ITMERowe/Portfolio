// A highlight cycle that a visitor can take over. Lights item 1, 2, ... count in turn; a mouse hover holds the one under the
// pointer and, when it leaves, the cycle continues from there; a tap pins one for a few seconds. Reduced motion: no cycling.
//
//   const cycle = createHighlightCycle({ count: 4,  /* or () => items.length */ isActive: () => partIsVisible, onChange: (n) => glow(n) });  // n is 1..count, or 0 for none
//   el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && cycle.hover(n));
//   el.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && cycle.unhover());
//   el.addEventListener('pointerdown',  (e) => e.pointerType === 'touch' && cycle.tap(n));
import { prefersReducedMotion } from './motion.js';

export function createHighlightCycle({ count, isActive, onChange, interval = 2400, leaveBeat = 1800, tapHold = 6000 }) {
  const size = () => (typeof count === 'function' ? count() : count); // count may change (a filtered list)
  const cycling = !prefersReducedMotion();
  let at = 0, nextAt = 0, hovering = false, was = false;
  const show = (n) => { at = n; onChange(n); };
  if (cycling) {
    setInterval(() => {
      const here = isActive();
      if (!here) { if (was) { onChange(0); hovering = false; } was = false; return; }
      const now = performance.now();
      if (!was) { was = true; show(1); nextAt = now + interval; return; }
      if (hovering || now < nextAt) return;
      show(at % Math.max(1, size()) + 1);
      nextAt = now + interval;
    }, 150);
  }
  return {
    hover(n) { hovering = true; show(n); nextAt = performance.now() + 1e9; },
    unhover() { hovering = false; if (cycling) nextAt = performance.now() + leaveBeat; else onChange(0); }, // stay on it a beat, then move on
    tap(n) { hovering = false; show(n); nextAt = performance.now() + tapHold; },
  };
}
