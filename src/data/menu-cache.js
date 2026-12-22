// Per restaurant only what can be shown is kept: offered variations, items ordered before, the best normal-price
// candidates and the cheapest drink. An offered id or an ordered name the entry has not seen triggers a refetch.
const VARIATION = ' – '; // between item and variation name
const menuKey = (slug) => `ld.menu.${slug}`;
const menuExpired = (c) => !c || c.v !== MENU_VERSION || Date.now() - c.at > MENU_PLAIN_TTL_H * 3600e3;

function cachedMenu(slug, ids, ordered = []) {
  const c = GM_getValue(menuKey(slug), null);
  if (menuExpired(c) || (ids.length && Date.now() - c.at > MENU_TTL_H * 3600e3)) return null;
  return ids.every((id) => id in c.items) && ordered.every((n) => c.names?.includes(n)) ? c.items : null;
}

// Delivery hours from the manifest: { Sunday: [["12:00", "22:30"]], ... }. Stored with the menu, so they cost no
// request of their own; a restaurant without a cached menu has none.
function deliveryHours(manifest) {
  const svc = (manifest?.RestaurantInfo?.RestaurantOpeningTimes || []).find((s) => /delivery/i.test(s.ServiceType));
  if (!svc) return null;
  return Object.fromEntries((svc.TimesPerDay || []).map((d) => [d.DayOfWeek, (d.Times || []).map((x) => [x.FromLocalTime, x.ToLocalTime])]));
}

function cleanStorage() {
  for (const k of GM_listValues()) {
    if (k.startsWith('ld.menu.') && menuExpired(GM_getValue(k, null))) GM_deleteValue(k);
  }
  if (GM_getValue('ld.data', null)?.v !== DATA_VERSION) GM_deleteValue('ld.data');
  if (GM_getValue('ld.claude', null)?.v !== CLAUDE_VERSION) GM_deleteValue('ld.claude');
  if (GM_getValue('ld.export', null)?.v !== CLAUDE_VERSION) GM_deleteValue('ld.export');
  GM_deleteValue('ld.exportKeys'); // now ld.export
  GM_deleteValue('ld.ordersMode'); // the background-tab fallback is gone
  // Order details saved before the payment method was dropped still carry it.
  for (const k of GM_listValues()) {
    const d = k.startsWith('ld.od.') && GM_getValue(k, null);
    if (d && 'pay' in d) { delete d.pay; GM_setValue(k, d); }
  }
}

const isDrink = (name, cat) => DRINK_CAT.test(cat) || (DRINK_NAME.test(name) && !/pizza|burger|menü|box/i.test(name));

function indexMenu(items, manifest, wanted, r, ordered) {
  const catOf = new Map();
  for (const cat of (manifest.Menus || []).flatMap((m) => m.Categories || [])) {
    // Category ItemIds match Items[].Id exactly; both may carry a "|<suffix>".
    for (const id of cat.ItemIds || []) {
      const prev = catOf.get(id);
      if (!prev || (PROMO_CAT.test(prev) && !PROMO_CAT.test(cat.Name))) catOf.set(id, cat.Name);
    }
  }
  const out = {};
  const keep = (item, v) => (out[v.Id] ||= {
    name: v.Name ? `${item.Name}${VARIATION}${v.Name}` : item.Name,
    desc: (item.Description || '').slice(0, 160),
    cat: catOf.get(item.Id) || '',
    base: v.BasePrice,
    img: item.ImageSources?.[0]?.Path || '', // still with {transformations}, see imgUrl()
  });
  const normal = [];
  let drink = null;
  for (const item of items.Items || []) {
    const cat = catOf.get(item.Id) || '';
    const vars = item.Variations || [];
    vars.forEach((v) => wanted.has(v.Id) && keep(item, v));
    // One variation (the cheapest) stands for the item at its normal price.
    const v = vars.filter((x) => x.BasePrice > 0 && !x.DealOnly).sort((a, b) => a.BasePrice - b.BasePrice)[0];
    if (!v) continue;
    // The size ordered before, when the order names one; else the cheapest.
    const sizes = vars.filter((x) => x.BasePrice > 0 && x.Name && ordered.includes(plainName(item.Name + x.Name)));
    if (sizes.length) sizes.forEach((x) => { keep(item, x).known = true; });
    else if (ordered.includes(plainName(item.Name))) keep(item, v).known = true;
    if (isDrink(item.Name, cat)) {
      if (!drink || v.BasePrice < drink.v.BasePrice) drink = { item, v };
    } else if (v.BasePrice >= NORMAL_MIN) normal.push({ item, v, cat, total: basket([{ price: v.BasePrice }], r).total });
  }
  if (drink) keep(drink.item, drink.v).cheapDrink = true;
  // Below the minimum order value every item costs the same in the end, so among equal totals the dearer item is more
  // food for the money. At most two per menu category, or one page of similar pizzas would fill the list.
  normal.sort((a, b) => a.total - b.total || b.v.BasePrice - a.v.BasePrice);
  const perCat = {};
  let rank = 0;
  for (const n of normal) {
    if (rank >= NORMAL_KEEP) break;
    if ((perCat[n.cat] = (perCat[n.cat] || 0) + 1) > 2) continue;
    keep(n.item, n.v).rank = ++rank;
  }
  return out;
}

// Reads one restaurant's menu (2 requests) and caches it. Returns the cache entry.
async function fetchMenu(r, wanted = new Set()) {
  const ordered = orderedNames(r);
  const [items, manifest] = await Promise.all([
    getJson(`${MENU_CDN}/${r.slug}_de_items.json`), getJson(`${MENU_CDN}/${r.slug}_de_manifest.json`),
  ]);
  if (!Array.isArray(items?.Items)) throw new Error(`Items missing in ${r.slug}`);
  const entry = { v: MENU_VERSION, at: Date.now(), items: indexMenu(items, manifest, wanted, r, ordered), hours: deliveryHours(manifest), names: ordered };
  GM_setValue(menuKey(r.slug), entry);
  return entry;
}
