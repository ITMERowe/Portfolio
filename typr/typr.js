// Scroll chooses one of four parts. The demo on the cover is a browser simulation of the app's
// documented behaviour (docs/TECHNICAL.md in the TYPR repo); it never sends real keystrokes.
import { msPerChar, chars, cleanText, estimateSeconds, clampInt } from './engine.js';
import { createStepper, createIndicator, createCursor, createHighlightCycle, initSwitches, arc, lerp, clamp01, easeInOutCubic } from '../lib/index.js';

const $ = (id) => document.getElementById(id);
const panels = [...document.querySelectorAll('.panel')];
const root = document.documentElement;
const q = new URLSearchParams(location.search);
if (q.has('post')) root.classList.add('post');
if (q.has('header')) root.classList.add('header');

// One entrance on the cover, only for a real visit (not the image renders)
if (!q.has('post') && !q.has('header') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  root.classList.add('intro');
  setTimeout(() => root.classList.remove('intro'), 1400);
}

// ---- One window travels through the four parts, driven by scroll position ----
const demo = $('demo');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.createElement('div');
stage.id = 'stage';
document.body.append(stage);
const win = $('tp');
stage.append(win); // moved out of the cover so it can travel
const cursor = createCursor();
const slots = [$('tpw'), $('slot1'), $('slot2'), $('slot3')];
const THEMES = ['dark', 'dark', 'light', 'dark'];
const rootStyle = getComputedStyle(root);
const grounds = ['--brand', '--brand', '--neutral', '--accent'].map((v) => rootStyle.getPropertyValue(v).trim());
const ease = easeInOutCubic;
const rgb = (hex) => hex.replace('#', '').match(/\w\w/g).map((h) => parseInt(h, 16));

// The window rests on part i at the largest 1020x700 that fits its slot (cached; re-measured on resize)
let rects = [];
function measure() {
  rects = slots.map((s) => {
    const r = s.getBoundingClientRect();
    const k = Math.min(1, r.width / 1020, r.height / 700);
    // On a wide screen a slot can pin the window to its top and right edge, so it lines up with its neighbours
    const pin = (s.dataset.align || '').split(' ').filter(() => matchMedia('(min-aspect-ratio: 1/1)').matches);
    return {
      x: pin.includes('end') ? r.right - 1020 * k : r.left + (r.width - 1020 * k) / 2,
      y: pin.includes('top') ? r.top : r.top + (r.height - 700 * k) / 2,
      k,
    };
  });
}
function setTheme(t) { demo.dataset.theme = t; stage.dataset.theme = t; }

// The page rests at p = 0, 1/3, 2/3, 1 (step.js). Between two rests a short scripted scene plays, driven by
// the scroll position so it can be scrubbed or reversed: a cursor drags the window by its title bar,
// walks to the corner and resizes it, and (when the theme changes) clicks the app's own theme button.
const n = panels.length;
const maxScroll = () => root.scrollHeight - root.clientHeight;
const GRAB = { x: 330, y: 18 };     // empty part of the title bar, in the window's own 1020x700 space
const CORNER = { x: 1012, y: 692 };  // bottom-right resize corner
const THEME_BTN = { x: 862, y: 18 }; // the moon / sun button
const seg3 = (t, a, b) => clamp01((t - a) / (b - a));
const point = (r, rel, k) => ({ x: r.x + rel.x * k, y: r.y + rel.y * k });
const fadeOut = (t) => 1 - clamp01((t - 0.02) / 0.08); // text of the part we leave: gone by t = 0.10
const fadeIn = (t) => clamp01((t - 0.92) / 0.08);       // text of the part we reach: full by t = 1
let lastPart = -1, lastDesired = '';

