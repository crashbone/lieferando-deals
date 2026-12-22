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

const ordersModal = () => document.querySelector('[data-qa="subpage-modal-account-orders"]');
const orderCard = (id) => document.querySelector(`[data-qa="order-card-item-${id}"]`);
