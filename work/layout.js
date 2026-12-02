// Where the cards sit on /work/. The home flies its cards to these boxes, so both pages must use this one function.
// work.css gets the same numbers through custom properties, set by work.js.
const clamp = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
export const GAP = 24;
export const CAPTION = 48; // the line under each card
const RATIO = 840 / 900;   // card.js: CH / CW

export function gridLayout(count, width) {
  const gutter = clamp(20, width * 0.034, 56), title = clamp(56, width * 0.09, 140);
  const inner = width - gutter * 2;
  const cols = Math.max(1, Math.floor((inner + GAP) / (300 + GAP)));
  const w = (inner - GAP * (cols - 1)) / cols, h = w * RATIO;
  const top = gutter + 56 + title * 0.9 + gutter; // header room, the heading, space
  const rects = Array.from({ length: count }, (_, i) => ({ x: gutter + (i % cols) * (w + GAP), y: top + Math.floor(i / cols) * (h + CAPTION + GAP), w, h }));
  return { gutter, title, cols, rects };
}
