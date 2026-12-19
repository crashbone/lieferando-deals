// Claude decides the sections; code only supplies data and computed totals.
// Prompt layout follows Anthropic's prompting guide: long data first in XML tags, instructions and format last.
// Ids in the prompt are row indexes; the mapping to deal keys is stored with the export.

function badge(d) {
  if (d.type === 'ItemLevelDiscount') return `−${d.pct}%`;
  if (d.type === 'Bogof' || d.type === 'BogofMixMatch') return '2 für 1';
  if (d.type === 'FixedPriceBundle') return `${d.qty} für ${euro(d.price)}`;
  if (d.type === 'FreeItem') return 'Gratis';
  return d.offer.slice(0, 18);
}

function condition(d) {
  if (d.minSpend) return `ab ${euro(d.minSpend)}`;
  if (d.type === 'FreeItem') return 'mit anderem Produkt';
  if (d.qty > 1) return `${d.qty} Stück`;
  return '';
}

// Past orders as two small tables: which restaurants and which items get ordered. Cuisines come from the scan when the
// restaurant is still in it (matched by slug, else by name).
function orderHistory(data) {
  const orders = Object.values(ordersStore().list).map((o) => ({ ...o, d: orderDetail(o.id) })).filter((o) => o.d);
  if (!orders.length) return '';
  const byName = new Map(Object.values(data.restaurants).map((r) => [r.name.toLowerCase(), r]));
  const bySlug = new Map(Object.values(data.restaurants).map((r) => [r.slug, r]));
  const clean = (s) => String(s).replace(/[\t\n]+/g, ' ');
  const day = (t) => new Date(t).toLocaleDateString('de-DE');
  const rest = new Map();
  const dish = new Map();
  for (const o of orders) {
    const name = o.d.rest || o.rest;
    const r = rest.get(name) || { name, n: 0, sum: 0, last: 0, cuisine: (bySlug.get(o.d.slug) || byName.get(name.toLowerCase()))?.cuisines.join('/') || '' };
    r.n++; r.sum += o.total; r.last = Math.max(r.last, o.at);
    rest.set(name, r);
    for (const i of o.d.items) {
      const k = `${i.name}\t${name}`;
      dish.set(k, (dish.get(k) || 0) + i.qty);
    }
  }
  const rRows = [...rest.values()].sort((a, b) => b.n - a.n).map((r) => [r.name, r.cuisine, r.n, day(r.last), (r.sum / r.n).toFixed(2)].map(clean).join('\t'));
  const dRows = [...dish].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => `${k}\t${n}`);
  return `<order_history>
My last ${orders.length} orders, ${day(Math.min(...orders.map((o) => o.at)))} to ${day(Math.max(...orders.map((o) => o.at)))}.
restaurant\tcuisine\torders\tlast_order\tavg_paid_eur
${rRows.join('\n')}

item\trestaurant\ttimes_ordered
${dRows.join('\n')}
</order_history>

`;
}

function claudeExport(data) {
  const rows = [...data.deals].sort((a, b) => basket(a, data.restaurants[a.rid]).total - basket(b, data.restaurants[b.rid]).total).slice(0, CLAUDE_LIMIT);
  GM_setValue('ld.exportKeys', { at: data.at, keys: rows.map((d) => d.key) });
  const clean = (s) => String(s).replace(/[\t\n]+/g, ' ');
  const lines = rows.map((d, i) => {
    const r = data.restaurants[d.rid];
    const b = basket(d, r);
    return [i, d.name, r.name, r.cuisines.join('/'), d.cat, d.price.toFixed(2), (d.base * d.qty).toFixed(2), badge(d), condition(d),
      b.total.toFixed(2), b.gap.toFixed(2), b.fee.toFixed(2), d.drink ? 'drink' : d.withDrink ? 'incl-drink' : ''].map(clean).join('\t');
  });
  return `<data>
id\titem\trestaurant\tcuisine\tmenu_category\tprice_eur\tregular_eur\toffer\tcondition\tbasket_total_eur\tmin_order_gap_eur\tdelivery_eur\tdrink
${lines.join('\n')}
</data>

${orderHistory(data)}<context>
Today is ${new Date().toLocaleDateString('de-DE')}. The data above lists every current discount from delivery restaurants near me, including drinks and free-item offers.
I want to eat well for as little money as possible: a full meal for about 4 € is a great find. basket_total_eur is what I really pay for that item alone, already including the minimum order value, the delivery fee and Lieferando's service fee, so compare deals by it, not by price_eur. min_order_gap_eur is how much more I must add to reach the minimum order. All numbers are computed exactly; never recompute them.
When <order_history> is present, it shows what I actually like: lean towards those restaurants, dishes and cuisines, and towards new places that are similar to them.
The result becomes the sections of a deals page that I scan quickly, so each section must be easy to grasp at a glance.
</context>

<instructions>
1. Decide the sections yourself, 5 or 6 in total. The first one is the best picks: the 8–12 deals I should look at first, at most one per restaurant, weighing price and my order history. Do not make a section with all deals; the page adds that itself.
2. The other sections are your own themes, not Lieferando's cuisines or menu categories. When <order_history> is present, one of them is the food I like, built from what I order (for example döner, burgers, chicken dishes). Add a niche theme when something in today's data stands out, for example great deals above 20 € or something seasonal. Only create a section when it has at least 3 strong items; an item may appear in several sections.
3. Section titles: ${LANG_NAME[lang()]}, at most 4 words, plain text without emoji.
4. Order the items in each section best first.
5. Tag every item id from the data exactly once: "meal" (a full meal for one person or more), "side" (side dish, dip, snack, dessert, small item) or "drink".
</instructions>

<examples>
These show the shape only; write the titles in the language asked for above.
<example>{"title":"Best picks","ids":[12,40,7]}</example>
<example>{"title":"Your burger favourites","ids":[3,18,22]}</example>
<example>{"title":"Big deals above 20 €","ids":[51,9,64]}</example>
</examples>

<output_format>
Respond directly with only this JSON object, no preamble, no code fence:
{"sections":[{"title":"Best picks","ids":[12,40,7]}],"meal":[12,40],"side":[7],"drink":[99]}
</output_format>`;
}

function claudeImport(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no JSON object found');
  const json = JSON.parse(text.slice(start, end + 1));
  if (!Array.isArray(json.sections)) throw new Error('"sections" missing');
  const exp = GM_getValue('ld.exportKeys', null);
  if (!exp?.keys) throw new Error('copy the prompt first');
  const toKeys = (ids) => (Array.isArray(ids) ? ids : []).map((i) => exp.keys[i]).filter(Boolean);
  GM_setValue('ld.claude', {
    v: CLAUDE_VERSION, basedOn: exp.at, at: Date.now(),
    sections: json.sections.map((s) => ({ title: String(s.title || '').slice(0, 40), keys: toKeys(s.ids) })).filter((s) => s.keys.length),
    meal: toKeys(json.meal), side: toKeys(json.side), drink: toKeys(json.drink),
  });
}
