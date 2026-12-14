// Home: one screen in two halves. Left: the person and the project types. Right: the projects as a draggable 3D arc of cards,
// the selected one in front. Built on the library: liquid pill (types), motion.
import { createLiquidPill, introOnce, prefersReducedMotion, clamp01 } from '../lib/index.js';
import { paintCard, edge, CW, CH } from './card.js';
import { gridLayout } from '../work/layout.js';
import { fitGrid, fillGrid } from '../work/grid.js';
import { projects, profile, TYPES } from './projects.js';

const $ = (id) => document.getElementById(id);
const reduced = prefersReducedMotion();
const arriving = document.documentElement.classList.contains('arriving');
if (!arriving) introOnce(1400); // when arriving, the entrance waits for the reveal

// ---------------- Content ----------------
$('name').textContent = profile.name;
// The statement: its words come up one after another, once
$('statement').innerHTML = profile.statement.split(' ').map((w, i) => `<span style="--w:${i}">${w}</span>`).join(' ');
$('bio').textContent = profile.bio;
$('stack').innerHTML = profile.stack.map((t) => `<li>${t}</li>`).join('');
if (import.meta.env?.DEV && profile.placeholders?.length) console.warn('Home: placeholder values still to replace:', profile.placeholders.join(' | '));
$('links').innerHTML = profile.links.map((l) => `<a class="btn" href="${l.href}" rel="noopener">${l.label}</a>`).join('');

