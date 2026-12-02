// Leaving a project: the home's blue wipes in from the click, the reverse of openProject() in home/home.js.
const link = document.querySelector('.bar .home');
const wipe = document.createElement('div');
wipe.setAttribute('aria-hidden', 'true');
wipe.style.cssText = 'position:fixed;inset:0;z-index:100;pointer-events:none;background:#2c6fd1;display:none';
document.body.append(wipe);

link.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  // A keyboard click has no pointer position, so start from the link itself.
  const r = link.getBoundingClientRect();
  const at = e.detail ? `${e.clientX}px ${e.clientY}px` : `${r.x + r.width / 2}px ${r.y + r.height / 2}px`;
  wipe.style.display = 'block';
  // Tells the home to open still covered in this blue.
  try { sessionStorage.setItem('wiped', String(Date.now())); } catch { /* storage blocked: the home just loads */ }
  wipe.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150vmax at ${at})` }],
    { duration: 550, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
    .finished.then(() => { location.href = link.href; });
});
// The browser's Back button can restore this page from cache with the wipe still covering it.
addEventListener('pageshow', (e) => { if (e.persisted) { wipe.getAnimations().forEach((a) => a.cancel()); wipe.style.display = 'none'; } });