function part() {
  const m = maxScroll();
  const p = m > 0 ? clamp01(scrollY / m) : 0;
  const s = p * (n - 1);
  const seg = Math.min(n - 2, Math.floor(s));
  const t = s - seg;
  const a = rects[seg], b = rects[seg + 1];
  if (!a || !b) return;
  const needTheme = THEMES[seg] !== THEMES[seg + 1];
  // timeline of one transition, in t (0..1). The theme click, when needed, comes after the resize.
  const T = needTheme
    ? { enter: 0.08, press: 0.10, drag: [0.12, 0.44], release: 0.46, walk: [0.48, 0.56], rpress: 0.58, resize: [0.60, 0.80], rrelease: 0.82, toTheme: [0.84, 0.90], click: 0.92, leave: [0.96, 1] }
    : { enter: 0.08, press: 0.10, drag: [0.12, 0.50], release: 0.52, walk: [0.54, 0.64], rpress: 0.66, resize: [0.68, 0.92], rrelease: 0.94, leave: [0.96, 1] };
  let x, y, k, ground, cur = null;
  let desired = t >= (needTheme ? T.click : 0.5) ? THEMES[seg + 1] : THEMES[seg];
  const vp = t > 0.5 ? seg + 1 : seg;
  let themeHot = false, themePressed = false;
  if (reduced) {
    ({ x, y, k } = rects[vp]); ground = grounds[vp];
  } else {
    const td = ease(seg3(t, T.drag[0], T.drag[1])), tr = ease(seg3(t, T.resize[0], T.resize[1]));
    x = lerp(a.x, b.x, td); y = lerp(a.y, b.y, td); k = lerp(a.k, b.k, tr);
    const g0 = rgb(grounds[seg]), g1 = rgb(grounds[seg + 1]), tg = ease(seg3(t, T.drag[0], T.resize[1]));
    ground = `rgb(${g0.map((c, i) => Math.round(lerp(c, g1[i], tg))).join(',')})`;
    if (t > 0 && t < 1) {
      const here = { x, y }, grabNow = point(here, GRAB, k);
      let down = false, resize = false, c;
      if (t < T.press) { // the cursor drifts in and settles on the title bar
        const from = { x: point(a, GRAB, a.k).x + 120, y: point(a, GRAB, a.k).y + 90 };
        c = arc(from, point(a, GRAB, a.k), ease(seg3(t, 0, T.enter)));
      } else if (t < T.release) { c = grabNow; down = true; }                       // dragging
      else if (t < T.walk[0]) { c = point(b, GRAB, a.k); }                          // lets go
      else if (t < T.rpress) {                                                      // walks to the corner
        c = arc(point(b, GRAB, a.k), point(b, CORNER, a.k), ease(seg3(t, T.walk[0], T.walk[1])));
        resize = t > T.walk[1] - 0.02;
      } else if (t < T.rrelease) { c = point(here, CORNER, k); resize = true; down = true; } // resizing
      else if (needTheme && t < T.click + 0.05) {                                  // goes to the theme button and presses it
        const to = point(b, THEME_BTN, b.k);
        c = t < T.toTheme[0] ? point(b, CORNER, b.k) : arc(point(b, CORNER, b.k), to, ease(seg3(t, T.toTheme[0], T.toTheme[1])));
        if (t >= T.toTheme[0]) c = arc(point(b, CORNER, b.k), to, ease(seg3(t, T.toTheme[0], T.toTheme[1])));
        themeHot = t > T.toTheme[1] - 0.02;
        themePressed = t >= T.click && t < T.click + 0.025;
        down = themePressed;
      } else { // leaves
        const from = needTheme ? point(b, THEME_BTN, b.k) : point(b, CORNER, b.k);
        const e = ease(seg3(t, T.leave[0], T.leave[1]));
        c = { x: from.x + 70 * e, y: from.y + 60 * e };
      }
      cur = { x: c.x, y: c.y, resize, down, fade: t < 0.03 ? t / 0.03 : t > 0.97 ? (1 - t) / 0.03 : 1 };
      stage.classList.toggle('drag', t >= T.press && t < T.release);
    } else stage.classList.remove('drag');
  }
  win.style.setProperty('--x', `${x.toFixed(1)}px`);
  win.style.setProperty('--y', `${y.toFixed(1)}px`);
  win.style.setProperty('--wk', k.toFixed(4));
  root.style.setProperty('--ground', ground);
  const rest = t < 0.001 || t > 0.999;
  stage.classList.toggle('live', rest && vp === 0);
  if (rest || reduced) stage.classList.remove('drag');
  if (cur) cursor.show(cur.x, cur.y, cur.fade); else cursor.hide();
  $('theme').classList.toggle('hot', themeHot);
  $('theme').classList.toggle('pressed', themePressed);
  // Text follows the scroll position too, so there is never a timed flicker at a threshold
  panels.forEach((el, i) => {
    const o = reduced ? (i === vp ? 1 : 0) : i === seg ? fadeOut(t) : i === seg + 1 ? fadeIn(t) : 0;
    el.style.opacity = o;
    el.classList.toggle('on', o > 0);
    el.toggleAttribute('inert', o < 0.5);
  });
  // The forced theme follows the scene (and a user's own click in the cover stands until the scene changes it)
  if (desired !== lastDesired) { lastDesired = desired; setTheme(desired); }
  if (vp !== lastPart) {
    lastPart = vp;
    $('live').textContent = `Part ${vp + 1} of ${n}`;
    if ((t < 0.001 || t > 0.999) && !q.has('post') && !q.has('header') && location.hash !== `#p${vp + 1}`) history.replaceState(null, '', `#p${vp + 1}`);
  }
  root.classList.toggle('last', vp === n - 1);
  root.dataset.part = vp;
  if (!step.moving) ind.set(s); // while a move plays the drop already sits on its destination
}
let frame = 0;
const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; part(); }); };

