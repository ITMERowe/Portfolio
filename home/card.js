// The project card's picture: the ring wraps it round, and /work/ lays the same one flat.
import { TYPES } from './projects.js';

// A project card, drawn to a canvas (nearly square, like the ring's slots): its ground, type chip, picture and title
export const CW = 900, CH = 840;
export const edge = (g) => { g.setLineDash([]); g.lineWidth = 8; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(4, 4, CW - 8, CH - 8, 60); g.stroke(); }; // thin white rim
export function paintCard(p, onImage = () => {}) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');
  const draw = (img) => {
    g.clearRect(0, 0, CW, CH);
    g.save(); g.beginPath(); g.roundRect(0, 0, CW, CH, 64); g.clip();
    g.fillStyle = p.ground; g.fillRect(0, 0, CW, CH);
    if (img) { const bx = CW * 0.06, by = CH * 0.16, bw = CW * 0.88, bh = CH * 0.5, k = Math.min(bw / img.width, bh / img.height); const w = img.width * k, h = img.height * k, x = bx + (bw - w) / 2, y = by + (bh - h) / 2; g.drawImage(img, x, y, w, h);
      if (p.outline) { g.setLineDash([]); g.lineWidth = 3; g.strokeStyle = p.outline; g.beginPath(); g.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, w * 0.045); g.stroke(); } } // thin accent rim around the device
    g.restore();
    g.font = "900 34px 'Red Hat Display', sans-serif"; g.textBaseline = 'middle';
    const label = TYPES[p.type], tw = g.measureText(label).width;
    g.fillStyle = p.fg; g.beginPath(); g.roundRect(52, 52, tw + 56, 62, 31); g.fill();
    g.fillStyle = p.ground; g.fillText(label, 80, 84);
    g.font = "190px 'Bebas Neue', Impact, sans-serif"; g.textBaseline = 'alphabetic'; g.fillStyle = p.fg;
    g.fillText(p.title.split(':')[0].toUpperCase(), 52, CH - 64);
    edge(g);
  };
  draw(null);
  const img = new Image();
  const ready = new Promise((done) => { img.onload = () => { draw(img); onImage(); done(); }; img.onerror = done; });
  img.src = p.hero;
  return { canvas: c, ready };
}
