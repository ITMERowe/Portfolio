// Liquid part indicator, shared by every project page. The technique is CNTR's tab pill (dev branch, src/style.css):
// the pill is positioned by its two edges, each edge transitions on a spring curve, the edge facing the new
// position leaves first and the other follows 70 ms later, so the pill stretches across the gap; it thins while
// stretched and swells on landing. All CSS: this file only sets the edges, the direction and replays the squash.
//
//   const ind = createIndicator(document.getElementById('dots'), { count: 4, onSelect: (i) => goTo(i) });
//   ind.set(1.3);   // any number; the pill moves when the nearest part changes
//
// Colours come from CSS (`.dots` in shared.css, driven by --dots-color).

const DOT = 8;   // an inactive dot
const LONG = 30; // the active dot rests as an 8 x 30 pill
const GAP = 14;  // the gap between any two neighbours, always: the others are pushed along to make room

export function createIndicator(nav, { count, onSelect, label = (i) => `Go to part ${i + 1}` }) {
  nav.textContent = '';
  const total = LONG + (count - 1) * (DOT + GAP) + GAP; // fixed: the layout never changes size, only who is long
  nav.style.height = `${total}px`;
  const buttons = Array.from({ length: count }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', label(i));
    b.addEventListener('click', () => onSelect(i));
    nav.append(b);
    return b;
  });
  const pill = document.createElement('i');
  pill.className = 'pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.append(pill);

  // Lay the column out for a given active part: every item is DOT tall except the active one, with GAP between all of them.
  function layout(active) {
    let y = GAP / 2, pillTop = 0;
    buttons.forEach((b, k) => {
      const h = k === active ? LONG : DOT;
      if (k === active) pillTop = y;
      b.style.setProperty('--t', `${(y - GAP / 2).toFixed(1)}px`); // the button also covers half of each gap, for an easy hit
      b.style.setProperty('--h', `${h + GAP}px`);
      y += h + GAP;
    });
    nav.style.setProperty('--top', `${pillTop.toFixed(1)}px`);
    nav.style.setProperty('--bottom', `${(total - pillTop - LONG).toFixed(1)}px`);
  }

  let active = -1, flip = 0;
  function set(f, jump = false) {
    const next = Math.min(count - 1, Math.max(0, Math.round(f)));
    if (next === active) return;
    const from = active;
    active = next;
    buttons.forEach((b, k) => b.toggleAttribute('aria-current', k === next));
    nav.dataset.dir = from < 0 || jump ? '' : next > from ? 'down' : 'up';
    layout(next);
    if (from >= 0 && !jump) { flip ^= 1; nav.dataset.squash = flip ? 'a' : 'b'; } // a new name replays the keyframes
    if (!nav.classList.contains('ready')) requestAnimationFrame(() => nav.classList.add('ready')); // no slide on first paint
  }
  set(0, true);
  return { set };
}
