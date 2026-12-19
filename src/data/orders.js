// Order history, read from what Lieferando shows the user, never from its API:
// 1. the "Bestellungen" modal (list page + #bestellverlauf) gives id, restaurant, date and total per order;
// 2. each order's /foodtracker/<id> page is opened in a visible frame under its card, one at a time with a random
//    pause, and read there (items, fees, total). Never in a hidden or background tab. An order read once is never
//    opened again.
// No address, name, order reference or payment method is stored. Summaries live in ld.orders, details in ld.od.<id>, so the
// list tab and the reader tab never write the same key.

const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const money = (s) => {
  const m = String(s).match(/(-?)\s?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/);
  return m ? +(m[1] + m[2].replace(/\./g, '').replace(',', '.')) : null;
};

// "Vor 5 Minuten", "Heute um 12:05", "Gestern um 17:07", "12. Dezember 2026 um 17:55".
function orderDate(s) {
  const rel = s.match(/vor\s+(\d+)\s+(minute|stunde)/i);
  if (rel) return Date.now() - rel[1] * (/stunde/i.test(rel[2]) ? 3600e3 : 60e3);
  const time = s.match(/(\d{1,2}):(\d{2})/);
  const d = new Date();
  if (/gestern/i.test(s)) d.setDate(d.getDate() - 1);
  else if (!/heute/i.test(s)) {
    const m = s.match(/(\d{1,2})\.\s*([a-zä]+)\s+(\d{4})/i);
    const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
    if (month < 0) return null;
    d.setFullYear(+m[3], month, +m[1]);
  }
  d.setHours(time ? +time[1] : 12, time ? +time[2] : 0, 0, 0);
  return d.getTime();
}

const ordersStore = () => {
  const o = GM_getValue('ld.orders', null);
  return o?.v === ORDERS_VERSION ? o : { v: ORDERS_VERSION, list: {} };
};
const orderDetail = (id) => GM_getValue('ld.od.' + id, null);

const recentOrders = () => Object.values(ordersStore().list).sort((a, b) => b.at - a.at).slice(0, ORDER_LIMIT);

function ordersSummary() {
  const list = recentOrders();
  const read = list.filter((o) => orderDetail(o.id));
  const failed = list.filter((o) => !orderDetail(o.id) && o.tries >= ORDER_TRIES);
  return { total: list.length, read: read.length, failed: failed.length, todo: list.length - read.length - failed.length };
}

// Called on every DOM change; writes only when the modal shows an order that is new or changed.
function captureOrderList() {
  if (!document.querySelector('[data-qa="subpage-modal-account-orders"]')) return;
  const cards = [...document.querySelectorAll('[data-qa^="order-card-item-"]')];
  if (!cards.length) return;
  const store = ordersStore();
  let changed = false, parsed = 0;
  for (const c of cards) {
    const id = c.dataset.qa.slice('order-card-item-'.length);
    const lines = (c.querySelector('pie-card')?.innerText || c.innerText).split('\n').map((s) => s.trim()).filter(Boolean);
    const total = money(lines.find((l) => /^-?[\d.,]+\s*€$/.test(l)) || '');
    const at = lines[1] && orderDate(lines[1]);
    if (!lines[0] || total == null || !at) continue;
    parsed++;
    const prev = store.list[id];
    if (prev && prev.total === total && prev.rest === lines[0]) continue;
    store.list[id] = { id, rest: lines[0], at, total, tries: prev?.tries || 0 };
    changed = true;
  }
  check('orders.list', parsed > 0, `${cards.length} order cards, none had restaurant + date + total`);
  if (!changed) return;
  store.seenAt = Date.now();
  GM_setValue('ld.orders', store);
  render();
}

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

// The queue runs only while the Bestellungen modal is open, in one tab at a time (ld.ordersLock). It opens one
// order page in a frame under that order's card, waits for its detail
// or ORDER_TIMEOUT, closes it, pauses ORDER_GAP seconds and takes the next. Each try is counted before the
// tab opens, so a crash can never make an order open more than ORDER_TRIES times.
const orderJob = { next: 0, tab: null, current: null, readThisRun: 0 };
// Test switch, only on request: `location.hash = 'ld-test-orders'` in the console forgets the details of the
// 2 newest orders, so the queue reads just those two again. Script storage itself is not reachable from the console.
function testOrdersHook() {
  if (location.hash !== '#ld-test-orders') return;
  history.replaceState(null, '', location.pathname + location.search);
  const store = ordersStore();
  const two = recentOrders().slice(0, 2);
  for (const o of two) { GM_deleteValue('ld.od.' + o.id); store.list[o.id].tries = 0; }
  GM_setValue('ld.orders', store);
  toast(t('testToast', { n: two.length }));
  render();
}

