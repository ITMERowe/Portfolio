// A ring of cards that bends around a circle, turning about a vertical axis.
// Technique reverse-engineered from the Agenciex Framer template's hero (three.js; no copy of its code or assets):
//   - each card is a plane with 24 segments along the ring; every frame the vertices are recomputed on a circle of radius R;
//   - a card covers 96.5% of its slot's angle, so the cards form a near-continuous curved wall;
//   - the card's free dimension flares outward by TWIST * sin^2(angle), so the wall opens toward its sides;
//   - a small sine wave moves the cards along the axis (R * 0.09 * sin(2 angle + 0.6));
//   - the camera sits at 3 * R and its field of view is fitted to the ring; the whole ring is tilted toward the viewer so the far
//     side shows over the near cards, and sways a little; a soft elliptical shadow lies on the page under the near cards;
//   - it turns by itself; a second, flipped face makes the far side read correctly from inside.
import * as THREE from 'three';
import { clamp01, easeOutCubic } from '../lib/motion.js';

const R = 4.2;                    // ring radius
const SEG = 24;                   // segments along the ring per card
const TWIST = 34 * Math.PI / 180; // flare: the cards lean outward at the sides, so the wall opens like a bowl
const TILT = 15 * Math.PI / 180;
const TILT_TALL = 24 * Math.PI / 180; // on a tall (phone) screen the ring is tipped a little further, so it reads well in a short strip  // ring tipped toward the viewer, so the far side shows over the near cards
const SPEED = -0.22;              // rad/s, auto turn
const STAGGER = 70;               // ms per slot: the swap wave runs out from the new front card
const SPIN_W = 7;                 // 1/s, the spring that turns the ring to the new front card (critically damped, settles in about 1 s)

