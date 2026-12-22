// The AI decides tiers, themes and combinations; code only supplies data and computed totals.
// Prompt layout follows Anthropic's prompting guide: long data first in XML tags, instructions and format last.
// Ids in the prompt are row indexes into ld.export.items, which is also everything the section can show.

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

function dataBlock(data, items) {
  const clean = (s) => String(s).replace(/[\t\n]+/g, ' ');
  const out = [];
  let rid = null, dish = null, no = -1;
  items.forEach((d, i) => {
    const r = data.restaurants[d.rid];
    if (d.rid !== rid) {
      rid = d.rid; dish = null; no++;
      out.push('', `## R${no} ${[r.name, r.cuisines.join('/'), `minimum order ${(r.mov || 0).toFixed(2)}`, `delivery ${basket([], r).fee.toFixed(2)}`,
        r.km != null && `${(r.km / 1000).toFixed(1)} km`].filter(Boolean).map(clean).join(' | ')}`);
    }
    if (dishName(d) !== dish) {
      dish = dishName(d);
      const n = items.filter((x) => x.rid === rid && dishName(x) === dish).length;
      if (n > 1) out.push(`${clean(dish)} (one dish, ${n} offers or sizes):`);
    }
    const b = basket([d], r);
    out.push([i, d.name, d.cat, menuKind(d).kind + (d.withDrink ? '+drink' : ''), d.price.toFixed(2), (d.base * d.qty).toFixed(2), badge(d), condition(d),
      b.total.toFixed(2), b.gap.toFixed(2), d.ordered || ''].map(clean).join('\t'));
  });
  return `<data>
id\titem\tmenu_category\ttype\tprice_eur\tregular_eur\toffer\tcondition\tbasket_total_eur\tmin_order_gap_eur\ttimes_i_ordered_it
${out.join('\n')}
</data>`;
}

function claudeExport(data) {
  return `${dataBlock(data, roundRows(data))}

${orderHistory(data)}<context>
Today is ${new Date().toLocaleDateString('de-DE')}. The data above lists, grouped by restaurant, the current discounts from delivery restaurants near me, including drinks and free-item offers, and also items at their normal price (empty offer column): what I ordered before and the best-value dishes of each restaurant.
I want to eat well for as little money as possible: a full meal for about 4 € is a great find. basket_total_eur is what I really pay for that item alone, already including the minimum order value, the delivery fee and Lieferando's service fee, so compare by it, not by price_eur or by the size of the discount: a normal 10 € menu can beat one reduced from 20 € to 10 €. min_order_gap_eur is how much more I must add to reach the minimum order; adding something up to that amount costs me nothing extra. All numbers are computed exactly; never recompute them.
When <order_history> is present, it shows what I actually like: lean towards those restaurants, dishes and cuisines, and towards new places that are similar to them. Something I often order may be rated well at its normal price.
The result becomes a page that I scan quickly: tabs for all products and for the discounted ones, each split into your three tiers, plus your themes.
</context>

<instructions>
The grouping, the ready-made types and the steps below exist only to get you to the answer faster. They are help, not strict rules: when you see a quicker way to an equally good result, take it. Strict are only the output format, correct ids, and that meals of a combination come from the same restaurant.

1. Chains first: when several branches of the same chain are listed (they are neighbours in the list), decide on one and leave the others out of everything. Prefer the branch with the discounts; when that does not decide it, the one with the lower totals, then the lower delivery fee or shorter distance. Put the R numbers of the branches you drop into "skip". Different restaurants that only sound alike are not a chain.
2. "type" is already filled in from the restaurant's own menu, so do not classify again. Only where you are sure it is wrong, put the id into "types" under what it really is: "meal" (filling on its own), "side" (side dish, dip, snack, dessert, small item) or "drink". A small burger listed as a side may really be one: when in doubt, leave it.
3. Rate the meals in three tiers: "top" (must not be missed today, 4 to 12 items, fewer or none on a weak day), "good" (10 to 25) and "ok" (not bad, 10 to 30). Best first inside each tier, an id in one tier only, at most two per restaurant in "top". Include discounted and normal-price items alike. Offers or sizes of one dish are listed together: judge them as one dish and rate only the best one or two. Leave the rest unrated. The page shows sides and drinks apart from meals, so rate those only as part of a combination (step 4).
4. Small discounted things are not worth an order by themselves. For a side or drink whose offer is really attractive, make a combination: "add" is its id, "with" are the 3 meals from the SAME restaurant (same group in the list) that fit it best (fewer if there are not 3), the best first, and "tiers" rates each of these meals together with it: 1 top, 2 good, 3 ok. 15 combinations is the upper limit, not a goal: few or none is normal, never fill up with weak ones. If the restaurant has a normal-price drink that is cheaper than the discounted one, use the cheaper one as "add". To place a combination in a tier list or theme, put its "add" id there.
5. Make 2 to 4 themes of your own, not Lieferando's cuisines or menu categories. When <order_history> is present, the first is the food I like, built from what I order. Add a niche theme when something in today's data stands out. Only when it has at least 3 strong items; an item may appear in several themes. Do not make themes for all products or all discounts; the page has those.
6. Theme titles: ${LANG_NAME[lang()]}, at most 4 words, plain text without emoji.
</instructions>

<examples>
These show the shape only; write the titles in the language asked for above.
<example>{"add":99,"with":[12,40,7],"tiers":[1,2,2]}</example>
<example>{"title":"Your burger favourites","ids":[3,18,22]}</example>
<example>{"title":"Filling under 12 €","ids":[51,99,64]}</example>
</examples>

<output_format>
Your whole answer is one Markdown code block (three backticks, language json) containing only this JSON object, so that I can copy it with one click. No text before or after it, and never the JSON as plain text. Copy "round" exactly:
\`\`\`json
{"round":"${roundId(data.at)}","top":[12,99],"good":[40],"ok":[7],"combos":[{"add":99,"with":[12,40,7],"tiers":[1,2,2]}],"themes":[{"title":"Your burger favourites","ids":[3,18,22]}],"types":{"meal":[],"side":[51],"drink":[]},"skip":[8]}
\`\`\`
</output_format>`;
}
