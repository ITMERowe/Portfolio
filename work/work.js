// The full index, loaded directly: every published project, featured or not.
import { fitGrid, fillGrid } from './grid.js';

fitGrid();
addEventListener('resize', fitGrid);
const grid = document.getElementById('grid');
fillGrid(grid);
[...grid.children].forEach((li, i) => { li.className = 'm-rise'; li.style.setProperty('--m-delay', `${0.08 + Math.min(i, 8) * 0.06}s`); });
