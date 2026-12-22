// What the restaurant's menu says an item is. `sure`: its category names it; otherwise it is only our guess and the
// AI's word replaces it.
function menuKind(d) {
  if (d.drink) return { kind: 'drink', sure: DRINK_CAT.test(d.cat) };
  return SIDE_CAT.test(d.cat) ? { kind: 'side', sure: true } : { kind: 'meal', sure: false };
}

const dishName = (d) => d.name.split(VARIATION)[0];

// The rows for the prompt: what was ordered before, a drink cheaper than the one on offer, one dish of every
// restaurant, then discounts and a few normal-price items per restaurant. When there is too much, the dearest totals
// drop out.
function exportItems(data) {
  const totals = new Map();
  const total = (d) => totals.get(d) ?? (totals.set(d, basket([d], data.restaurants[d.rid]).total), totals.get(d));
  const byTotal = (a, b) => total(a) - total(b);
  const onOffer = new Set(data.deals.map((d) => `${d.rid}:${d.vid}`));
  const drinkOffer = {};
  for (const d of data.deals) if (d.drink) drinkOffer[d.rid] = Math.min(drinkOffer[d.rid] ?? Infinity, d.price / d.qty);
  const always = [], normal = [], counts = {};
  let asked = 0, found = 0;
  for (const r of Object.values(data.restaurants)) {
    const c = GM_getValue(menuKey(r.slug), null);
    if (menuExpired(c)) continue;
    counts[r.id] = orderedAt(r);
    r.hours = c.hours;
    asked += c.names?.length || 0;
    const items = Object.entries(c.items).filter(([, i]) => i.base > 0);
    found += items.filter(([, i]) => i.known).length;
    const free = items.filter(([vid]) => !onOffer.has(`${r.id}:${vid}`));
    const rest = [];
    for (const [vid, i] of free) {
      const d = toNormal(r.id, vid, i);
      if (i.known || (i.cheapDrink && i.base < drinkOffer[r.id])) always.push(d);
      else if (i.rank) rest.push(d);
    }
    rest.sort((x, y) => x.rank - y.rank).slice(0, NORMAL_PER_REST).forEach((d, n) => normal.push({ d, n }));
  }
  check('orders.match', asked < 5 || found, `${asked} ordered items, none found in the restaurants' menus`);
  // Every restaurant's best candidate comes before anybody's second.
  const normals = normal.sort((a, b) => a.n - b.n || byTotal(a.d, b.d)).map((x) => x.d);
  const deals = [...data.deals].sort(byTotal);
  const isMeal = (d) => menuKind(d).kind === 'meal';
  const covered = new Set(always.filter(isMeal).map((d) => d.rid));
  const first = new Map();
  for (const d of [...deals, ...normals]) {
    if (isMeal(d) && !covered.has(d.rid) && !(first.has(d.rid) && total(first.get(d.rid)) <= total(d))) first.set(d.rid, d);
  }
  const room = Math.max(0, CLAUDE_LIMIT - always.length);
  const firsts = new Set([...first.values()].sort(byTotal).slice(0, room));
  const left = room - firsts.size;
  const moreNormals = normals.filter((d) => !firsts.has(d));
  const keepFree = Math.min(moreNormals.length, Math.max(0, NORMAL_ROWS - (normals.length - moreNormals.length)));
  const moreDeals = deals.filter((d) => !firsts.has(d)).slice(0, Math.max(0, left - keepFree));
  const rows = [...always, ...firsts, ...moreDeals, ...moreNormals.slice(0, left - moreDeals.length)];
  for (const d of rows) {
    const n = counts[d.rid] || {};
    d.ordered = n[plainName(d.name)] || n[plainName(dishName(d))] || 0;
  }
  // By restaurant, alphabetically, so branches of a chain are neighbours; inside, sizes of a dish stay together at the
  // place of the cheapest one.
  const best = new Map();
  const dish = (d) => `${d.rid}:${dishName(d)}`;
  for (const d of rows) best.set(dish(d), Math.min(best.get(dish(d)) ?? Infinity, total(d)));
  const name = (d) => data.restaurants[d.rid].name;
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return rows.sort((a, b) => name(a).localeCompare(name(b), 'de') || cmp(a.rid, b.rid)
    || best.get(dish(a)) - best.get(dish(b)) || cmp(dishName(a), dishName(b)) || byTotal(a, b));
}

// Restaurant numbers in the prompt (R0, R1, …) are positions in this list.
const exportRests = (items) => [...new Set(items.map((d) => d.rid))];

const roundId = (at) => at.toString(36);

// Copying again in the same round gives the same rows, so an answer to either copy fits.
function roundRows(data) {
  let exp = GM_getValue('ld.export', null);
  if (exp?.v !== CLAUDE_VERSION || exp.at !== data.at) {
    exp = { v: CLAUDE_VERSION, at: data.at, items: exportItems(data) };
    // exportItems added the opening hours. Another tab may have scanned since: never put older data over newer.
    if (GM_getValue('ld.data', null)?.at === data.at) GM_setValue('ld.data', data);
    GM_setValue('ld.export', exp);
  }
  return exp.items;
}
