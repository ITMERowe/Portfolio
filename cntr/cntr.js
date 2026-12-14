// Four parts; one foldable running the real CNTR build (public/cntr/app, from the dev branch) travels between them.
// An iPhone Duo-sized book fold: it opens for parts 2 and 3. The app's own breakpoints then give the side rail and two columns.
import { createStepper, createIndicator, createLiquidPill, clamp01, lerp, easeInOutCubic, prefersReducedMotion } from '../lib/index.js';
import { seed } from './seed.js';
import { createFoldCanvas } from './fold-canvas.js';

const root = document.documentElement;
const panels = [...document.querySelectorAll('.panel')];
const slots = panels.map((p) => p.querySelector('.slot'));
const phone = document.getElementById('phone');
const app = document.getElementById('app');
const tabs = [...document.querySelectorAll('.tabs button')];
const n = panels.length;
const rootStyle = getComputedStyle(root);
const leaf = document.getElementById('leaf');
const screen = document.getElementById('screen');
const cut = document.getElementById('cut');
const ripple = document.getElementById('ripple');
// Mock geometry in its own pixels (cntr.css): open 928 x 664, closed 474, hinge at HALF
const OPEN_W = 928, SHUT_W = 474, H = 664, HALF = 464, SCREEN_HALF = 445, PERSPECTIVE = 3200;
const OPEN = [0, 1, 1, 0]; // folded or unfolded at each rest
// How the device travels between two rests: each value peaks halfway and is zero at both ends, so every rest is flat and square.
// x, y are fractions of the window; turn (about the vertical axis) and roll are degrees; grow is added scale.
const FLIGHT = [
  { x: 0, y: -0.03, turn: 16, roll: -8, grow: 0.12 },  // opening: leans in and grows
  { x: 0, y: 0, turn: 0, roll: 0, grow: 0 },        // theme change: the device holds still
  { x: 0, y: 0, turn: 26, roll: 11, grow: -0.04 }, // closing: rolls as it folds shut
];
// Phones draw the moving device on a canvas: their graphics chip drops blocks of the layered one
const canvasFold = matchMedia('(pointer: coarse)').matches ? createFoldCanvas(phone) : null;
let landing = 0;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Each part's ground while the app is dark. While the app is light, every part is on the neutral ground.
const grounds = ['--brand', '--brand', '--brand', '--accent'].map((v) => rootStyle.getPropertyValue(v).trim());

// The app reads localStorage on start, so the sample data goes in first. It is never written over a visitor's own.
try { seed(localStorage, new Date()); } catch { /* storage blocked: the app starts empty */ }
// The story starts in dark, so a light theme left by an earlier visit is reset before the app loads (not tapped away on the cover)
try {
  const settings = JSON.parse(localStorage.getItem('cntrSettings'));
  if (settings?.theme === 'light') localStorage.setItem('cntrSettings', JSON.stringify({ ...settings, theme: 'dark' }));
} catch { /* storage blocked or unreadable: the app uses its own default */ }
app.src = '../cntr/app/index.html';

// The device rests on part i at the largest size that fits that part's slot
let rects = [];
function measure() {
  rects = slots.map((slot, i) => {
    const r = slot.getBoundingClientRect();
    const k = Math.min(1, r.width / (OPEN[i] ? OPEN_W : SHUT_W), r.height / H);
    return { cx: r.left + r.width / 2, y: r.top + (r.height - H * k) / 2, k };
  });
}

// The app's own page colour, so the veil and the placeholders match its theme
function matchApp() {
  const body = app.contentDocument?.querySelector('.tile')?.ownerDocument.body;
  if (body) phone.style.setProperty('--app-bg', getComputedStyle(body).backgroundColor);
}

