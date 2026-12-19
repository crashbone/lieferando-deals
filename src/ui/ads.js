// The promo carousel (brand cards like "2 für 1 bei McDonald's") has no section heading; real carousels do.
function markPromos() {
  for (const c of document.querySelectorAll(CAROUSEL)) {
    if (c.closest('#ld-deals') || c.classList.contains('ld-ad-hidden')) continue;
    if (!c.parentElement?.querySelector('h2') && /jetzt bestellen/i.test(c.textContent)) c.classList.add('ld-ad-hidden');
  }
}

// The DOM is only touched when something changed, otherwise the MutationObserver would keep firing.
function placeAdsToggle() {
  const ads = [...document.querySelectorAll(`${AD_WEBVIEW}, .ld-ad-hidden`)];
  let bar = document.getElementById('ld-ads');
  if (!ads.length) return bar?.remove();
  if (!bar) {
    bar = el('div', { id: 'ld-ads', onclick: () => { document.documentElement.classList.toggle('ld-ads-open'); placeAdsToggle(); } });
  }
  if (bar.nextElementSibling !== ads[0]) ads[0].before(bar);
  const open = document.documentElement.classList.contains('ld-ads-open');
  const text = `${open ? '▾' : '▸'} ADS (${ads.length})`;
  if (bar.textContent !== text) bar.textContent = text;
}
