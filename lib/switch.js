// Liquid switch behaviour (pair with switch.css). One call wires every .lq-switch on the page, present and future:
// a click plays the knob's drop. The owner of the switch still toggles aria-checked (or pass { toggle: true }).
import { playDrop } from './motion.js';

export function initSwitches({ root = document, toggle = false } = {}) {
  root.addEventListener('click', (e) => {
    const sw = e.target.closest && e.target.closest('.lq-switch');
    if (!sw) return;
    if (toggle) sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') !== 'true');
    playDrop(sw.querySelector('i'));
  });
}
