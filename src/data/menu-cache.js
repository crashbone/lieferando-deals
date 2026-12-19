// Only the variations that were on offer are kept, per restaurant. A new offered id that is missing triggers a refetch.
const menuKey = (slug) => `ld.menu.${slug}`;
const menuExpired = (c) => !c || c.v !== MENU_VERSION || Date.now() - c.at > MENU_TTL_H * 3600e3;

function cachedMenu(slug, ids) {
  const c = GM_getValue(menuKey(slug), null);
  if (menuExpired(c)) return null;
  return ids.every((id) => id in c.items) ? c.items : null;
}

// Delivery hours from the manifest: { Sunday: [["12:00", "22:30"]], ... }. Stored with the menu, so they cost no
// request of their own; menus cached before 1.1 carry none until they expire.
function deliveryHours(manifest) {
  const svc = (manifest?.RestaurantInfo?.RestaurantOpeningTimes || []).find((s) => /delivery/i.test(s.ServiceType));
  if (!svc) return null;
  return Object.fromEntries((svc.TimesPerDay || []).map((d) => [d.DayOfWeek, (d.Times || []).map((x) => [x.FromLocalTime, x.ToLocalTime])]));
}
const cachedHours = (slug) => { const c = GM_getValue(menuKey(slug), null); return menuExpired(c) ? null : c.hours || null; };

function cleanStorage() {
  for (const k of GM_listValues()) {
    if (k.startsWith('ld.menu.') && menuExpired(GM_getValue(k, null))) GM_deleteValue(k);
  }
  if (GM_getValue('ld.data', null)?.v !== DATA_VERSION) GM_deleteValue('ld.data');
  if (GM_getValue('ld.claude', null)?.v !== CLAUDE_VERSION) GM_deleteValue('ld.claude');
  if (!GM_getValue('ld.exportKeys', null)?.keys) GM_deleteValue('ld.exportKeys');
  GM_deleteValue('ld.ordersMode'); // the background-tab fallback is gone
  // Order details saved before the payment method was dropped still carry it.
  for (const k of GM_listValues()) {
    const d = k.startsWith('ld.od.') && GM_getValue(k, null);
    if (d && 'pay' in d) { delete d.pay; GM_setValue(k, d); }
  }
}

function indexMenu(items, manifest, wanted) {
  const catOf = new Map();
  for (const cat of (manifest.Menus || []).flatMap((m) => m.Categories || [])) {
    // Category ItemIds match Items[].Id exactly; both may carry a "|<suffix>".
    for (const id of cat.ItemIds || []) {
      const prev = catOf.get(id);
      if (!prev || (PROMO_CAT.test(prev) && !PROMO_CAT.test(cat.Name))) catOf.set(id, cat.Name);
    }
  }
  const out = {};
  for (const item of items.Items || []) {
    for (const v of item.Variations || []) {
      if (!wanted.has(v.Id) || out[v.Id]) continue;
      out[v.Id] = {
        name: v.Name ? `${item.Name} – ${v.Name}` : item.Name,
        desc: (item.Description || '').slice(0, 160),
        cat: catOf.get(item.Id) || '',
        base: v.BasePrice,
        img: item.ImageSources?.[0]?.Path?.replace('{transformations}', 'c_thumb,w_160/f_auto/q_auto') || '',
      };
    }
  }
  return out;
}
