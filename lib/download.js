// Direct downloads with plain install steps, so nobody has to find their way around a GitHub release.
//   <a href="(the file of the current release)" data-repo="owner/name" data-asset=".apk">Download</a>
//   <div id="install" popover>steps</div>
// The written href always works; the newest release's file replaces it when GitHub answers.
const links = [...document.querySelectorAll('a[data-asset]')];
const steps = document.getElementById('install');
links.forEach((a) => a.addEventListener('click', () => steps?.showPopover?.()));

for (const repo of new Set(links.map((a) => a.dataset.repo))) {
  fetch(`https://api.github.com/repos/${repo}/releases/latest`)
    .then((r) => (r.ok ? r.json() : null))
    .then((release) => {
      for (const a of links.filter((l) => l.dataset.repo === repo)) {
        const file = release?.assets.find((f) => f.name.includes(a.dataset.asset) && f.name.endsWith('.apk') === a.dataset.asset.endsWith('.apk'));
        if (file) a.href = file.browser_download_url;
      }
    })
    .catch(() => {}); // offline or rate limited: the written link stands
}
