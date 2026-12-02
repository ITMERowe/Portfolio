// A liquid pill that sits behind the items of a list or a segmented control and moves to the selected one.
// Same technique as the page indicator (CNTR's tab pill): the pill is placed by its two edges, each edge springs, the edge facing
// the new item leaves first and the other 70 ms later, so it stretches across the gap, thins, then swells on landing. CSS does the motion.
//
//   const pill = createLiquidPill(host, { axis: 'x', items: () => buttons });   // host is position:relative; items sit above it. axis 'xy' for wrapping rows
//   pill.set(2);        // move to item 2
//   pill.refresh();     // after items change or the host resizes (re-places without animating)
//
// Colours and shape by variable: --lq-pill (fill), --lq-radius (default 999px). See liquid.css.

export function createLiquidPill(host, { axis = 'y', items }) { // axis: 'x', 'y', or 'xy' (items that wrap onto several rows)
  host.classList.add('lq-host');
  host.dataset.axis = axis;
  const pill = document.createElement('i');
  pill.className = 'lq-pill';
  pill.setAttribute('aria-hidden', 'true');
  host.prepend(pill);

  let active = -1, flip = 0;
  // Edge offsets of item i inside the host's padding box (scrolling hosts included)
  function edges(i) {
    const el = items()[i];
    if (!el) return null;
    const hr = host.getBoundingClientRect(), r = el.getBoundingClientRect();
    const top = r.top - hr.top + host.scrollTop, left = r.left - hr.left + host.scrollLeft;
    const bottom = host.scrollHeight - (top + r.height), right = host.scrollWidth - (left + r.width);
    if (axis === 'y') return { a: top, b: bottom };
    if (axis === 'x') return { a: left, b: right };
    return { a: left, b: right, c: top, d: bottom };
  }
  function place(i, jump) {
    const e = edges(i);
    if (!e) return;
    const from = active;
    active = i;
    host.dataset.dir = from < 0 || jump ? '' : i > from ? 'fwd' : 'back';
    host.style.setProperty('--a', `${e.a.toFixed(1)}px`);
    host.style.setProperty('--b', `${e.b.toFixed(1)}px`);
    if (e.c !== undefined) { host.style.setProperty('--c', `${e.c.toFixed(1)}px`); host.style.setProperty('--d', `${e.d.toFixed(1)}px`); }
    if (from >= 0 && !jump && from !== i) { flip ^= 1; host.dataset.squash = flip ? 'a' : 'b'; } // a new name replays the keyframes
    if (!host.classList.contains('ready')) requestAnimationFrame(() => host.classList.add('ready')); // no slide on first paint
  }
  return {
    set: (i) => place(i, false),
    refresh: () => { if (active >= 0) place(active, true); },
    get active() { return active; },
  };
}