// u: 0 closed, 1 flat. One live screen: it rides the cover to 90 degrees while blurring into the app's colour,
// swaps to the inner size while the cover is edge-on and the colour is solid, then is revealed behind the cover and focuses.
function fold(u, a, b, e, flight) {
  const angle = Math.PI * u;
  const inner = u >= 0.5;
  const fromMiddle = Math.abs(u - 0.5) * 2;
  const flat = u > 0.999;
  const spine = 10;
  const reach = (half) => (half * Math.cos(angle) * PERSPECTIVE) / (PERSPECTIVE - half * Math.sin(angle));
  const left = HALF - Math.max(spine, -reach(HALF)); // the visible left edge, in mock pixels
  const k = lerp(a.k, b.k, e);
  const air = Math.sin(Math.PI * e);
  const wide = innerWidth > innerHeight ? 1 : 0; // upright screens have no room to travel sideways
  const x = lerp(a.cx, b.cx, e) + wide * air * flight.x * innerWidth;
  const y = lerp(a.y, b.y, e) + (H * k) / 2 + air * flight.y * innerHeight;
  // Turned and scaled about the middle of what is visible
  phone.style.transform = `translate(${x}px, ${y}px) perspective(2400px) rotateY(${air * flight.turn}deg) rotate(${air * flight.roll}deg) scale(${k * (1 + air * flight.grow)}) translate(${-(left + OPEN_W) / 2}px, ${-H / 2}px)`;
  if (u > 0.001 && !flat) matchApp();
  if (phone.classList.contains('inner') !== inner) {
    phone.classList.toggle('inner', inner);
    stillTabbar(); // the app's tab pill would otherwise stretch from the bottom bar into the side rail
    // App bug (dev, src/ui/masonry.ts): tiles keep column 2 when the screen narrows, which keeps that column alive.
    // Clearing their placement lets the app lay them out again.
    app.contentDocument?.querySelectorAll('.tile').forEach((el) => { el.style.gridColumn = el.style.gridRow = ''; });
    if (prefersReducedMotion()) screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  }
  leaf.classList.toggle('inside', inner);
  const turn = `perspective(${PERSPECTIVE}px) rotateY(${-180 * u}deg)`; // always set, so the layer is never dropped
  leaf.style.transform = turn;
  screen.style.transform = inner ? '' : turn; // '' falls back to translateZ(0) in cntr.css
  const hidden = inner && !flat ? SCREEN_HALF + reach(SCREEN_HALF) : 0; // the part of the inner screen still behind the cover
  cut.style.transform = `translate3d(${hidden}px, 0, 0)`;
  app.style.transform = `translate3d(${-hidden}px, 0, 0)`;
  const blur = 18 * (1 - smooth(0.1, 0.9, fromMiddle));
  app.style.filter = blur > 0.1 ? `blur(${blur}px)` : '';
  const set = (name, value) => phone.style.setProperty(name, value);
  set('--glare', `${50 - 45 * air * Math.sign(flight.turn)}%`); // the reflection slides as the device turns
  set('--lit', 1 - 0.3 * Math.sin(angle));
  set('--sx', (OPEN_W - left) / SHUT_W);
  set('--crease', smooth(0.92, 1, u));
  if (!canvasFold?.ready) return;
  if (u > 0.001 && !flat) {
    cancelAnimationFrame(landing); // only a new move may: a second draw at rest used to leave the canvas up for good
    phone.style.visibility = 'hidden';
    canvasFold.draw({ u, x, y, left, scale: k * (1 + air * flight.grow), roll: air * flight.roll, turn: air * flight.turn, blur: blur / 18, light: isLight(), sold: done.sold });
  } else if (phone.style.visibility) {
    phone.style.visibility = '';
    // the canvas stays on top for two more frames, while the live device paints under it
    landing = requestAnimationFrame(() => { landing = requestAnimationFrame(canvasFold.hide); });
  }
}

let last = -1;
let circle = null; // the theme circle while it plays: a swipe cuts it short

// The app's tab bar moves between bottom and side when the screen resizes; it jumps there instead of animating
let tabbarStill = 0;
function stillTabbar() {
  const doc = app.contentDocument;
  if (!doc?.head) return;
  const style = doc.getElementById('cntrPageStill') ?? doc.head.appendChild(Object.assign(doc.createElement('style'), { id: 'cntrPageStill' }));
  style.textContent = '.tabbar, .tabbar *, .tabbar::before, .tabbar *::before, .tabbar::after { transition: none !important; animation: none !important; }';
  clearTimeout(tabbarStill);
  tabbarStill = setTimeout(() => { style.textContent = ''; }, 600);
}

