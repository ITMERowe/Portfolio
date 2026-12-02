// The All Projects view. /work/ shows it when loaded directly; the home builds the same one in place after its card flight.
import { projects } from '../home/projects.js';
import { paintCard } from '../home/card.js';
import { gridLayout, GAP, CAPTION } from './layout.js';

export const shown = projects.filter((p) => p.published);

export function fitGrid() {
  const { gutter, title, cols } = gridLayout(shown.length, document.documentElement.clientWidth);
  const style = document.documentElement.style;
  for (const [k, v] of Object.entries({ '--pad': `${gutter}px`, '--title': `${title}px`, '--cols': cols, '--gap': `${GAP}px`, '--caption': `${CAPTION}px` })) style.setProperty(k, v);
}

// Fills the list. Resolves once every card is painted, pictures included.
export function fillGrid(grid) {
  const fonts = Promise.all([document.fonts.load("190px 'Bebas Neue'"), document.fonts.load("900 34px 'Red Hat Display'")]).catch(() => {});
  return Promise.all(shown.map((p) => {
    const li = document.createElement('li');
    li.innerHTML = `<a class="card" href="${p.href}" aria-label="${p.title}. ${p.pitch}"></a><p class="caption">${p.pitch}</p>`;
    grid.append(li);
    return fonts.then(() => { const card = paintCard(p); li.firstChild.append(card.canvas); return card.ready; });
  }));
}
