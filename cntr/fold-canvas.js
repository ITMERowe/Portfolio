// The fold on phones: one canvas, so there are no separate layers for the graphics chip to drop (the DOM device did).
// It draws the same geometry as cntr.css with screenshots of the app; the live device takes over at each rest.
const HALF = 464, H = 664, PERSPECTIVE = 3200, STRIPS = 28;
// Each screen before and after the page's one sample sale, so the picture matches the live app at both ends
const NAMES = ['closed', 'open', 'open-light'].flatMap((name) => [name, `${name}-sold`]);

export function createFoldCanvas(after) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:2;pointer-events:none;display:none;transition:opacity .14s';
  after.after(canvas);
  const g = canvas.getContext('2d');
  const shots = {};
  let gone = 0;
  for (const name of NAMES) {
    const img = new Image();
    img.onload = () => {
      // out of focus = a twelfth of the size, stretched back
      const small = document.createElement('canvas');
      small.width = Math.round(img.width / 12); small.height = Math.round(img.height / 12);
      small.getContext('2d').drawImage(img, 0, 0, small.width, small.height);
      shots[name] = { img, small };
    };
    img.src = `../cntr/fold-${name}.webp`;
  }

  const PAD = 120, SW = 696; // the shadow sprite covers a device 696 wide, stretched to the visible width
  const shadow = document.createElement('canvas');
  shadow.width = (SW + 2 * PAD) / 4; shadow.height = (H + 2 * PAD) / 4;
  { const c = shadow.getContext('2d'); c.scale(0.25, 0.25);
    c.shadowColor = 'rgb(0 0 0 / .4)'; c.shadowBlur = 70 / 4 * 4; c.shadowOffsetX = 5000; c.shadowOffsetY = 24;
    c.beginPath(); c.roundRect(PAD - 5000, PAD, SW, H, 46); c.fill(); }

  // How far a rounded corner of radius r pulls the edge in, at distance d along a side running from a to b
  const corner = (d, a, b, r) => {
    const e = Math.min(d - a, b - d);
    return e >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - e) * (r - e)));
  };

  // A shape hinged at x = HALF and turned by angle, as cntr.css does with rotateY: from..to are distances from the hinge
  function hinged(angle, from, to) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return Array.from({ length: STRIPS + 1 }, (_, i) => {
      const d = from + ((to - from) * i) / STRIPS;
      const s = PERSPECTIVE / (PERSPECTIVE - d * sin);
      return { d, x: HALF + d * cos * s, s };
    });
  }
  const rim = (() => { const r = g.createLinearGradient(0, 0, 928, H); r.addColorStop(0, '#4a4a4f'); r.addColorStop(.48, '#151517'); r.addColorStop(1, '#34343a'); return r; })();
  const Y = (y, s) => H / 2 + (y - H / 2) * s;

  // Rounded at the far end only: the hinge end is square, so the two halves meet without a gap
  function slab(angle, to, fill, near) {
    const pts = hinged(angle, 0, to);
    const edge = (d) => (near ? Math.max(corner(d, 0, to, near), corner(d, -1e4, to, 46)) : corner(d, -1e4, to, 46));
    g.beginPath();
    pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, Y(edge(p.d), p.s)));
    for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].x, Y(H - edge(pts[i].d), pts[i].s));
    g.fillStyle = fill; g.fill(); // open path: filled closed, but the hinge side gets no outline
    g.lineWidth = 3; g.strokeStyle = rim; g.stroke();
  }

  // A screen on a hinged half, in strips. srcX(d) is the column of the screenshot (in screen pixels) at distance d
  function screen(shot, angle, from, to, top, height, width, srcX, blur, near = -1e4) {
    if (!shot) return;
    const pts = hinged(angle, from, to);
    const paint = (img, alpha) => {
      const kx = img.width / width, ky = img.height / height;
      g.globalAlpha = alpha;
      for (let i = 0; i < STRIPS; i++) {
        const a = pts[i], b = pts[i + 1];
        const x0 = srcX(a.d), x1 = srcX(b.d);
        const cut = corner((a.d + b.d) / 2, near, to, 27);
        const s = (a.s + b.s) / 2;
        const left = Math.min(a.x, b.x), wide = Math.abs(b.x - a.x);
        if (wide < 0.05) continue;
        // whole source pixels, so neighbouring strips never sample a half-covered column (that drew faint seams)
        const sx = Math.floor(Math.max(0, Math.min(x0, x1)) * kx), sw = Math.max(1, Math.ceil(Math.abs(x1 - x0) * kx));
        g.drawImage(img, sx, cut * ky, Math.min(sw, img.width - sx), (height - 2 * cut) * ky,
          left, Y(top + cut, s), wide + 1, (height - 2 * cut) * s);
      }
      g.globalAlpha = 1;
    };
    paint(shot.img, 1);
    if (blur > 0.02) paint(shot.small, blur);
  }

  return {
    get ready() { return NAMES.every((name) => shots[name]); },
    // u: 0 closed, 1 flat. x, y: where the middle of the visible device goes; left: its visible left edge, in mock pixels
    draw({ u, x, y, scale, roll, turn, left, blur, light, sold }) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      // Sized from innerWidth/innerHeight, the numbers the device is placed with: 100vh is taller while a phone shows its address bar
      canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`;
      clearTimeout(gone);
      canvas.style.display = 'block'; canvas.style.opacity = 1;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, innerWidth, innerHeight);
      g.translate(x, y);
      g.rotate((roll * Math.PI) / 180);
      g.scale(scale * Math.cos((turn * Math.PI) / 180), scale);
      g.translate(-(left + 928) / 2, -H / 2);
      g.drawImage(shadow, left - PAD, -PAD, (928 - left) * (SW + 2 * PAD) / SW, H + 2 * PAD);
      const state = sold ? '-sold' : '';
      const open = shots[`${light ? 'open-light' : 'open'}${state}`];
      const angle = Math.PI * u;
      const hinge = 8 * (1 - Math.min(1, Math.max(0, (u - 0.85) / 0.15)));
      // The half that stays: the right of the inner screen
      slab(0, HALF, '#060606', hinge);
      screen(open, 0, 0, 445, 19, 626, 890, (d) => 445 + d, blur);
      // The half that swings: the cover screen in front, the left of the inner screen behind
      slab(angle, HALF, '#060606', hinge);
      if (u < 0.5) screen(shots[`closed${state}`], angle, 14, 450, 14, 636, 436, (d) => d - 14, blur, 14);
      else screen(open, angle, 0, 445, 19, 626, 890, (d) => 445 - d, blur);
    },
    hide() { canvas.style.opacity = 0; gone = setTimeout(() => { canvas.style.display = 'none'; }, 160); }, // faded out, so any difference to the live device never pops
  };
}
