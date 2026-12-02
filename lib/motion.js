// Motion helpers shared by every component. Pair with motion.css.

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;

// A hand never moves in a straight line: a point on a path from `from` to `to`, bowed sideways, more on longer moves.
// e is progress 0..1 (ease it yourself).
export function arc(from, to, e) {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
  const bow = Math.min(46, len * 0.12) * Math.sin(Math.PI * e);
  return { x: lerp(from.x, to.x, e) - (dy / len) * bow, y: lerp(from.y, to.y, e) + (dx / len) * bow };
}

// The knob's drop: stretches while it slides, then squishes at the edge (CNTR's owner reference; TYPR's real knob uses the same shape).
export const DROP = [
  { transform: 'scale(1, 1)', easing: 'ease-out' },
  { transform: 'scale(1.55, 0.8)', offset: 0.3, easing: 'ease-in-out' },
  { transform: 'scale(0.82, 1.14)', offset: 0.6, easing: 'ease-in-out' },
  { transform: 'scale(1.04, 0.98)', offset: 0.8, easing: 'ease-out' },
  { transform: 'scale(1, 1)' },
];
export function playDrop(el, ms = 340) {
  if (!el || prefersReducedMotion()) return;
  el.animate(DROP, { duration: ms });
}

// Entrances: adds class "m-intro" to <html> for a moment so .m-rise / .m-fade elements play once. Skipped under reduced motion.
export function introOnce(ms = 1400, root = document.documentElement) {
  if (prefersReducedMotion()) return;
  root.classList.add('m-intro');
  setTimeout(() => root.classList.remove('m-intro'), ms);
}
