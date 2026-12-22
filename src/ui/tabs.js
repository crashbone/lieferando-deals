// Main tabs: all products and the discounted ones (made by code, each split into the AI's tiers), then the AI's themes.
// "All" is what the prompt contained, not every item the scan saw: nobody told dips from meals in the rest.
function buildEntries(data) {
  const ai = claudeResult();
  const items = exported().items;
  const tierOf = new Map(ai.tiers.flatMap((ids, n) => ids.map((id) => [id, n])));
  const pos = new Map(ai.tiers.flat().map((id, n) => [id, n]));
  const typed = new Map(Object.entries(ai.types).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));
  // A dropped chain branch disappears, except for what the AI used anyway and what was ordered there before.
  const skip = new Set(ai.skip);
  const used = new Set([...tierOf.keys(), ...ai.themes.flatMap((s) => s.ids), ...ai.combos.flatMap((c) => [c.add, ...c.meals.map((m) => m.id)])]);
  const byId = new Map(); // row number -> entry; a combination stands under its small item's number
  items.forEach((d, i) => {
    if (skip.has(d.rid) && !used.has(i) && !d.ordered) return;
    const menu = menuKind(d), kind = typed.get(i) || menu.kind;
    // The AI never overrules the restaurant silently: the item stays under both kinds and the card names its category.
    const both = menu.sure && kind !== menu.kind;
    byId.set(i, [{ e: { id: String(i), meals: [{ d, tier: tierOf.get(i) ?? null }], note: both ? t('inMenu', { x: d.cat }) : '' }, kinds: both ? [kind, menu.kind] : [kind] }]);
  });
  for (const c of ai.combos) {
    const meals = c.meals.map((m) => ({ d: items[m.id], tier: m.tier }));
    // The tier list is where the AI placed the whole card, so it decides for the meal shown first.
    if (tierOf.has(c.add)) meals[0].tier = tierOf.get(c.add);
    byId.get(c.add)[0].e.meals[0].tier = null;
    byId.get(c.add).push({ e: { id: 'c' + c.add, meals, add: items[c.add] }, kinds: ['meal'] });
  }
  const pick = (ids) => ids.flatMap((id) => byId.get(id) || []).filter((x) => passes(x.e, x.kinds, data)).map((x) => x.e);
  const order = [...byId.keys()].sort((a, b) => (pos.get(a) ?? Infinity) - (pos.get(b) ?? Infinity) || a - b);
  return { all: pick(order), themes: ai.themes.map((s) => ({ title: s.title, list: pick(s.ids) })) };
}

function tabsFor(data) {
  const { all, themes } = buildEntries(data);
  const onSale = (e) => [e.add, ...e.meals.map((m) => m.d)].some((d) => d?.pct > 0);
  return [
    { id: 'all', title: t('allTab'), list: all, tiers: true },
    { id: 'sale', title: t('saleTab'), list: all.filter(onSale), tiers: true },
    ...themes.map((s, i) => ({ id: 'theme' + i, title: s.title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, ''), list: s.list })),
  ].filter((x) => x.list.length);
}

function tabStrip(tabs, cur) {
  return el('div', { className: 'ld-tabs', role: 'tablist' }, tabs.map((x) => el('button', {
    className: x === cur ? 'act' : '', role: 'tab', ariaSelected: String(x === cur),
    onclick: () => { state.tab = x.id; state.sub = null; renderBody(); },
  }, x.title)));
}
