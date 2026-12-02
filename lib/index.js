// The component library, JS side. Import what a page needs: import { createIndicator, createStepper } from '../lib/index.js';
// CSS lives next to it: import '../lib/index.css' (or @import it from a stylesheet). Docs: lib/README.md.
export * from './motion.js';
export { createIndicator } from './indicator.js';
export { createStepper } from './stepper.js';
export { initSwitches } from './switch.js';
export { createLiquidPill } from './liquid.js';
export { createCursor } from './cursor.js';
export { createHighlightCycle } from './cycle.js';
