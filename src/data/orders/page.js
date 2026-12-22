// Looks inside open shadow roots too: the order pages are built from pie-* web components.
function deepAll(sel, root = document, out = []) {
  out.push(...root.querySelectorAll(sel));
  for (const e of root.querySelectorAll('*')) if (e.shadowRoot) deepAll(sel, e.shadowRoot, out);
  return out;
}
const deepText = (sel) => deepAll(sel)[0]?.innerText.trim() || '';

// Runs in the tab opened by the queue (marked with #ld-read). Reads the receipt only, never the address block.
function readOrderPage() {
  if (!location.pathname.startsWith('/foodtracker/') || location.hash !== '#ld-read') return;
  const id = location.pathname.split('/')[2];
  document.body.prepend(el('div', { className: 'ld-reader' }, t('readerBanner')));
  const started = Date.now();
  const timer = setInterval(() => {
    const items = deepAll('[data-qa="item-details"]');
    const total = money(deepText('[data-qa="payment-info-total-amount"]'));
    if ((!items.length || total == null) && Date.now() - started < (ORDER_TIMEOUT - 5) * 1000) return;
    clearInterval(timer);
    if (!items.length || total == null) return;
    const parsed = items.map((it) => {
      const lines = it.innerText.split('\n').map((s) => s.trim()).filter(Boolean);
      const full = lines.map((l) => l.match(/^(\d+)\s+(.+?)\s+für\s+(-?[\d.,]+\s*€)$/)).find(Boolean);
      if (full) return { qty: +full[1], name: full[2], price: money(full[3]) };
      return {
        qty: +(it.querySelector('[data-qa="item-details-product-quantity"]')?.innerText || 1) || 1,
        name: lines.find((l) => !/^\d+$/.test(l) && money(l) == null) || '?',
        price: money(it.querySelector('[data-qa="item-details-product-price"]')?.innerText || ''),
      };
    });
    // "Zwischensumme 14,29 €", "Lieferkosten 0,99 €", "Servicegebühr 0,71 €", discounts: every "label amount" line.
    const costs = {};
    for (const l of (deepAll('[data-qa="receipt"]')[0]?.innerText || '').split('\n')) {
      const m = l.trim().match(/^([A-Za-zÄÖÜäöüß][^\d€]{2,40}?)\s+(-?[\d.,]+\s*€)$/);
      if (m && !parsed.some((p) => l.includes(p.name))) costs[m[1]] = money(m[2]);
    }
    const slug = (deepAll('[data-qa="restaurant-info-logo-link"]')[0]?.getAttribute('href') || '').split('/').filter(Boolean).pop() || '';
    GM_setValue('ld.od.' + id, {
      at: Date.now(), slug, rest: deepText('[data-qa="restaurant-info-name"]'),
      items: parsed, costs, total,
    });
    window.close(); // Usually refused for script-opened tabs; the queue closes the tab anyway.
  }, 1000);
}
