// Live demos for the catalog page. Everything comes from the library; this file only wires the demos.
import { createIndicator, initSwitches, createCursor, createHighlightCycle, arc, easeInOutCubic as ease, introOnce } from './index.js';

// Page indicator
const ind = createIndicator(document.getElementById('demo-dots'), { count: 4, onSelect: (i) => ind.set(i) });
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => ind.set(+b.dataset.go)));
document.getElementById('rand').addEventListener('click', () => ind.set(Math.floor(Math.random() * 4)));

// Switches: the page toggles aria-checked, the library plays the drop
initSwitches({ toggle: true });

// Entrances replay
const replay = () => { for (const id of ['chip1', 'chip2', 'chip3']) { const el = document.getElementById(id); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } introOnce(1400); };
document.getElementById('replay').addEventListener('click', replay);
introOnce(1400);

// Cursor: a short scripted path with arc()
const cursor = createCursor();
const stage = document.getElementById('cursor-stage');
document.getElementById('run-cursor').addEventListener('click', () => {
  const r = stage.getBoundingClientRect();
  const a = { x: r.left + 60, y: r.top + r.height - 50 }, b = { x: r.left + r.width - 120, y: r.top + 50 };
  const t0 = performance.now(), ms = 1400;
  const frame = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    const c = arc(a, b, ease(t));
    cursor.show(c.x, c.y, t < 0.05 ? t / 0.05 : t > 0.95 ? (1 - t) / 0.05 : 1);
    if (t < 1) requestAnimationFrame(frame); else cursor.hide();
  };
  requestAnimationFrame(frame);
});

// Highlight cycle
const items = [...document.querySelectorAll('#cycle-list li')];
const cycle = createHighlightCycle({ count: 4, isActive: () => true, onChange: (n) => items.forEach((li) => li.classList.toggle('hot', +li.dataset.n === n)) });
items.forEach((li) => {
  const n = +li.dataset.n;
  li.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') cycle.hover(n); });
  li.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cycle.unhover(); });
  li.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') cycle.tap(n); });
});
