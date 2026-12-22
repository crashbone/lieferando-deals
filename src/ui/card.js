// Closing time of the delivery window that contains now (restaurant local time = browser time in Germany).
// A window ending at or after midnight ("02:00" < "12:00") closes on the next day.
function closesAt(r, now = new Date()) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const mins = (s) => { const [h, m] = s.split(':'); return +h * 60 + +m; };
  const cur = now.getHours() * 60 + now.getMinutes();
  for (const back of [0, 1]) {
    const day = days[(now.getDay() + 7 - back) % 7];
    for (const [from, to] of r.hours?.[day] || []) {
      let a = mins(from) - back * 1440, b = mins(to) - back * 1440;
      if (b <= a) b += 1440;
      if (cur >= a && cur < b) {
        const d = new Date(now); d.setHours(0, 0, 0, 0); d.setMinutes(b);
        return d;
      }
    }
  }
  return null;
}

const km = (m) => (m / 1000).toFixed(1).replace('.', ',') + ' km';

function closing(r) {
  const at = closesAt(r);
  if (!at) return null;
  const hhmm = at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return el('span', { className: at - Date.now() <= 60 * 60e3 ? 'ld-closing ld-soon' : 'ld-closing' }, t('closes', { x: hhmm }));
}

// An entry is what one card shows: { id, meals: [{ d, tier }], add, note }. `add` is the small item of a combination;
// then `meals` holds up to three meals to choose from.
const entryItems = (e, meal = e.meals[0]) => (e.add ? [meal.d, e.add] : [meal.d]);
const entryRest = (e, data) => data.restaurants[e.meals[0].d.rid];
const shownMeals = (e) => (state.shown[e.id] || e.meals.map((_, i) => i)).map((i) => e.meals[i]);

const qtyPrefix = (d) => (d.qty > 1 ? t('qty', { n: d.qty }) : '');

// Three-part line on the card's top edge plus the paper tag.
const tierMark = (tier) => [
  el('span', { className: `ld-tl t${tier}`, ariaHidden: 'true' }, [0, 1, 2].map((i) => el('i', { className: i < 3 - tier ? 'f' : '' }))),
  el('span', { className: `ld-tt t${tier}` }, t('tier' + tier)),
];

function priceRow(d, note) {
  const free = d.type === 'FreeItem';
  return el('div', { className: 'ld-p' },
    d.pct > 0 && el('span', { className: 'ld-tag' }, badge(d)),
    d.pct > 0 && el('s', {}, euro(d.base * (free ? 1 : d.qty))),
    !free && el('span', { className: 'ld-price' }, qtyPrefix(d) + euro(d.price)),
    free && condition(d) && el('span', { className: 'ld-cond' }, condition(d)),
    d.ordered > 0 && el('span', { className: 'ld-cond' }, t('ordered', { n: d.ordered })),
    d.withDrink && el('span', { className: 'ld-cond' }, t('withDrink')),
    note && el('span', { className: 'ld-cond', title: note }, note));
}

function addRow(d, r) {
  const price = d.price ? euro(d.price) : t('free');
  return el('div', { className: 'ld-add' }, photo(d, r, 160), el('span', { className: 'ld-an', title: d.name }, `+ ${qtyPrefix(d)}${d.name}`),
    d.pct > 0 ? [el('s', {}, euro(d.base * d.qty)), el('span', { className: 'ld-tag' }, price)] : el('b', {}, price));
}

function cardParts(e, data, mark, onpick) {
  const r = entryRest(e, data);
  const [meal, ...alts] = shownMeals(e);
  const d = meal.d;
  const b = basket(entryItems(e, meal), r);
  return [
    // The link covers the card and sits beside the buttons: buttons inside a link are not valid HTML.
    el('a', { className: 'ld-link', href: `/speisekarte/${r.slug}`, target: '_blank', title: d.name, ariaLabel: `${d.name}, ${r.name}` }),
    el('div', { className: 'ld-pic' }, photo(d, r), mark && meal.tier != null && tierMark(meal.tier),
      alts.length > 0 && el('div', { className: 'ld-alts' }, alts.map((m, i) => {
        const sum = euro(basket(entryItems(e, m), r).total);
        const label = t('swapTo', { x: m.d.name, y: sum });
        return el('button', { className: 'ld-alt', title: label, ariaLabel: label, onclick: () => onpick(i + 1) }, photo(m.d, r, 160), el('span', {}, sum));
      }))),
    el('div', { className: 'ld-body' },
      el('div', { className: e.add ? 'ld-n ld-one' : 'ld-n' }, d.name),
      el('div', { className: 'ld-meta-row' },
        el('span', { className: 'ld-rn' }, r.name),
        r.rating != null && el('span', {}, `★ ${r.rating}`),
        r.km != null && el('span', {}, km(r.km)),
        el('span', {}, `Min. ${euro(r.mov || 0)}`),
        el('span', {}, b.fee ? t('delivery', { x: euro(b.fee) }) : t('freeDelivery')),
        closing(r)),
      priceRow(d, e.note),
      e.add && addRow(e.add, r),
      el('div', { className: 'ld-total' }, el('span', {}, t('total')), el('span', {}, euro(b.total)))),
  ];
}

function card(e, data, mark) {
  const node = el('div', { className: 'ld-card' });
  const fill = () => node.replaceChildren(...cardParts(e, data, mark, pick));
  // Another meal takes the big photo's place; the one shown so far moves into its tile.
  const pick = (k) => {
    const order = [...(state.shown[e.id] || e.meals.map((_, i) => i))];
    [order[0], order[k]] = [order[k], order[0]];
    state.shown[e.id] = order;
    const old = node.querySelector('.ld-pic > .ld-img');
    const thumb = node.querySelectorAll('.ld-alt')[k - 1].querySelector('img')?.currentSrc;
    fill();
    slidePhoto(node.querySelector('.ld-pic'), old, thumb);
    node.querySelectorAll('.ld-alt')[k - 1].focus({ preventScroll: true });
  };
  fill();
  return node;
}
