const filterCount = () => ['pay', 'fee', 'mov'].filter((k) => state.f[k][0] > 0 || state.f[k][1] < FILTER_DEFAULT[k][1]).length
  + (state.f.kind !== 'meal') + (state.f.drink !== 'all') + (state.f.sort !== 'claude');

function passes(e, kinds, data) {
  const r = entryRest(e, data);
  const b = basket(entryItems(e), r);
  const inRange = (v, [lo, hi], max) => v >= lo && (hi >= max || v <= hi);
  const drinkOk = state.f.kind !== 'meal' || state.f.drink === 'all' || entryItems(e).some((d) => d.drink || d.withDrink) === (state.f.drink === 'with');
  return kinds.includes(state.f.kind) && drinkOk
    && inRange(b.total, state.f.pay, PAY_MAX) && inRange(b.fee, state.f.fee, FEE_MAX) && inRange(r.mov || 0, state.f.mov, MOV_MAX);
}

const SORTS = [['claude', 'sClaude'], ['total', 'sTotal'], ['pct', 'sPct'], ['fee', 'sFee'], ['mov', 'sMov'], ['km', 'sKm']];
// "claude" keeps the AI's order.
function sortEntries(list, data, key = state.f.sort) {
  if (key === 'claude') return list;
  const val = (e) => {
    const r = entryRest(e, data);
    const b = () => basket(entryItems(e), r);
    return key === 'total' ? b().total : key === 'pct' ? -Math.max(...entryItems(e).map((d) => d.pct || 0)) : key === 'fee' ? b().fee : key === 'mov' ? r.mov || 0 : r.km ?? Infinity;
  };
  return [...list].sort((a, b) => (val(a) - val(b)) * state.f.dir);
}

const fmtEur = (v, max) => (v >= max ? t('any') : euro(v).replace(',00', ''));

// Two thumbs on one track; quick chips set the upper end.
function rangeSection(title, key, max, step, quick) {
  const label = el('span', {});
  const a = el('input', { type: 'range', min: 0, max, step, value: state.f[key][0], ariaLabel: title });
  const b = el('input', { type: 'range', min: 0, max, step, value: state.f[key][1], ariaLabel: title });
  const fill = el('i', {});
  const chipsRow = el('div', { className: 'ld-qrow' });
  const sync = () => {
    let x = +a.value, y = +b.value;
    if (x > y) [x, y] = [y, x];
    state.f[key] = [x, y];
    label.textContent = x === 0 && y >= max ? t('any') : x === 0 ? t('upTo', { x: fmtEur(y, max) }) : `${fmtEur(x, max)} – ${fmtEur(y, max)}`;
    fill.style.left = (x / max) * 100 + '%';
    fill.style.width = ((y - x) / max) * 100 + '%';
    chipsRow.querySelectorAll('button').forEach((c) => c.classList.toggle('on', x === 0 && +c.dataset.v === y));
    saveFilters();
  };
  for (const [v, text] of quick) {
    const c = el('button', { className: 'ld-chip', onclick: () => { a.value = 0; b.value = v; sync(); } }, text);
    c.dataset.v = v;
    chipsRow.append(c);
  }
  a.oninput = b.oninput = sync;
  // The lists re-render once the thumb is let go, not on every step.
  a.onchange = b.onchange = () => renderBody();
  const sec = el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, title), label), chipsRow,
    el('div', { className: 'ld-dual' }, el('span', { className: 'ld-track' }, fill), a, b));
  sync();
  chipsRow.addEventListener('click', () => renderBody());
  return sec;
}

function seg(items, value, onpick, cls = '') {
  return el('div', { className: 'ld-seg ' + cls }, items.map(([v, text]) => el('button', { className: v === value ? 'on' : '', onclick: () => onpick(v) }, text)));
}

function drawer() {
  const close = () => { state.drawer = false; render(); };
  const q = (v) => '≤ ' + euro(v).replace(',00', '');
  return [
    el('div', { className: 'ld-back', onclick: close }),
    el('aside', { className: 'ld-drawer', ariaLabel: t('filterTitle') },
      el('div', { className: 'ld-dhead' }, el('b', {}, t('filterTitle')), el('button', { className: 'ld-btn quiet', onclick: close }, t('close'))),
      el('div', { className: 'ld-dbody' },
        el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('sort')),
          state.f.sort !== 'claude' && el('button', { className: 'ld-btn quiet', onclick: () => { state.f.dir *= -1; saveFilters(); render(); } }, state.f.dir > 0 ? t('asc') : t('desc'))),
          seg(SORTS.map(([v, k]) => [v, t(k)]), state.f.sort, (v) => { state.f.sort = v; saveFilters(); render(); }, 'ld-wrap')),
        el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('kind'))),
          seg([['meal', t('kMeal')], ['side', t('kSide')], ['drink', t('kDrink')]], state.f.kind, (v) => { state.f.kind = v; saveFilters(); render(); })),
        state.f.kind === 'meal' && el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('drink'))),
          seg([['all', t('dAll')], ['none', t('dNone')], ['with', t('dWith')]], state.f.drink, (v) => { state.f.drink = v; saveFilters(); render(); })),
        rangeSection(t('pay'), 'pay', PAY_MAX, 0.5, [[10, q(10)], [12.5, q(12.5)], [15, q(15)], [20, q(20)], [PAY_MAX, t('anyChip')]]),
        rangeSection(t('fee'), 'fee', FEE_MAX, 0.5, [[0, t('freeChip')], [1, q(1)], [2, q(2)], [3, q(3)], [FEE_MAX, t('anyChip')]]),
        rangeSection(t('mov'), 'mov', MOV_MAX, 1, [[10, q(10)], [15, q(15)], [20, q(20)], [MOV_MAX, t('anyChip')]])),
      el('div', { className: 'ld-dfoot' },
        el('button', { className: 'ld-btn ghost', onclick: () => { state.f = structuredClone(FILTER_DEFAULT); saveFilters(); render(); } }, t('reset')),
        el('span', { className: 'ld-grow' }),
        el('button', { className: 'ld-btn primary', onclick: close }, t('done')))),
  ];
}
