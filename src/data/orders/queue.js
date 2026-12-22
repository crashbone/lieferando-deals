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