const published = projects.filter((p) => p.published);
const typesPresent = Object.keys(TYPES).filter((t) => published.some((p) => p.type === t));
const options = ['all', ...typesPresent];
// Stat cards, from the real data. The numbers roll up once, like the type counts.
const stats = [
  { n: published.filter((p) => p.featured).length, unit: '+', label: 'Projects', note: 'On this page' },
  { n: profile.stack.length, unit: '', label: 'Tools', note: 'In the stack' },
  { n: typesPresent.length, unit: '', label: 'Disciplines', note: typesPresent.map((t) => TYPES[t]).join(' and ') },
];
// The Projects row links to the full grid; the other rows are plain facts.
$('stats').innerHTML = stats.map((s, i) => `<${i ? 'div' : 'a href="../work/"'} class="stat" data-i="${i}"><div class="stat-n"><b data-to="${s.n}">${reduced ? s.n : 0}</b>${s.unit ? `<i>${s.unit}</i>` : ''}</div><strong>${s.label}</strong><span>${s.note}</span>${i === 0 ? '<img class="stat-img" alt="" aria-hidden="true">' : ''}<em class="stat-go" aria-hidden="true">&rarr;</em></${i ? 'div' : 'a'}>`).join('');
// Hover: the row fills, the number re-rolls, the first row pops up the selected project's picture
const roll = (b) => { const to = +b.dataset.to, t0 = performance.now(); const f = (now) => { const t = clamp01((now - t0) / 600); b.textContent = Math.round(to * (1 - (1 - t) ** 3)); if (t < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
$('stats').addEventListener('pointerover', (e) => { const row = e.target.closest('.stat'); if (!row || row.contains(e.relatedTarget)) return; if (row.dataset.i === '0') row.querySelector('.stat-img').src = visible()[current]?.hero || ''; if (!reduced) roll(row.querySelector('b')); });
let filter = 'all';
let current = 0;
const visible = () => published.filter((p) => p.featured && (filter === 'all' || p.type === filter));

// ---------------- Types (left) ----------------
const typesEl = $('types'), ring = $('ring'), tip = $('tip');
const countOf = (t) => published.filter((p) => p.featured && (t === 'all' || p.type === t)).length;
typesEl.innerHTML = options.map((t) => `<button type="button" class="type" data-t="${t}" aria-pressed="${t === filter}"><span>${t === 'all' ? 'All' : TYPES[t]}</span><b data-to="${countOf(t)}">${reduced ? countOf(t) : 0}</b></button>`).join('');
const typePill = createLiquidPill(typesEl, { axis: 'x', items: () => [...typesEl.querySelectorAll('.type')] });

// The counts roll up once
if (!reduced) [...typesEl.querySelectorAll('b'), ...$('stats').querySelectorAll('b')].forEach((b, k) => {
  const to = +b.dataset.to, t0 = performance.now() + 250 + k * 90;
  const frame = (now) => { const t = clamp01((now - t0) / 700); b.textContent = Math.round(to * (1 - (1 - t) ** 3)); if (t < 1) requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
});

// ---------------- The card ring (right): cards bend around a vertical ring that turns by itself ----------------
let createRing = null, ringApi = null, pinTimer = 0, cardsReady = null; // createRing arrives after the text is on screen
const hold = (ms) => { clearTimeout(pinTimer); if (ms) pinTimer = setTimeout(() => ringApi?.release(), ms); };
const pinProject = (i, ms) => { select(i, { spinTo: false }); ringApi?.pinTo(i); hold(ms); }; // ms = 0: until released

// Empty slots in the ring: numbered placeholder cards, until there are real projects to put there
const RING_SLOTS = 12;
function paintPlaceholder(k) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'), ground = '#d4d3cf', dark = false;
  g.beginPath(); g.roundRect(0, 0, CW, CH, 64); g.clip();
  g.fillStyle = ground; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = dark ? 'rgba(243,240,233,.35)' : 'rgba(16,32,61,.3)'; g.lineWidth = 4; g.setLineDash([18, 18]); g.beginPath(); g.roundRect(52, 52, CW - 104, CH - 104, 36); g.stroke();
  g.fillStyle = dark ? '#f3f0e9' : '#10203d'; g.textBaseline = 'alphabetic';
  g.font = "190px 'Bebas Neue', Impact, sans-serif"; g.fillText('COMING SOON', 84, CH - 150);
  g.font = "900 40px 'Red Hat Display', sans-serif"; g.fillText('Placeholder, project ' + String(visible().length + k + 1).padStart(2, '0'), 84, CH - 90);
  edge(g);
  return c;
}
// The first call builds the ring; later ones (a filter change) swap the cards on the same ring, animated (ring.setCards)
function renderCards() {
  if (!createRing) return; // not loaded yet: the first build takes whatever filter is current
  const painted = visible().map((p) => paintCard(p, () => ringApi?.touch(visible().indexOf(p))));
  cardsReady = Promise.all(painted.map((c) => c.ready));
  const real = painted.map((c) => c.canvas);
  const total = Math.max(RING_SLOTS, real.length);
  const cards = [...real, ...Array.from({ length: total - real.length }, (_, k) => paintPlaceholder(k))];
  if (ringApi) return ringApi.setCards(cards, real.length);
  ringApi = createRing(ring, { reduced, onFront: (i) => select(i, { spinTo: false }), occluder: () => document.querySelector('.info')?.getBoundingClientRect().right || 0 });
  ringApi.build(cards, real.length);
  if (import.meta.env?.DEV) window.__ring = ringApi; // for tests
}

function select(i, { spinTo = true } = {}) {
  const vis = visible();
  const p = vis[Math.max(0, Math.min(vis.length - 1, i))];
  if (!p) return;
  current = vis.indexOf(p);
  $('pv-title').textContent = p.title;
  $('pv-pitch').textContent = p.pitch;
}

function setFilter(t) {
  if (t === filter && ringApi) return; // the type already shown: nothing to swap
  filter = t;
  typesEl.querySelectorAll('.type').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t));
  typePill.set(options.indexOf(t));
  renderCards();
  select(0, { spinTo: false });
}
typesEl.addEventListener('click', (e) => { const b = e.target.closest('.type'); if (b) setFilter(b.dataset.t); });

// A click on a card brings it to the front; arrow keys step through when the ring has focus
// A click on a project's card opens it; Ctrl, Cmd or Shift click is left alone.
// Touch: a first tap brings the card to the front and shows its title; tapping the card that is already in front opens it. A sideways swipe turns the ring.
let swiped = false, touchX = 0, tipTimer = 0;
ring.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { swiped = false; touchX = e.clientX; } });
ring.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' || !(e.buttons & 1)) return;
  const dx = e.clientX - touchX; touchX = e.clientX;
  if (Math.abs(dx) > 0) { swiped = swiped || Math.abs(dx) > 1.5; hold(0); ringApi?.scrollBy(-dx * 2.4); }
});
function showTip(i, x, y, ms) { // a tooltip on touch, where there is no hover
  tipT.textContent = visible()[i].title; tipS.textContent = visible()[i].pitch;
  tip.style.transform = `translate3d(${Math.max(12, Math.min(innerWidth - tip.offsetWidth - 12, x - tip.offsetWidth / 2))}px, ${Math.max(12, y - tip.offsetHeight - 24)}px, 0)`;
  tip.classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => tip.classList.remove('on'), ms);
}
ring.addEventListener('click', (e) => {
  if (swiped) { swiped = false; return; }
  const i = ringApi?.pick(e) ?? -1;
  if (i < 0 || i >= ringApi.real() || e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (e.pointerType === 'touch' && i !== current) { pinProject(i, 6000); showTip(i, e.clientX, e.clientY, 2600); return; }
  pinProject(i, 6000);
  openProject(visible()[i], e.clientX, e.clientY);
});
ring.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const p = visible()[current]; if (p) { const r = ring.getBoundingClientRect(); openProject(p, r.left + r.width / 2, r.top + r.height / 2); } return; }
  const nn = visible().length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); pinProject((current + 1) % nn, 6000); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); pinProject((current - 1 + nn) % nn, 6000); }
});

