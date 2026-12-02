// One gesture, one part. Wheel, swipe and keys each move the page to the next or previous rest, never
// further; the page then waits for a new gesture. The scene still reads window scroll position, so
// the native scrollbar keeps working (and settles to the nearest rest when released).
//
//   const step = createStepper({ stops: [0, 1/3, 2/3, 1], duration: (dp) => 700 + 900 * dp, ease, onStart: (i) => {} });
//   step.goTo(2); step.index();
//
// Deliberate scroll-jacking: wheel and touch pans are intercepted on the page, so this is only for pages
// whose parts are fixed scenes. Inner scrollers (textareas) and Ctrl+wheel zoom are left alone.

import { clamp01, easeInOutCubic } from './motion.js';
export { easeInOutCubic, easeInOutSine } from './motion.js';

export function createStepper({ stops, duration, ease = easeInOutCubic, instant = false, onStart = () => {} }) {
  const root = document.documentElement;
  const maxY = () => root.scrollHeight - root.clientHeight;
  const posOf = () => (maxY() > 0 ? clamp01(scrollY / maxY()) : 0);
  const n = stops.length;

  let raf = 0, tweening = false, target = -1, lockUntil = 0, idleTimer = 0, pointerDown = false, touching = false;

  const nearest = () => stops.reduce((b, s, i) => (Math.abs(s - posOf()) < Math.abs(stops[b] - posOf()) ? i : b), 0);
  // the stop to move to from wherever we are, in a direction (works between rests too, e.g. after a scrollbar drag)
  const next = (dir) => {
    const p = posOf(), eps = 0.004;
    if (tweening && target >= 0) return Math.min(n - 1, Math.max(0, target + dir));
    if (dir > 0) { const i = stops.findIndex((s) => s > p + eps); return i < 0 ? n - 1 : i; }
    for (let i = n - 1; i >= 0; i--) if (stops[i] < p - eps) return i;
    return 0;
  };

  function goTo(i, ms) {
    i = Math.min(n - 1, Math.max(0, i));
    onStart(i); // lets the page react the moment a move begins, not when it ends
    cancelAnimationFrame(raf);
    const y0 = scrollY, y1 = stops[i] * maxY();
    target = i;
    const dur = instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms ?? duration(Math.abs(stops[i] - posOf()));
    if (dur <= 0 || Math.abs(y1 - y0) < 1) { scrollTo(0, y1); tweening = false; lockUntil = performance.now() + 120; return; }
    tweening = true;
    const t0 = performance.now();
    const tick = (now) => {
      const t = clamp01((now - t0) / dur);
      scrollTo(0, y0 + (y1 - y0) * ease(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else { tweening = false; lockUntil = now + 180; }
    };
    raf = requestAnimationFrame(tick);
  }
  const move = (dir) => {
    const to = next(dir);
    const here = tweening ? target : nearest();
    if (to === here && !tweening) return false;
    goTo(to);
    return true;
  };

  // A scroller inside the page (textarea, overflow box) that can still move in this direction keeps the gesture
  const innerScroller = (el, dy) => {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
    }
    return false;
  };

  // ---- Wheel: a new gesture starts after 110 ms of quiet; the momentum tail is swallowed ----
  let acc = 0, lastWheel = 0;
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.deltaY === 0 && e.deltaX !== 0 && Math.abs(e.deltaX) > 0) return; // zoom, sideways
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (innerScroller(e.target, dy)) return;
    const dir = Math.sign(dy);
    const atEnd = (dir > 0 && nearest() === n - 1 && !tweening) || (dir < 0 && nearest() === 0 && !tweening);
    if (atEnd) return; // nothing further: leave the browser alone
    e.preventDefault();
    const now = performance.now();
    const quiet = now - lastWheel > 110;
    lastWheel = now;
    if (tweening || now < lockUntil) { lockUntil = Math.max(lockUntil, now + 110); acc = 0; return; }
    if (quiet) acc = 0;
    acc += dy;
    if (Math.abs(acc) >= 24) { acc = 0; move(Math.sign(dy)); }
  }, { passive: false });

  // ---- Touch: one swipe, one part ----
  let t0 = null;
  addEventListener('touchstart', (e) => {
    touching = true;
    t0 = e.touches.length === 1 ? { y: e.touches[0].clientY, t: performance.now(), el: e.target, done: false } : null;
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!t0 || e.touches.length !== 1 || t0.done) { if (t0 && t0.done) e.preventDefault(); return; }
    const dy = t0.y - e.touches[0].clientY;
    if (innerScroller(t0.el, dy)) { t0 = null; return; }
    if (dy < 0 && root.scrollTop <= 0) { t0 = null; return; } // pulling down on the first part: the browser's pull-to-refresh
    if (e.cancelable) e.preventDefault();
    const dt = performance.now() - t0.t;
    if (Math.abs(dy) > 40 || (Math.abs(dy) > 14 && Math.abs(dy) / Math.max(dt, 1) > 0.3)) {
      t0.done = true;
      if (!tweening && performance.now() >= lockUntil) move(Math.sign(dy));
    }
  }, { passive: false });
  addEventListener('touchend', () => { touching = false; t0 = null; }, { passive: true });
  addEventListener('touchcancel', () => { touching = false; t0 = null; }, { passive: true });

  // ---- Keys ----
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const el = e.target;
    const typing = el.closest && el.closest('input, textarea, select, [contenteditable="true"]');
    if (typing) return;
    const press = el.closest && el.closest('button, a, [role="switch"]');
    let dir = 0, jump = -1;
    if (e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === 'ArrowRight') dir = 1;
    else if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') dir = -1;
    else if (e.key === ' ' && !press) dir = e.shiftKey ? -1 : 1;
    else if (e.key === 'Home') jump = 0;
    else if (e.key === 'End') jump = n - 1;
    else return;
    e.preventDefault();
    if (e.repeat) return; // a held key moves one part
    if (jump >= 0) goTo(jump); else move(dir);
  });

  // ---- Scrollbar drag, find-in-page, anything else: settle to the nearest rest when scrolling stops ----
  addEventListener('pointerdown', () => { pointerDown = true; }, true);
  addEventListener('pointerup', () => { pointerDown = false; schedule(); }, true);
  addEventListener('pointercancel', () => { pointerDown = false; }, true);
  const schedule = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (tweening || pointerDown || touching) return;
      const i = nearest();
      if (Math.abs(posOf() - stops[i]) * maxY() > 2) goTo(i, 380);
    }, 160);
  };
  addEventListener('scroll', () => { if (!tweening) schedule(); }, { passive: true });

  return { goTo, index: nearest, get moving() { return tweening; } };
}
