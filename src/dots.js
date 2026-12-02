// Part indicator and the page's one-gesture-one-part stepping.
// Rests are where each slide holds: the card lands (0, .34), the diagram is fully open (.705), the close (1).
import { createStepper, easeInOutSine, createIndicator } from '../lib/index.js';

const root = document.documentElement;
const panels = [...document.querySelectorAll('.panel')];
const dots = document.getElementById('dots');
const STOPS = [0, 0.34, 0.705, 1];
const gl = root.classList.contains('gl');

// A fall plays over the whole move: 0.9 s plus 2 s per unit of scroll position (about 1.5 s for a fall, 2.2 s at most)
const step = gl ? createStepper({ stops: STOPS, duration: (dp) => Math.min(2200, 900 + 2000 * dp), ease: easeInOutSine, onStart: (i) => ind.set(i) }) : null;

const ind = createIndicator(dots, {
  count: panels.length,
  onSelect: (i) => {
    if (step) step.goTo(i);
    else scrollTo({ top: panels[i].offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  },
});

// scroll position -> fractional part index (the drop travels with the card)
function fractional(p) {
  if (p <= STOPS[0]) return 0;
  for (let i = 0; i < STOPS.length - 1; i++) if (p <= STOPS[i + 1]) return i + (p - STOPS[i]) / (STOPS[i + 1] - STOPS[i]);
  return STOPS.length - 1;
}

function update() {
  let f;
  if (gl) {
    const max = root.scrollHeight - root.clientHeight;
    f = fractional(max > 0 ? scrollY / max : 0);
  } else {
    const i = panels.reduce((best, el, k) => (Math.abs(el.offsetTop - scrollY) < Math.abs(panels[best].offsetTop - scrollY) ? k : best), 0);
    f = i;
  }
  root.dataset.part = Math.round(f);
  if (!(step && step.moving)) ind.set(f); // while a move plays the drop already sits on its destination
}
addEventListener('scroll', update, { passive: true });
addEventListener('resize', update);
update();