// Hovering a card: the ring slows to a stop and a tooltip with the project's title and subtitle follows the pointer.
const tipT = $('tip-t'), tipS = $('tip-s');
let hoverSlot = -1;
ring.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const sl = ringApi?.pick(e) ?? -1, real = ringApi?.real() ?? 0;
  if (sl !== hoverSlot) {
    hoverSlot = sl; ringApi?.setPaused(sl >= 0);
    if (sl >= 0) { const p = visible()[sl]; tipT.textContent = sl < real ? p.title : 'Coming soon'; tipS.textContent = sl < real ? p.pitch : 'A project will go here'; }
  }
  tip.classList.toggle('on', sl >= 0);
  if (sl >= 0) {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 18, y = e.clientY + 18;
    if (x + w > innerWidth - 12) x = e.clientX - w - 18; if (y + h > innerHeight - 12) y = e.clientY - h - 18;
    tip.style.transform = `translate3d(${Math.max(12, x)}px, ${Math.max(12, y)}px, 0)`;
  }
  ring.style.cursor = sl >= 0 && sl < real ? 'pointer' : 'default';
});
// Scrolling over the ring turns it directly, either axis (a trackpad's sideways swipe too)
ring.addEventListener('wheel', (e) => {
  if (reduced || innerWidth <= innerHeight) return; // stacked layouts scroll the page as usual
  e.preventDefault();
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  hold(0); ringApi?.scrollBy((e.deltaY + e.deltaX) * k);
}, { passive: false });
ring.addEventListener('pointerleave', () => { hoverSlot = -1; tip.classList.remove('on'); ringApi?.setPaused(false); });

// Coming back through the browser cache must not leave the wipe covering the home.
addEventListener('pageshow', (e) => { if (e.persisted) $('wipe').classList.remove('go'); });

// Opening a project: its ground wipes in from the click, then the page loads
function openProject(p, x, y) {
  const wipe = $('wipe');
  wipe.style.background = p.wipe || p.ground;
  wipe.style.setProperty('--wx', `${x}px`);
  wipe.style.setProperty('--wy', `${y}px`);
  void wipe.offsetWidth; // start the circle at the tap, not slide its centre in from the middle
  wipe.classList.add('go'); // reduced motion: a short fade instead of the circle (home.css)
  setTimeout(() => { location.href = p.href; }, reduced ? 200 : 460);
}

$('stats').addEventListener('click', (e) => {
  const link = e.target.closest('a.stat');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  flyToGrid(link.href);
});