// A shadow cast onto the cards by a panel in front of the ring (the info half). It is computed per fragment from how far behind the
// panel's plane the card is: a card touching the panel gets a sharp, dark contact shadow; a card further back gets a longer, softer,
// lighter one that moves as the ring turns, like a real light from the upper left.
function applyPanelShadow(mat, SU) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SU);
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vDepth;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n  vDepth = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying float vDepth;\nuniform float uPanel, uPlane, uPx, uOn;\nvoid main() {')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  float gap = max(0.0, vDepth - uPlane);                 // how far behind the panel's plane this fragment is (world units)
  float shift = gap * uPx * 0.62;                        // the light is about 32 degrees off: the shadow slides right with depth
  float pen = max(3.0, gap * uPx * 0.34);                // penumbra grows with distance from the occluder
  float s = 1.0 - smoothstep(uPanel + shift - pen, uPanel + shift + pen, gl_FragCoord.x);
  float strength = uOn * mix(0.42, 0.2, clamp(gap / 6.0, 0.0, 1.0)); // sharp and dark near, faint far
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.06, 0.12, 0.24), s * strength);`);
  };
}

export function createRing(host, { reduced = false, onFront = () => {}, occluder = () => 0 } = {}) {
  const SU = { uPanel: { value: 0 }, uPlane: { value: 0 }, uPx: { value: 0 }, uOn: { value: 0 } };
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth <= innerHeight ? 1.5 : 2)); // phones: fewer pixels to redraw each frame
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const el = renderer.domElement;
  Object.assign(el.style, { display: 'block', width: '100%', height: '100%' });
  const shadow = document.createElement('div'); // on the page under the ring, below the canvas; fit() places it
  Object.assign(shadow.style, { position: 'absolute', zIndex: '-1', pointerEvents: 'none', transform: 'translate(-50%, -50%)', background: 'radial-gradient(50% 50%, rgb(21 21 21 / .1) 0%, rgb(21 21 21 / .035) 50%, transparent 100%)' });
  host.append(shadow, el);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const stacked = () => innerWidth <= innerHeight; // the phone layout: the ring has its own strip under the info block, whatever the strip's own shape
  const tiltFor = () => (stacked() ? TILT_TALL : TILT);
  const group = new THREE.Group();
  group.rotation.x = tiltFor(); // frame() adds the sway; with reduced motion this is the only tilt
  scene.add(group);

  let sway = 0, flown = null; // flown: how to put the cards back after flyOut
  let hostW = 1, panelRight = 0, shadowKey = ''; // layout reads, cached by resize()
  let slots = 0, n = 0, w = 0, span = 0, cardH = 0, cardW = 0;
  let items = []; // { mesh, back, base, ox, oy, tex, a, k, want, due, t0, sw }: a, k = the card's fold angle and height scale
  const v3 = new THREE.Vector3(); let boundW = 0, boundH = 0, fitted = false;
  let H = 0, U = 0, paused = false, pend = 0, pinTarget = null, front = -1, running = true, visible = true, raf = 0, last = 0;
  let off = 0, spin = null, spinEnd = 0; // off: the mesh that shows slot 0; spin: the angle the ring is turning to after setCards
  const tok = getComputedStyle(document.documentElement), FOLD = parseFloat(tok.getPropertyValue('--dur-1')) || 150, UNFOLD = parseFloat(tok.getPropertyValue('--dur-3')) || 420;

  function build(canvases, real = canvases.length, aspect = canvases[0].width / canvases[0].height) { // the first `real` canvases are projects, the rest placeholders; aspect: card width / height
    items.forEach((it) => { group.remove(it.mesh, it.back); it.mesh.geometry.dispose(); it.back.geometry.dispose(); it.tex.dispose(); });
    items = []; n = real; off = 0; spin = null;
    slots = canvases.length; // projects first, then placeholders to close the ring
    w = Math.PI * 2 / slots;
    span = w * 0.965;
    cardW = R * span;                      // along the ring
    cardH = cardW / aspect;                // along the axis (up)
    for (let s = 0; s < slots; s++) {
      const tex = new THREE.CanvasTexture(canvases[s]);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const geo = new THREE.PlaneGeometry(1, 1, SEG, 1);
      const mesh = new THREE.Mesh(geo, (() => { const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, transparent: true, alphaTest: 0.5 }); applyPanelShadow(m, SU); return m; })());
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', geo.attributes.position); // shared: the back follows the front
      const uv = geo.attributes.uv.clone();
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); // seen from inside the ring the card is mirrored: flip it back
      bg.setAttribute('uv', uv); bg.setIndex(geo.index);
      const back = new THREE.Mesh(bg, (() => { const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, alphaTest: 0.5 }); applyPanelShadow(m, SU); return m; })());
      mesh.frustumCulled = back.frustumCulled = false;
      mesh.userData.slot = back.userData.slot = s;
      const pos = geo.attributes.position, ox = new Float32Array(pos.count), oy = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) { ox[i] = pos.getX(i); oy[i] = pos.getY(i); }
      group.add(mesh, back);
      items.push({ mesh, back, base: s * w, ox, oy, tex, a: 0, k: 1, want: canvases[s], due: 0, t0: null, sw: false });
    }
    shape(H); boundW = boundH = 0; fitted = false;
    if (reduced) { fit(true); fit(true); renderer.render(scene, camera); } // no frame loop: a second pass re-applies the right-edge limit at the new zoom
  }

  // New cards on the same meshes (a filter change). The ring turns two slots on and the card that arrives in front becomes slot 0;
  // each card folds back to edge-on (ease-in, --dur-1), swaps its picture while it is a line, and unfolds (ease-out, --dur-3), in a
  // wave out from that card. Called again mid-way, it retargets: the spring keeps its speed, a folding card picks up the newest picture.
  // Reduced motion: the pictures swap at once and the ring does not move.
  function setCards(canvases, real = canvases.length) {
    if (canvases.length !== slots) return build(canvases, real); // another slot count needs other meshes
    const at = Math.round(-(H + pend) / w) - (reduced ? 0 : 2 * Math.sign(SPEED)); // unwrapped index of the slot that will face the camera
    off = ((at % slots) + slots) % slots; n = real; front = -1; pinTarget = null; pend = 0;
    const now = last; // the frame clock (rAF time), which folds() and the spin compare against
    items.forEach((it, j) => {
      const s = (j - off + slots) % slots, d = Math.abs(j - off);
      it.mesh.userData.slot = it.back.userData.slot = s;
      it.want = canvases[s]; it.due = now + Math.min(d, slots - d) * STAGGER;
      if (reduced) { it.tex.image = it.want; it.tex.needsUpdate = true; }
    });
    if (reduced) { H = -at * w; shape(H); renderer.render(scene, camera); return; }
    spin = -at * w; spinEnd = now + (slots >> 1) * STAGGER + FOLD + UNFOLD;
  }

  // one frame of each card's fold; true while any card is still folding
  function folds(now) {
    let busy = false;
    for (const it of items) {
      if (it.t0 === null) { if (it.want === it.tex.image || now < it.due) continue; it.t0 = now; it.sw = false; }
      busy = true;
      let t = now - it.t0, f;
      if (t < FOLD) f = (t / FOLD) ** 2;
      else {
        if (!it.sw) { it.sw = true; it.tex.image = it.want; it.tex.needsUpdate = true; it.t0 = now - FOLD; t = FOLD; } // the swap frame shows it edge-on
        const u = clamp01((t - FOLD) / UNFOLD); f = 1 - easeOutCubic(u);
        if (u >= 1) it.t0 = null;
      }
      it.a = -f * Math.PI / 2; it.k = Math.cos(it.a); // the top tips back into the ring, so a fold never reaches past the right edge
    }
    return busy;
  }

  function shape(h) {
    for (const it of items) {
      const g = it.mesh.geometry, p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const c = it.base + h + it.ox[i] * span;   // angle round the ring; 0 faces the camera
        const sc = Math.sin(c), cc = Math.cos(c);
        const d = TWIST * sc * sc + it.a;          // flare, strongest at the sides; plus the card's fold on a swap
        const f = R * 0.09 * Math.sin(2 * c + 0.6); // wave up and down
        const e = it.oy[i] * cardH * it.k;         // up the card
        const r = R + e * Math.sin(d);
        p.setXYZ(i, r * sc, f + e * Math.cos(d), r * cc);
      }
      p.needsUpdate = true; g.boundingSphere = g.boundingBox = null; // the card moved: raycasts must recompute its bounds
    }
  }

  function resize() {
    if (!running) return; // flying: the boxes were measured for this size
    const W = host.clientWidth || 1, Hh = host.clientHeight || 1;
    hostW = W; panelRight = occluder();
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    const dist = R * 3, s = Math.max(R / 0.6 / camera.aspect, R * 1.05); // first guess; fit() refines it every frame
    camera.fov = 2 * Math.atan(s / dist) * 180 / Math.PI;
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    shadowUniforms();
    boundW = boundH = 0; fitted = false;
    if (reduced || !running) { shape(H); fit(true); fit(true); renderer.render(scene, camera); }
  }

  // Keep the whole tipped ring in view, centred on the page: measure the projected
  // bounds of every vertex and ease the camera's field of view and the ring's position toward a fit. Same idea as the reference.
  function fit(snap, hold) { // hold: cards are folding, keep the zoom and centre (only the right-edge limit still applies)
    if (!items.length) return; // resize() runs before build(): with no vertices the bounds are +-1e9 and would throw the ring off-screen
    group.updateMatrixWorld(true);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const it of items) {
      const p = it.mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v3.fromBufferAttribute(p, i).applyMatrix4(group.matrixWorld).project(camera);
        if (v3.x < x0) x0 = v3.x; if (v3.x > x1) x1 = v3.x; if (v3.y < y0) y0 = v3.y; if (v3.y > y1) y1 = v3.y;
      }
    }
    const k = snap || (stacked() && !hold) ? 1 : hold ? 0 : 0.08, tanH = Math.tan(camera.fov * Math.PI / 360) * camera.position.z;
    // The right edge keeps a dead zone as wide as the page's own padding (the --gutter clamp): the ring can sit against it, never past it.
    const Wpx = hostW, gutter = Math.min(56, Math.max(20, innerWidth * 0.034));
    const limit = 1 - 2 * gutter / Wpx;
    const narrow = stacked(); // stacked (phone) layout: the ring has its own section, so centre it with an even margin
    const cx = narrow ? (x0 + x1) / 2 : x1 - limit, cy = (y0 + y1) / 2; // wide: how far the right edge is from the limit; centred vertically
    group.position.x -= cx * tanH * camera.aspect * (narrow || cx > 0 ? 1 : k); // phone: re-centre every frame, so it is never off to one side // past the limit: pulled back at once; short of it: eased out
    group.position.y -= cy * tanH * k;
    const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
    if (hw > 0 && hh > 0) {
      const decay = k ? 0.995 : 1;
      boundW = Math.max(hw, boundW * decay); boundH = Math.max(hh, boundH * decay);
      const W = hostW, r = Math.min(0.82, 1 - 80 / W);
      // phone: size from the bounds measured now (the running maximum was measured at an older field of view), so both dead zones are exactly the page padding
      const zoom = narrow ? Math.min((1 - 2 * gutter / Wpx) / hw, 0.9 / hh) : 1 + (Math.min(1.1 / boundW, 0.9 / boundH) - 1) * k; // sized by the page height; the left end may run behind the info half
      camera.fov = Math.min(100, Math.max(5, 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) / zoom) * 180 / Math.PI));
      camera.updateProjectionMatrix();
      // the shadow: an ellipse 86% of the ring's width, centred just above the ring's bottom so it shows below the near cards
      const key = `${(boundW * 86).toFixed(1)} ${(50 + boundH * 40).toFixed(1)} ${(boundH * 45).toFixed(1)}`;
      if (key !== shadowKey) { shadowKey = key; const [sw, top, sh] = key.split(' '); Object.assign(shadow.style, { left: '50%', width: `${sw}%`, top: `${top}%`, height: `${sh}%` }); }
    }
    fitted = true;
  }

  // pixels of the panel's right edge, the plane it sits in (the ring's nearest point), and pixels per world unit at that depth
  function shadowUniforms() {
    const dpr = renderer.getPixelRatio(), right = panelRight * dpr;
    SU.uPanel.value = right; SU.uOn.value = right > 0 && !stacked() ? 1 : 0; // stacked layouts have no side panel
    SU.uPlane.value = camera.position.z - R * 1.05;
    SU.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(1, SU.uPlane.value));
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (spin !== null) { // after setCards: a spring to the new front card; the speed the ring had carries over, a retarget does not jump
      U += (SPIN_W * SPIN_W * (spin - H) - 2 * SPIN_W * U) * dt; H += U * dt;
      if (now > spinEnd && Math.abs(spin - H) < 0.01) spin = null; // and settled, in case the page was hidden mid-way
    } else if (pinTarget !== null) { H += (pinTarget - H) * (1 - Math.exp(-dt * 5)); U = 0; }
    else {
      U += ((paused ? 0 : SPEED) - U) * (1 - Math.exp(-dt * (paused ? 6 : 1.4)));
      H += U * dt;
    }
    if (Math.abs(pend) > 1e-5) { const take = pend * (1 - Math.exp(-dt * 14)); H += take; pend -= take; } // a scroll turns the ring directly, eased
    sway += dt * 1000;
    group.rotation.x = tiltFor() + Math.sin(sway * 4e-4) * 0.03;
    group.rotation.z = Math.sin(sway * 3e-4) * 0.03;
    const busy = folds(now) || spin !== null;
    shape(H);
    if (!fitted) { fit(true); fit(true); fit(true); } // converge before the first picture: one pass shows the first-guess zoom
    else fit(false, busy);
    if (stacked() && !busy) { fit(true, false); fit(true, false); } // phone: converge the centring and the equal left and right dead zones in one frame
    shadowUniforms(); // the fit changes the field of view
    renderer.render(scene, camera);
    if (pinTarget === null && spin === null) { // the card in front (angle 0 faces the camera) is the selected project
      const k = (((Math.round(-H / w) - off) % slots) + slots) % slots, proj = k < n ? k : -1; // placeholders are never selected
      if (proj >= 0 && proj !== front) { front = proj; onFront(proj); }
    }
  }

  // The cards leave the ring. Every vertex travels from where it is on the bent wall to its place on a flat card, so each card
  // unbends as it flies. targets[i]: project i's box in viewport pixels. Cards with no box (the placeholders) drift off and fade.
  function flyOut(targets, ms = 1100, lag = 90) {
    cancelAnimationFrame(raf); running = false;
    shadow.style.display = 'none'; SU.uOn.value = 0;
    const home = { position: group.position.clone(), rotation: group.rotation.clone(), size: [innerWidth, innerHeight] };
    group.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const box = el.getBoundingClientRect(), plane = R;
    // the world point that shows at this viewport pixel, on a flat plane facing the camera
    const at = (x, y) => {
      const v = new THREE.Vector3((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2, 0.5).unproject(camera).sub(camera.position);
      return v.multiplyScalar((plane - camera.position.z) / v.z).add(camera.position);
    };
    const flights = items.map((it, j) => {
      const i = (j - off + slots) % slots, t = i < n ? targets[i] : null;
      const p = it.mesh.geometry.attributes.position, from = [], to = [];
      for (let v = 0; v < p.count; v++) {
        const a = new THREE.Vector3().fromBufferAttribute(p, v).applyMatrix4(group.matrixWorld);
        from.push(a);
        to.push(t ? at(t.x + (it.ox[v] + 0.5) * t.w, t.y + (0.5 - it.oy[v]) * t.h) : new THREE.Vector3(a.x * 1.7, a.y * 1.7 - 1, a.z - 3));
      }
      if (!t) for (const m of [it.mesh.material, it.back.material]) { m.alphaTest = 0.01; m.needsUpdate = true; } // so they can fade past half
      return { it, p, from, to, flies: !!t, delay: t ? i * lag : 0 };
    });
    group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); // the vertices are in world space from here
    const total = ms + Math.max(0, ...flights.map((f) => f.delay));
    const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
    const tmp = new THREE.Vector3();
    const draw = (elapsed) => {
      for (const f of flights) {
        const k = ease(clamp01((elapsed - f.delay) / (f.flies ? ms : ms * 0.6)));
        for (let v = 0; v < f.p.count; v++) {
          tmp.lerpVectors(f.from[v], f.to[v], k);
          if (f.flies) tmp.z += Math.sin(Math.PI * k) * 1.4; // lifts toward the viewer on the way
          f.p.setXYZ(v, tmp.x, tmp.y, tmp.z);
        }
        f.p.needsUpdate = true;
        if (!f.flies) f.it.mesh.material.opacity = f.it.back.material.opacity = 1 - k;
      }
      renderer.render(scene, camera);
    };
    if (import.meta.env?.DEV) window.__flight = draw; // for tests: draw any moment of the flight
    flown = { flights, draw, total, home };
    return play(draw, total);
  }

  const play = (draw, total, reverse = false) => new Promise((done) => {
    let t0 = null;
    const step = (now) => {
      t0 ??= now;
      const t = Math.min(total, now - t0);
      draw(reverse ? total - t : t);
      if (t < total) raf = requestAnimationFrame(step); else done();
    };
    raf = requestAnimationFrame(step);
  });

  // The same flight run backwards, then the ring turns on from where it left off. Resolves false, doing nothing, if the window
  // changed size since: the flight's boxes no longer match the page.
  async function flyBack() {
    if (!flown || flown.home.size[0] !== innerWidth || flown.home.size[1] !== innerHeight) return false;
    const { flights, draw, total, home } = flown;
    await play(draw, total, true);
    flown = null;
    for (const f of flights) {
      for (const m of [f.it.mesh.material, f.it.back.material]) { m.opacity = 1; m.alphaTest = 0.5; m.needsUpdate = true; }
    }
    group.position.copy(home.position); group.rotation.copy(home.rotation);
    shape(H); shadow.style.display = ''; shadowUniforms();
    renderer.render(scene, camera); // the same picture as the flight's first frame, now as the ring
    running = true; last = performance.now();
    if (!reduced) raf = requestAnimationFrame(frame);
    return true;
  }

  const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; }); io.observe(host);
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  if (!reduced) raf = requestAnimationFrame(frame);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  return {
    build, setCards,
    flyOut, flyBack,
    touch(i) { const it = i >= 0 && items[(i + off) % slots]; if (it) it.tex.needsUpdate = true; if (reduced) renderer.render(scene, camera); },
    // bring project i to the front by the shortest way and hold it there until release()
    pinTo(i) { spin = null; const m = (i + off) % slots, cur = -H / w, k = Math.round((cur - m) / slots); pinTarget = -(m + k * slots) * w; if (reduced) { H = pinTarget; shape(H); renderer.render(scene, camera); } },
    release() { pinTarget = null; },
    setPaused(v) { paused = v; },
    // Scrolling over the ring just turns it, in proportion to the scroll and eased: down or right turns it the way it drifts, up or left
    // the other way. It does not change the drift speed or the hover pause.
    scrollBy(delta) { pinTarget = spin = null; pend += Math.sign(SPEED) * delta * 0.0025; },
    get angle() { return H + pend; },
    get speed() { return U; },
    ndc() { group.updateMatrixWorld(true); let x0 = 1e9, x1 = -1e9; for (const it of items) { const p = it.mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(group.matrixWorld).project(camera); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); } } return [x0, x1, camera.aspect, camera.fov, group.position.x]; }, // for tests
    real() { return n; },
    pick(ev) { // which project is under the pointer (front faces only)
      const r = el.getBoundingClientRect();
      ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(items.map((it) => it.mesh), false)[0];
      return hit ? hit.object.userData.slot : -1; // a slot: below real() it is a project, above it a placeholder
    },
    destroy() { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); items.forEach((it) => it.tex.dispose()); renderer.dispose(); el.remove(); shadow.remove(); },
  };
}
