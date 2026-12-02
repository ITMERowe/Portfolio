// A collaborator's cursor for scripted scenes (pair with cursor.css and motion.js `arc`).
//   const cursor = createCursor();
//   cursor.show(x, y);        // viewport pixels; optional opacity: cursor.show(x, y, 0.5)
//   cursor.hide();
// One coloured arrow, always the same size and angle, so it cannot be mistaken for the visitor's own pointer.

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 3.2 20.6 10.4 12.2 12.4 9.8 20.8z" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>';

export function createCursor() {
  const el = document.createElement('div');
  el.className = 'lib-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = ARROW;
  document.body.append(el);
  return {
    el,
    show(x, y, opacity = 1) {
      el.style.setProperty('--cx', `${x.toFixed(1)}px`);
      el.style.setProperty('--cy', `${y.toFixed(1)}px`);
      el.style.opacity = opacity >= 1 ? '' : String(opacity);
      el.classList.add('on');
    },
    hide() { el.classList.remove('on'); el.style.opacity = ''; },
  };
}