const nextOrders = () => recentOrders().filter((o) => !orderDetail(o.id) && (o.tries || 0) < ORDER_TRIES);

function orderTick() {
  if (orderJob.next || orderJob.tab || !ordersModal() || GM_getValue('ld.ordersPaused', false)) return;
  if (blockedUntil() > Date.now() || GM_getValue('ld.ordersLock', 0) > Date.now()) return;
  if (!nextOrders().length) return;
  const [lo, hi] = ORDER_GAP;
  const wait = (lo + Math.random() * (hi - lo)) * 1000;
  orderJob.next = Date.now() + wait;
  GM_setValue('ld.ordersLock', orderJob.next + (ORDER_TIMEOUT + 10) * 1000);
  setTimeout(openNextOrder, wait);
}

// Read orders whose "Servicegebühr" does not match serviceFee(Zwischensumme): the rate or cap has changed.
function checkServiceFee() {
  const bad = [];
  for (const o of recentOrders()) {
    const c = orderDetail(o.id)?.costs;
    const subKey = c && Object.keys(c).find((k) => /zwischensumme/i.test(k));
    const feeKey = c && Object.keys(c).find((k) => /servicegeb/i.test(k));
    if (subKey && feeKey && Math.abs(c[feeKey] - serviceFee(c[subKey])) > 0.011) bad.push(`${c[subKey]} → ${c[feeKey]}`);
  }
  check('orders.serviceFee', !bad.length, `service fee differs from ${SERVICE_RATE * 100}% / max ${SERVICE_MAX}: ${bad.slice(0, 3).join(', ')}`);
}

function finishOrder() {
  orderJob.tab?.close();
  orderJob.tab = null;
  orderJob.current = null;
  orderJob.next = 0;
  GM_setValue('ld.ordersLock', 0);
  const s = ordersSummary();
  check('orders.detail', !(s.failed >= 2 && s.read === 0), `${s.failed} order pages opened but nothing could be read`);
  if (!s.todo && orderJob.readThisRun) {
    updateOrdersBox();
    toast(t('ordDone', { n: s.read }));
    orderJob.readThisRun = 0;
    render();
  }
  orderTick();
  checkServiceFee();
}

const ordersModal = () => document.querySelector('[data-qa="subpage-modal-account-orders"]');
const orderCard = (id) => document.querySelector(`[data-qa="order-card-item-${id}"]`);

function openNextOrder() {
  const o = nextOrders()[0];
  if (!o || !ordersModal() || GM_getValue('ld.ordersPaused', false)) return finishOrder();
  const store = ordersStore();
  store.list[o.id].tries = (o.tries || 0) + 1;
  GM_setValue('ld.ordersLock', Date.now() + (ORDER_TIMEOUT + 10) * 1000);
  GM_setValue('ld.orders', store);
  orderJob.next = 0;
  orderJob.current = o;
  updateOrdersBox();
  // The order page opens in a frame in a bubble under its own card, always visible. There is deliberately no
  // fallback to a background tab: if the site starts refusing frames, reading stops and health says so.
  const url = `${location.origin}/foodtracker/${o.id}#ld-read`;
  const bubble = readerBubble(o, url);
  orderJob.tab = { close: () => { bubble.remove(); orderCard(o.id)?.classList.remove('ld-reading'); } };
  const started = Date.now();
  const poll = setInterval(() => {
    const done = !!orderDetail(o.id);
    // Modal closed (or React dropped the card) mid-read: not the order's fault, so the try is given back.
    const lost = !done && !bubble.isConnected;
    if (!done && !lost && Date.now() - started < ORDER_TIMEOUT * 1000) return;
    clearInterval(poll);
    if (lost) {
      const s = ordersStore();
      s.list[o.id].tries = Math.max(0, (s.list[o.id].tries || 1) - 1);
      GM_setValue('ld.orders', s);
    } else if (done) {
      orderJob.readThisRun++;
      GM_setValue('ld.ordersFrameOk', true);
    } else {
      check('orders.frame', GM_getValue('ld.ordersFrameOk', false), 'an order page in the frame was never read: the site may refuse frames');
    }
    finishOrder();
  }, 1000);
}