// ---- The page and the device share one theme ----
const neutral = rootStyle.getPropertyValue('--neutral').trim();
const isLight = () => app.contentDocument?.documentElement.dataset.theme === 'light';
function paintGround() { root.style.setProperty('--ground', root.hasAttribute('data-light') ? neutral : grounds[Math.max(0, last)]); }
function syncTheme() {
  // Part 4 is always coral. A page on the move never newly turns light: it would flash on the way past
  root.toggleAttribute('data-light', isLight() && last !== 3 && (!step.moving || root.hasAttribute('data-light')));
  paintGround();
  matchApp();
}
// The app grows its light theme out of the Settings switch in a circle. That transition is handed to the page, so one
// circle crosses the device and the page together. With reduced motion the app just switches, and the observer follows.
function followTheme() {
  const doc = app.contentDocument;
  new MutationObserver(() => { if (!root.dataset.reveal) syncTheme(); }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (!document.startViewTransition || !doc.startViewTransition) return;
  doc.startViewTransition = (update) => {
    // No circle over a moving page either: it freezes a picture of the page, and the screen strobes
    if (performance.now() < quietUntil || step.moving) { const done = Promise.resolve(update()); return { finished: done, ready: done, updateCallbackDone: done, skipTransition() {} }; }
    const sw = doc.getElementById('themeToggle').parentElement.getBoundingClientRect();
    const frame = app.getBoundingClientRect();
    const k = frame.width / app.clientWidth;
    const x = frame.left + (sw.left + sw.width / 2) * k;
    const y = frame.top + (sw.top + sw.height / 2) * k;
    root.style.setProperty('--reveal-x', `${x}px`);
    root.style.setProperty('--reveal-y', `${y}px`);
    root.style.setProperty('--reveal-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    root.dataset.reveal = isLight() ? 'shrink' : 'grow';
    const transition = circle = document.startViewTransition(async () => { await update(); syncTheme(); });
    transition.finished.finally(() => { circle = null; delete root.dataset.reveal; syncTheme(); });
    return transition;
  };
}

// ---- What the app does by itself: one sale on part 2, the light theme for part 3. Both are undone going back. ----
// The taps press the app's own controls. Scroll only says what state is wanted; they run one at a time.
const want = { sold: false, light: false };
// What an earlier visit left behind, so the sample sale never piles up
const stored = (read) => { try { return read(); } catch { return false; } };
const done = {
  sold: stored(() => localStorage.getItem('cntrPage.sold') === '1'),
  light: false,
};
const pending = () => want.sold !== done.sold || want.light !== done.light;
let busy = false;
let quietUntil = 0; // until then a theme switch plays no circle (the app starts it after its knob moves)
let reachedSale = false;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Returns false when `still` stopped being true before the tap landed
async function tap(selector, still = () => true) {
  const el = app.contentDocument.querySelector(selector);
  if (!el) return;
  if (!prefersReducedMotion()) {
    const r = (el.closest('.switch') || el).getBoundingClientRect();
    ripple.style.left = `${r.left + r.width / 2}px`;
    ripple.style.top = `${r.top + r.height / 2}px`;
    ripple.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 0.8, offset: 0.35 }, { opacity: 0, scale: 1.5 }], { duration: 520, easing: 'ease-out' });
    await wait(180);
  }
  if (!still()) return false;
  el.click();
  return true;
}

async function goTab(id) {
  if (app.contentDocument.querySelector('.screen.active')?.id === id) return;
  await tap(`.tabbar .tab[data-tab="${id}"]`);
  markTab(id);
  await wait(450);
}