// To the full grid: the ring's own cards fly off it into the places /work/ shows them, then that page takes over.
// shortcut: on stacked (portrait) layouts the ring is only a short strip, so there is no flight; add one if phones need it.
// Both directions happen on this one page; only the address changes. `view` is the grid while it is up, `busy` while cards fly.
let view = null, busy = false;
const homeTitle = document.title;
async function flyToGrid(href) {
  if (busy || view) return;
  if (reduced || !ringApi || innerWidth <= innerHeight) { location.href = href; return; }
  busy = true;
  const { rects } = gridLayout(published.length, document.documentElement.clientWidth); // the same list and order as /work/
  const targets = visible().map((p) => rects[published.indexOf(p)]);
  // Build the grid first, unseen, so its cards are painted by the time the flying ones land.
  fitGrid();
  const el = document.createElement('div');
  el.className = 'work';
  el.innerHTML = '<header class="bar"><a class="btn back" href="../home/">&larr; Home</a></header><main><h1>All projects</h1><ul class="grid"></ul></main>';
  const grid = el.querySelector('.grid');
  grid.style.visibility = 'hidden';
  document.body.append(el);
  await Promise.race([fillGrid(grid), new Promise((done) => setTimeout(done, 800))]);
  document.body.classList.add('flying');
  tip.classList.remove('on');
  await ringApi.flyOut(targets);
  // The swap: same pictures in the same places, in one frame.
  grid.style.visibility = '';
  el.classList.add('landed');
  document.body.classList.add('landed');
  if (!history.state?.work) history.pushState({ work: true }, '', href); // already there when this came from Forward
  document.title = 'All projects';
  addEventListener('resize', fitGrid);
  // Home is a step back through history, so it and the browser's Back button do the same thing.
  el.querySelector('.back').addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.back();
  });
  el.querySelector('.back').focus({ preventScroll: true });
  view = el; busy = false;
  followHistory(); // Back may have been pressed mid-flight
}

async function flyHome() {
  if (busy || !view) return;
  busy = true;
  // shortcut: a scrolled grid jumps to its top before the cards leave; offset the flight if the grid grows past one screen.
  view.scrollTop = 0;
  view.classList.remove('landed'); view.classList.add('leaving');
  view.querySelector('.grid').style.visibility = 'hidden';
  document.body.classList.remove('landed');
  removeEventListener('resize', fitGrid);
  document.title = homeTitle;
  const back = ringApi.flyBack();
  document.body.classList.add('returning'); // the blue half slides back in as the cards go
  if (!(await back)) { location.reload(); return; }
  view.remove(); view = null;
  document.body.classList.remove('flying', 'returning');
  typePill.refresh();
  $('stats').querySelector('a').focus({ preventScroll: true });
  busy = false;
  followHistory();
}

// Back, Forward and the grid's Home button: make the screen match the history entry.
function followHistory() {
  if (history.state?.work) flyToGrid(location.href); else flyHome();
}
addEventListener('popstate', followHistory);

select(0, { spinTo: false });
const built = Promise.all([document.fonts.load("170px 'Bebas Neue'"), document.fonts.load("900 34px 'Red Hat Display'")]).catch(() => {})
  // three.js is heavy: let the text paint first, then fetch and build the ring
  .then(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))))
  .then(() => import('./ring.js')).then((m) => { createRing = m.createRing; renderCards(); });
// The reveal: once the cards are painted and on screen, the blue draws back to the info half, then fades off its text.
async function reveal() {
  await Promise.race([built.then(() => cardsReady), new Promise((done) => setTimeout(done, 3000))]);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const cover = $('cover'), info = document.querySelector('.info').getBoundingClientRect();
  const end = innerWidth > innerHeight ? `inset(0 ${innerWidth - info.right}px 0 0)` : `inset(0 0 ${innerHeight - info.bottom}px 0)`;
  await cover.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: end }], { duration: 550, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }).finished;
  introOnce(1400);
  await cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, easing: 'ease-out', fill: 'forwards' }).finished;
  document.documentElement.classList.remove('arriving');
  cover.getAnimations().forEach((a) => a.cancel());
}
if (arriving) reveal();
typePill.set(0);
const refresh = () => { typePill.refresh(); };
document.fonts.ready.then(refresh);
addEventListener('resize', refresh);