// One gesture moves exactly one part; the drag-and-resize plays as the page travels (step.js)
const step = createStepper({ stops: Array.from({ length: n }, (_, i) => i / (n - 1)), duration: (dp) => Math.min(4000, 7800 * dp), ease: (t) => t, onStart: (i) => ind.set(i) });
const goTo = (i, instant) => step.goTo(i, instant ? 0 : undefined);
const ind = createIndicator($('dots'), { count: n, onSelect: goTo });
// The four parts of the app light in turn on every device. Pointing at one takes over (a mouse hovers, a finger taps);
// when the pointer leaves, the cycle carries on from the part you were on.
function setGlow(n) {
  document.querySelectorAll('[data-n]').forEach((m) => m.classList.toggle('hot', !!n && m.dataset.n === n));
  if (n) win.dataset.glow = n; else delete win.dataset.glow;
}
const cycle = createHighlightCycle({
  count: 4,
  isActive: () => root.dataset.part === '2' && panels[2].style.opacity === '1',
  onChange: (n) => setGlow(n ? String(n) : ''),
});
document.querySelectorAll('[data-n]').forEach((el) => {
  const n = +el.dataset.n;
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') cycle.hover(n); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cycle.unhover(); });
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') cycle.tap(n); });
});
const remeasure = () => { measure(); schedule(); };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', remeasure);
slots.forEach((s) => new ResizeObserver(remeasure).observe(s));
panels.forEach((p) => p.addEventListener('scroll', remeasure, { passive: true })); // the window follows a part scrolled inside itself
document.fonts.ready.then(remeasure);
addEventListener('hashchange', () => { const i = /^#p([1-4])$/.exec(location.hash); if (i) goTo(+i[1] - 1); });
measure();
{ const i = /^#p([1-4])$/.exec(location.hash); if (i) { history.scrollRestoration = 'manual'; scrollTo({ top: ((+i[1] - 1) / (n - 1)) * maxScroll(), behavior: 'auto' }); } }
part();

// ---- The demo ----
const src = $('src'), out = $('out'), cpmIn = $('cpm'), delayIn = $('delay'), jit = $('jit');
const statusEl = $('status'), statusText = statusEl.querySelector('em'), count = $('count'), ms = $('ms');
let run = null; // { timer, onBlur } while counting down or typing

// Saved texts, as tabs. Only the open tab is typed.
const SAMPLE = `sudo apt update && sudo apt install -y nginx\nsudo systemctl enable --now nginx\necho "ready" > /var/www/html/health.txt`;
const tabs = [{ name: 'Server setup', text: SAMPLE }, { name: 'Notes', text: '' }, { name: 'Text 3', text: '' }];
let cur = 0;
const DOC = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="1.8" width="9" height="12.4" rx="2" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M6 6.5h4M6 8.5h4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';

function renderTabs() {
  const box = $('tabs');
  box.textContent = '';
  tabs.forEach((t, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tab' + (i === cur ? ' on' : ''); b.setAttribute('role', 'tab');
    b.innerHTML = DOC + '<span></span>' + (i === cur && tabs.length > 1 ? '<i class="x" title="Delete this text">&#x2715;</i>' : '');
    b.querySelector('span').textContent = t.name;
    b.addEventListener('click', (e) => {
      if (run) return setStatus(e.target.classList.contains('x') ? 'Stop typing before deleting text.' : 'Stop typing before switching text tabs.', 'stop');
      if (e.target.classList.contains('x')) { tabs.splice(i, 1); cur = Math.max(0, Math.min(cur, tabs.length - 1)); }
      else { tabs[cur].text = src.value; cur = i; }
      load();
    });
    box.append(b);
  });
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'tab add'; add.innerHTML = '<svg viewBox="0 0 13 13"><path d="M6.5 1v11M1 6.5h11"/></svg>'; add.setAttribute('aria-label', 'Add a text');
  add.addEventListener('click', () => { if (run) return setStatus('Stop typing before adding text.', 'stop'); tabs[cur].text = src.value; tabs.push({ name: `Text ${tabs.length + 1}`, text: '' }); cur = tabs.length - 1; load(); });
  box.append(add);
}
function load() { src.value = tabs[cur].text; renderTabs(); refresh(); }

const settings = () => ({
  cpm: clampInt(cpmIn.value, 30, 6000, 1200),
  delay: clampInt(delayIn.value, 0, 30, 3),
  jitter: clampInt(jit.value, 0, 80, 5),
  enter: $('enter').getAttribute('aria-checked') === 'true',
});

function setStatus(text, kind = '') {
  statusEl.className = 'status ' + kind;
  statusText.textContent = text;
}

function gutter() {
  const g = $('gutter');
  if (g.hidden) return;
  g.textContent = Array.from({ length: src.value.split('\n').length }, (_, i) => i + 1).join('\n');
  g.scrollTop = src.scrollTop;
}

function refresh() {
  const { cpm, jitter } = settings();
  const n = chars(cleanText(src.value).text).length;
  ms.textContent = `${Number.isInteger(msPerChar(cpm)) ? msPerChar(cpm) : msPerChar(cpm).toFixed(1)} ms per character`;
  $('jitv').textContent = `±${jitter}%`;
  jit.style.setProperty('--p', `${(jitter / 80) * 100}%`);
  const secs = estimateSeconds(n, cpm);
  const when = secs >= 60 ? `≈${Math.round(secs / 60)} min` : `≈${secs} s`;
  const num = n.toLocaleString('en-US');
  count.textContent = run ? `${num} · ${when}` : `${num} character${n === 1 ? '' : 's'}${n ? ` · ${when}` : ''}`;
  gutter();
}

function pos() {
  const lines = out.value.split('\n');
  $('np-pos').textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
  const n = chars(out.value).length;
  $('np-chars').textContent = `${n} character${n === 1 ? '' : 's'}`;
}

[src, cpmIn, delayIn, jit].forEach((el) => el.addEventListener('input', refresh));
src.addEventListener('scroll', gutter);
src.addEventListener('input', () => { tabs[cur].text = src.value; });
initSwitches(); // the knob's liquid drop plays from a click on any .lq-switch
document.querySelectorAll('.lq-switch').forEach((b) => b.addEventListener('click', () => {
  b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true');
  if (b.id === 'ln') { $('gutter').hidden = b.getAttribute('aria-checked') !== 'true'; gutter(); }
}));
$('theme').addEventListener('click', () => setTheme(stage.dataset.theme === 'light' ? 'dark' : 'light'));
const fit = () => { const w = $('tpw').clientWidth; demo.style.setProperty('--k', Math.min(1, w / 1020).toFixed(4)); };
new ResizeObserver(() => { fit(); remeasure(); }).observe($('tpw'));
fit();
load();
busy(false);

function stop(reason, kind = 'stop') {
  if (!run) return;
  clearTimeout(run.timer);
  out.removeEventListener('blur', run.onBlur);
  run = null;
  busy(false);
  refresh();
  setStatus(reason, kind);
}

function busy(on) {
  $('tp').classList.toggle('running', on);
  $('start').disabled = on;
  $('stop').disabled = !on;
}

function start() {
  if (run) return;
  const { text, removed } = cleanText(src.value);
  const cpmN = Number(cpmIn.value), delayN = Number(delayIn.value);
  if (!(cpmN >= 30 && cpmN <= 20000)) return setStatus('Speed is 30–20,000 cpm.', 'stop');
  if (!(delayN >= 0 && delayN <= 30)) return setStatus('Start delay is 0–30 s.', 'stop');
  const { cpm, delay, jitter, enter } = settings();
  const list = chars(text);
  if (enter && list.length) list.push('\n');
  if (!list.length) return setStatus('Add text to start', 'stop');
  out.value = ''; pos();
  run = { timer: 0, onBlur: null };
  busy(true);
  refresh();
  let left = delay;

  const countdown = () => {
    if (left > 0) {
      setStatus(`${left} · switch to the target window`, 'run');
      left -= 1;
      run.timer = setTimeout(countdown, 1000);
      return;
    }
    // Like the app, remember the target once the countdown ends, and stop if it loses focus.
    if (document.activeElement !== out) return stop('TYPR is still in front. Switch to the target window, then start again.', 'stop');
    setStatus('Typing… F9 stops.', 'run');
    run.onBlur = () => stop(`Stopped at ${run.i.toLocaleString('en-US')} / ${list.length.toLocaleString('en-US')} — the target window lost focus.`, 'stop');
    out.addEventListener('blur', run.onBlur);
    type(0, performance.now());
  };

  const type = (i, deadline) => {
    if (!run) return;
    run.i = i;
    if (i >= list.length) return stop('Completed.', '');
    out.value += list[i]; // Enter and Tab are plain \n and \t in a textarea
    out.scrollTop = out.scrollHeight;
    pos();
    setStatus(`${(i + 1).toLocaleString('en-US')} / ${list.length.toLocaleString('en-US')} · F9 stops`, 'run');
    const step = msPerChar(cpm) * (1 + ((Math.random() * 2 - 1) * jitter) / 100);
    const now = performance.now();
    deadline = now - deadline > step ? now + step : deadline + step; // late: no burst to catch up
    run.timer = setTimeout(() => type(i + 1, deadline), Math.max(0, deadline - now));
  };

  countdown();
}

$('start').addEventListener('click', start);
$('stop').addEventListener('click', () => stop('Stopped.', ''));
addEventListener('keydown', (e) => {
  if (e.key === 'F8') { e.preventDefault(); start(); }
  if (e.key === 'F9') { e.preventDefault(); stop('Stopped.', ''); }
});

// Image renders show the demo frozen mid-run, on the cover only (the window is shared by every part)
if (q.has('post') || q.has('header')) {
  const list = chars(cleanText(src.value).text);
  const n = Math.round(list.length * 0.62);
  const sync = () => {
    const on = root.dataset.part === '0';
    $('tp').classList.toggle('running', on);
    $('start').disabled = on;
    out.value = on ? list.slice(0, n).join('') : '';
    pos();
    if (on) {
      setStatus(`${n} / ${list.length} · F9 stops`, 'run');
      count.textContent = `${list.length} · ≈${estimateSeconds(list.length, 1200)} s`;
    } else { setStatus('Ready'); refresh(); }
  };
  addEventListener('scroll', sync, { passive: true });
  sync();
}
remeasure();