// Leaving part 3: back to dark at once and unseen (the fold blurs the screen), no tab trips, no circle over the page
function quietDark() {
  if (!done.light || want.light || !app.contentDocument?.querySelector('.tile')) return;
  quietUntil = performance.now() + 1500;
  const t = app.contentDocument.getElementById('themeToggle');
  if (t && !t.checked) t.click(); // checked = dark
  // The app waits for its knob before changing colour, which would show after the fold lands. Change it now, under the blur
  app.contentDocument.documentElement.dataset.theme = 'dark';
  done.light = false;
  matchApp();
}
async function act() {
  quietDark();
  if (busy || !pending() || !app.contentDocument?.querySelector('.tile')) return; // not loaded: the load handler calls again
  busy = true;
  do await wait(500); while (step.moving); // never tap mid-fold; states only passed through are skipped
  while (pending()) {
    while (step.moving) await wait(200);
    quietDark();
    if (want.light !== done.light) {
      const light = want.light;
      await goTab('settingsScreen');
      const still = () => want.light === light && !step.moving;
      // Swiped on meanwhile: leave the theme alone and put the app back on Sell
      if (!still() || (app.contentDocument.getElementById('themeToggle')?.checked === light && !await tap('#themeToggle', still))) { // checked = dark
        await goTab('salesScreen');
        continue;
      }
      done.light = light;
      await wait(1100); // the knob, then the app's own circle
      matchApp();
      await goTab('salesScreen');
    } else {
      const sold = want.sold;
      await goTab('salesScreen');
      await tap(`.tile[data-product="Sticker"] [data-payment="Cash"][data-action="${sold ? 'plus' : 'minus'}"]`);
      done.sold = sold;
      stored(() => localStorage.setItem('cntrPage.sold', sold ? '1' : '0'));
      await wait(700);
    }
  }
  busy = false;
}
function draw() {
  const max = root.scrollHeight - root.clientHeight;
  const s = (max > 0 ? clamp01(scrollY / max) : 0) * (n - 1);
  const seg = Math.min(n - 2, Math.floor(s));
  const t = s - seg;
  const part = Math.round(s);
  const reduced = prefersReducedMotion();
  const e = reduced ? Math.round(t) : easeInOutCubic(t);
  const a = rects[seg], b = rects[seg + 1];
  fold(lerp(OPEN[seg], OPEN[seg + 1], e), a, b, e, FLIGHT[seg]);
  // A sale kept from an earlier visit stays until this visit has been to part 2, so the cover never undoes it on load
  reachedSale ||= s > 0.97;
  want.sold = reachedSale ? s > 0.97 : done.sold;
  want.light = s > 1.5 && s < 2.5; // back to dark on the way to the close
  act();
  panels.forEach((el, i) => {
    const o = reduced ? +(i === part) : clamp01(1 - Math.abs(s - i) * 4);
    el.style.opacity = o;
    el.classList.toggle('on', o > 0);
    el.toggleAttribute('inert', o < 0.5);
  });
  if (part !== last) {
    last = part;
    root.dataset.part = part;
    syncTheme();
    document.getElementById('live').textContent = `Part ${part + 1} of ${n}`;
    if (location.hash !== `#p${part + 1}`) history.replaceState(null, '', `#p${part + 1}`);
  }
  if (!step.moving) ind.set(s);
}

const step = createStepper({ stops: panels.map((_, i) => i / (n - 1)), ease: (t) => t, duration: (dp) => Math.min(1800, 500 + 1900 * dp), onStart: (i) => { circle?.skipTransition(); ind.set(i); } });
const ind = createIndicator(document.getElementById('dots'), { count: n, onSelect: (i) => step.goTo(i) });

// Part 3: each button opens that screen by pressing the app's own tab
tabs.forEach((b) => b.addEventListener('click', () => {
  app.contentDocument?.querySelector(`.tabbar .tab[data-tab="${b.dataset.tab}"]`)?.click();
  markTab(b.dataset.tab);
}));
function markTab(id) {
  tabs.forEach((o) => o.setAttribute('aria-pressed', o.dataset.tab === id));
  // Phones show only the tab names; the chosen tab's description sits under the row
  const b = tabs.find((o) => o.dataset.tab === id);
  if (b) document.getElementById('tab-desc').textContent = b.lastChild.textContent;
  if (b) tabPill.set(tabs.indexOf(b));
}
const tabPill = createLiquidPill(document.querySelector('.tabs'), { axis: 'xy', items: () => tabs }); // shown on phones only (cntr.css)
new ResizeObserver(() => tabPill.refresh()).observe(document.querySelector('.tabs'));
markTab(tabs[0].dataset.tab);
// The app renders after its load event, so wait for a tile before the first action (deep links to part 2 or 3)
app.addEventListener('load', () => {
  followTheme();
  const ready = setInterval(() => { if (app.contentDocument.querySelector('.tile')) { clearInterval(ready); matchApp(); act(); } }, 100);
  setTimeout(() => clearInterval(ready), 10_000);
});

const jump = (instant) => { const m = /^#p([1-4])$/.exec(location.hash); if (m) step.goTo(m[1] - 1, instant ? 0 : undefined); };
const remeasure = () => { measure(); draw(); };
addEventListener('scroll', draw, { passive: true });
addEventListener('resize', remeasure);
addEventListener('hashchange', () => jump());
document.fonts.ready.then(remeasure);
const deepLink = location.hash;
remeasure();
if (deepLink) { history.replaceState(null, '', deepLink); jump(true); }

if (!prefersReducedMotion()) {
  root.classList.add('m-intro');
  setTimeout(() => root.classList.remove('m-intro'), 1400);
}
