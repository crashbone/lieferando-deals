let scanning = false;

// Without force, a scan runs only when there is no round for this address yet. An old round is never rescanned
// by itself: it expires in the UI and the user restarts it from the ring.
async function refresh(force) {
  const addr = readAddress();
  const data = GM_getValue('ld.data', null);
  if (!addr || scanning || GM_getValue('ld.blockedUntil', 0) > Date.now()) return;
  const stale = !data || data.v !== DATA_VERSION || data.addr !== addr.id;
  if (!force && !stale) return;
  scanning = true;
  state.progress = 0;
  state.message = '';
  render();
  try {
    await scan(addr, (p) => {
      state.progress = p;
      const bar = section?.querySelector('.ld-bar i');
      if (bar) bar.style.width = Math.round(p * 100) + '%';
      updateRing();
    });
  } catch (e) {
    if (isRateLimit(e)) GM_setValue('ld.blockedUntil', Date.now() + BLOCK_MIN * 60e3);
    else state.message = 'Hata: ' + e.message;
    console.warn('[ld]', e);
  }
  scanning = false;
  state.progress = null;
  render();
}

function anchorPoint() {
  const h = [...document.querySelectorAll('main h2')].find((x) => /noch einmal bestellen/i.test(x.textContent));
  const block = h?.closest('[class*="u-margin-blockEnd"]');
  if (block) return check('anchor', true) && ((n) => block.after(n));
  // Logged out or the reorder row renamed: top of the list instead.
  const main = document.querySelector('main[class*="main-content"]');
  check('anchor', main, 'neither "Noch einmal bestellen" nor main[class*="main-content"] found');
  return main ? (n) => main.prepend(n) : null;
}

// React re-renders the list and can drop our nodes, so the section and the ads bar are re-placed on DOM changes.
let started = false;
function mount() {
  if (!isListPage()) return;
  captureOrderList();
  decorateOrderCards();
  updateOrdersBox();
  markPromos();
  placeAdsToggle();
  if (section?.isConnected) return;
  const place = anchorPoint();
  if (!place) return;
  section ||= el('section', { id: 'ld-deals', className: 'u-margin-blockEnd--e' });
  place(section);
  render();
  if (started) return;
  started = true;
  // Requests start only after the page has settled; the skeleton is visible meanwhile.
  const go = () => { refresh(false); orderTick(); };
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : go()), START_DELAY);
}

document.head.append(el('style', {}, CSS));
cleanStorage();
readOrderPage();
let queued = false;
new MutationObserver(() => {
  if (queued) return;
  queued = true;
  setTimeout(() => { queued = false; mount(); }, 250);
}).observe(document.body, { childList: true, subtree: true });
mount();
// Column count follows the width; a re-render only when it changes.
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (section?.isConnected && section.style.getPropertyValue('--ld-cols') !== String(cols())) render();
  }, 150);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.drawer) { state.drawer = false; render(); } });
// Order queue: picks up new orders and the countdown text, without re-rendering the cards.
setInterval(() => {
  if (!isListPage() || !started) return;
  testOrdersHook();
  orderTick();
  updateOrdersBox();
  updateRing();
  const data = roundData();
  fillTick(data);
  const fillLine = section?.querySelector('.ld-fill-line');
  if (fillLine && fillLine.textContent !== fillText(data)) fillLine.textContent = fillText(data);
  // The round expiring swaps the whole body and the end of a 429 pause frees the buttons, so these re-render.
  if (section?.isConnected) {
    const exp = `${isExpired(data)} ${blockedUntil() > Date.now()}`;
    if (section.dataset.exp !== exp) { section.dataset.exp = exp; render(); }
  }
  const line = section?.querySelector('.ld-orders-line');
  const text = line && ordersPanelText();
  if (line && line.textContent !== text) line.textContent = text;
}, 1000);
