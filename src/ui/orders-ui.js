// Lieferando's order cards show only restaurant, date and total; the items read by the queue go under each card.
// Runs from the MutationObserver: a card that already has its list is skipped.
function decorateOrderCards() {
  for (const c of document.querySelectorAll('[data-qa^="order-card-item-"]')) {
    if (c.querySelector(':scope > .ld-order-items')) continue;
    const d = orderDetail(c.dataset.qa.slice('order-card-item-'.length));
    if (!d) continue;
    const fees = Object.entries(d.costs).filter(([k]) => !/zwischensumme|gesamt/i.test(k));
    c.append(el('div', { className: 'ld-order-items' },
      d.items.map((i) => el('div', { className: 'ld-oi' }, el('span', {}, `${i.qty}× ${i.name}`), el('span', {}, i.price == null ? '' : euro(i.price)))),
      fees.map(([k, v]) => el('div', { className: 'ld-oi ld-oi-fee' }, el('span', {}, k), el('span', {}, euro(v)))),
      el('div', { className: 'ld-oi ld-oi-total' }, el('span', {}, 'Gesamt'), el('span', {}, euro(d.total)))));
  }
}

function toast(text) {
  document.querySelector('.ld-toast')?.remove();
  const t = el('div', { className: 'ld-toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('ld-out'), 6000);
  setTimeout(() => t.remove(), 6600);
}

function ordersPanelText() {
  const o = ordersSummary();
  if (!o.total) return t('ordNone');
  if (!o.todo) return '';
  return t('ordTodo', { t: o.total, r: o.read, o: o.todo, f: o.failed ? t('ordFailed', { n: o.failed }) : '' });
}

function boxText(o) {
  const wait = orderJob.next ? Math.max(0, Math.round((orderJob.next - Date.now()) / 1000)) : null;
  const now = GM_getValue('ld.ordersPaused', false) ? t('paused')
    : orderJob.current ? t('reading', { x: `${orderJob.current.rest}, ${new Date(orderJob.current.at).toLocaleDateString('de-DE')}` })
    : wait != null ? t('nextIn', { n: wait }) : t('waiting');
  return t('oboxLine', { r: o.read, t: o.total, o: o.todo, now });
}

// Progress box at the top of the Bestellungen modal, sticky while the list scrolls. Exists only while orders are
// left; called every second and from the MutationObserver, so it writes only what changed.
// The box goes into the column that holds the order cards: on wide screens the modal is a row (a side column on
// the left), and a box at the modal's top would become a narrow column of its own.
function ordersColumn() {
  const modal = ordersModal();
  let n = modal?.querySelector('[data-qa^="order-card-item-"]');
  if (!n) return modal;
  // Climb from a card to the first ancestor that sits in a side-by-side (flex/grid row) parent: that is the column.
  for (; n.parentElement && n.parentElement !== modal; n = n.parentElement) {
    const st = getComputedStyle(n.parentElement);
    const row = (st.display.includes('flex') && !st.flexDirection.startsWith('column')) || (st.display.includes('grid') && st.gridTemplateColumns.split(' ').length > 1);
    if (row && n.parentElement.children.length > 1) return n;
  }
  return n.parentElement === modal ? n : modal;
}

function updateOrdersBox() {
  const host = ordersColumn();
  const o = ordersSummary();
  let box = document.getElementById('ld-obox');
  if (!host || !o.todo) return box?.remove();
  if (!box || box.parentElement !== host) {
    box?.remove();
    box = el('div', { id: 'ld-obox' },
      el('div', { className: 'ld-obox-top' }, el('b', {}, t('oboxTitle')),
        el('button', { className: 'ld-obox-btn', onclick: () => { GM_setValue('ld.ordersPaused', !GM_getValue('ld.ordersPaused', false)); orderTick(); updateOrdersBox(); } })),
      el('div', { className: 'ld-obox-bar' }, el('i')),
      el('div', { className: 'ld-obox-line' }));
    host.prepend(box);
  }
  const set = (sel, text) => { const n = box.querySelector(sel); if (n.textContent !== text) n.textContent = text; };
  set('.ld-obox-btn', GM_getValue('ld.ordersPaused', false) ? t('resume') : t('pause'));
  set('.ld-obox-line', boxText(o));
  const w = Math.round(((o.read + o.failed) / o.total) * 100) + '%';
  const bar = box.querySelector('.ld-obox-bar i');
  if (bar.style.width !== w) bar.style.width = w;
}

// The order page being read, in a speech bubble pointing at its card. The frame is a fixed 1000 × 640 px page
// scaled to the bubble's width, so every order looks the same size whatever the page does.
const FRAME_W = 1000, FRAME_H = 640;
function readerBubble(o, url) {
  const card = orderCard(o.id);
  const bubble = el('div', { className: 'ld-bubble' }, el('div', { className: 'ld-bubble-view' }));
  if (card) {
    card.classList.add('ld-reading');
    card.append(bubble);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    document.getElementById('ld-obox')?.after(bubble);
  }
  const view = bubble.firstChild;
  const scale = (view.clientWidth || 480) / FRAME_W;
  view.style.height = Math.round(FRAME_H * scale) + 'px';
  view.append(el('iframe', { src: url, title: 'Sipariş', style: `width:${FRAME_W}px;height:${FRAME_H}px;transform:scale(${scale})` }));
  return bubble;
}
