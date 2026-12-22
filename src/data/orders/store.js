// Order history, read from what Lieferando shows the user, never from its API:
// 1. the "Bestellungen" modal (list page + #bestellverlauf) gives id, restaurant, date and total per order;
// 2. each order's /foodtracker/<id> page is opened in a visible frame under its card, one at a time with a random
//    pause, and read there (items, fees, total). Never in a hidden or background tab. An order read once is never
//    opened again.
// No address, name, order reference or payment method is stored. Summaries live in ld.orders, details in ld.od.<id>, so the
// list tab and the reader tab never write the same key.

const ordersStore = () => {
  const o = GM_getValue('ld.orders', null);
  return o?.v === ORDERS_VERSION ? o : { v: ORDERS_VERSION, list: {} };
};
const orderDetail = (id) => GM_getValue('ld.od.' + id, null);

const recentOrders = () => Object.values(ordersStore().list).sort((a, b) => b.at - a.at).slice(0, ORDER_LIMIT);

const plainName = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// How often each item was ordered at this restaurant: plain name -> count. Matched by slug, else by restaurant name.
function orderedAt(r) {
  const out = {};
  for (const o of recentOrders()) {
    const d = orderDetail(o.id);
    if (!d || (d.slug ? d.slug !== r.slug : plainName(d.rest || o.rest) !== plainName(r.name))) continue;
    for (const i of d.items) out[plainName(i.name)] = (out[plainName(i.name)] || 0) + i.qty;
  }
  return out;
}
const orderedNames = (r) => Object.keys(orderedAt(r));

function ordersSummary() {
  const list = recentOrders();
  const read = list.filter((o) => orderDetail(o.id));
  const failed = list.filter((o) => !orderDetail(o.id) && o.tries >= ORDER_TRIES);
  return { total: list.length, read: read.length, failed: failed.length, todo: list.length - read.length - failed.length };
}
