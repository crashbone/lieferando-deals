// A "round" is one scan plus the Claude answer made from it. It is valid for ROUND_MIN minutes after the scan;
// then the section hides the deals until the user restarts from the ring (or picks "show anyway").
// Deals show only when the round is complete: scanned, prompt copied, answer applied.
const FILTER_DEFAULT = { pay: [0, PAY_MAX], fee: [0, FEE_MAX], mov: [0, MOV_MAX], drink: 'all', sort: 'claude', dir: 1 };
const state = {
  progress: null, message: '', drawer: false, pair: 0, page: {}, anim: 0, anywayFor: 0,
  f: { ...FILTER_DEFAULT, ...GM_getValue('ld.filters', {}) },
};
let section = null;

const saveFilters = () => GM_setValue('ld.filters', state.f);
const claudeResult = () => {
  const c = GM_getValue('ld.claude', null);
  return c?.v === CLAUDE_VERSION ? c : null;
};
const minutesLeft = (data) => Math.max(0, Math.ceil(ROUND_MIN - (Date.now() - data.at) / 60e3));

// 0 scan, 1 copy the prompt, 2 paste the answer, 3 ready.
function stage(data) {
  if (!data || state.progress != null) return 0;
  const c = claudeResult();
  if (c && c.basedOn === data.at) return 3;
  return GM_getValue('ld.exportKeys', null)?.at === data.at ? 2 : 1;
}

function restart() {
  GM_deleteValue('ld.claude');
  GM_deleteValue('ld.exportKeys');
  state.anywayFor = 0;
  state.message = '';
  state.pair = 0;
  state.page = {};
  refresh(true);
}

// Dish photo, then the restaurant logo, then a plain tile with the restaurant name: some menu image URLs do not load.
function photo(d, r) {
  const fallback = () => el('div', { className: 'ld-img ld-noimg' }, r.name);
  const srcs = [d.img, r.logo].filter(Boolean);
  if (!srcs.length) return fallback();
  const img = el('img', { className: 'ld-img', src: srcs.shift(), loading: 'lazy', alt: '' });
  img.onerror = () => (srcs.length ? (img.src = srcs.shift()) : img.replaceWith(fallback()));
  return img;
}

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

function card(d, data) {
  const r = data.restaurants[d.rid];
  const b = basket(d, r);
  const free = d.type === 'FreeItem';
  return el('a', { className: 'ld-card', href: `/speisekarte/${r.slug}`, target: '_blank', title: d.name },
    photo(d, r),
    el('div', { className: 'ld-body' },
      el('div', { className: 'ld-n' }, d.name),
      el('div', { className: 'ld-meta-row' },
        el('span', { className: 'ld-rn' }, r.name),
        r.rating != null && el('span', {}, `★ ${r.rating}`),
        r.km != null && el('span', {}, km(r.km)),
        el('span', {}, `Min. ${euro(r.mov || 0)}`),
        el('span', {}, b.fee ? t('delivery', { x: euro(b.fee) }) : t('freeDelivery')),
        closing(r)),
      el('div', { className: 'ld-p' },
        el('span', { className: 'ld-tag' }, badge(d)),
        el('s', {}, euro(d.base * (free ? 1 : d.qty))),
        !free && el('span', { className: 'ld-price' }, (d.qty > 1 ? t('qty', { n: d.qty }) : '') + euro(d.price)),
        free && condition(d) && el('span', { className: 'ld-cond' }, condition(d)),
        d.withDrink && el('span', { className: 'ld-cond' }, t('withDrink'))),
      el('div', { className: 'ld-total' }, el('span', {}, t('total')), el('span', {}, euro(b.total)))));
}

const cols = () => { const w = section?.clientWidth || 1000; return w >= 1100 ? 4 : w >= 720 ? 3 : 2; };

// ---------- ring: time left in the round; also the restart button ----------
const RING_C = 2 * Math.PI * 34;
const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => { const n = document.createElementNS(SVG_NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
const reloadIcon = () => svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'ld-ico' },
  svg('path', { d: 'M20 11a8 8 0 1 0-2.3 5.7' }), svg('path', { d: 'M20 4v7h-7' }));

function ring(data) {
  const busy = state.progress != null;
  const btn = el('button', { className: 'ld-ring', onclick: () => !busy && restart(), disabled: busy || !readAddress() || blockedUntil() > Date.now() },
    svg('svg', { viewBox: '0 0 80 80' }, svg('circle', { class: 't', cx: 40, cy: 40, r: 34 }), svg('circle', { class: 'f', cx: 40, cy: 40, r: 34 })),
    el('b', {}, el('span', { className: 'ld-num' }), reloadIcon()),
    el('span', { className: 'ld-tip', role: 'tooltip' }, t('restart')));
  updateRing(btn, data);
  return btn;
}

// Called every second by mount.js; touches only the ring.
function updateRing(btn = section?.querySelector('.ld-ring'), data = roundData()) {
  if (!btn) return;
  const busy = state.progress != null;
  const left = data && !busy ? minutesLeft(data) : 0;
  const frac = busy ? state.progress : data ? left / ROUND_MIN : 0;
  btn.querySelector('.f').style.strokeDasharray = RING_C;
  btn.querySelector('.f').style.strokeDashoffset = RING_C * (1 - frac);
  const num = btn.querySelector('.ld-num');
  const text = busy ? `${Math.round(state.progress * 100)}%` : data ? `${left}${t('minShort')}` : '';
  if (num.textContent !== text) num.replaceChildren(busy ? text : data ? String(left) : '', !busy && data ? el('i', {}, t('minShort')) : '');
  btn.classList.toggle('ld-late', !!data && !busy && left <= 5);
  btn.classList.toggle('ld-expired', !!data && !busy && left === 0);
  btn.setAttribute('aria-label', busy ? t('scanning') : t('restart') + (data ? `, ${t('minLeft', { n: left })}` : ''));
}

// ---------- steps ----------
function stepLine(cur) {
  return el('div', { className: 'ld-steps' }, ['s1', 's2', 's3'].flatMap((k, i) => [
    i > 0 && el('span', { className: 'ld-dash' + (i <= cur ? ' ok' : '') }),
    el('span', { className: 'ld-sn' + (i < cur ? ' done' : i === cur ? ' now' : '') }, String(i + 1)),
    el(i === cur ? 'b' : 'span', {}, t(k)),
  ]));
}

function stepCard(cur, data) {
  const head = (title) => [el('span', { className: 'ld-meta' }, t('step', { n: cur + 1 })), el('b', { className: 'ld-step-title' }, title)];
  if (cur === 0) {
    const busy = state.progress != null;
    return el('div', { className: 'ld-step' }, head(busy ? t('scanning') : t('scanTitle')),
      busy ? el('div', { className: 'ld-bar' }, el('i', { style: `width:${Math.round(state.progress * 100)}%` }))
        : el('div', { className: 'ld-row' }, el('button', { className: 'ld-btn primary', onclick: () => refresh(true), disabled: !readAddress() || blockedUntil() > Date.now() }, t('scanBtn'))));
  }
  if (cur === 1) {
    return el('div', { className: 'ld-step' }, head(t('copyTitle')),
      el('span', { className: 'ld-meta' }, t('scanned', { d: data.deals.length, r: Object.keys(data.restaurants).length })),
      el('div', { className: 'ld-row' }, el('button', { className: 'ld-btn primary', onclick: () => {
        GM_setClipboard(claudeExport(data), 'text');
        state.message = '';
        render();
      } }, t('copyBtn'))));
  }
  const box = el('textarea', { className: 'ld-paste', placeholder: t('pastePh') });
  return el('div', { className: 'ld-step' }, head(t('pasteTitle')), box,
    el('div', { className: 'ld-row' },
      el('button', { className: 'ld-btn primary', onclick: () => {
        try { claudeImport(box.value); state.message = ''; state.pair = 0; state.page = {}; } catch (e) { state.message = t('badAnswer') + e.message; }
        render();
      } }, t('apply')),
      el('button', { className: 'ld-btn quiet', onclick: () => { GM_setClipboard(claudeExport(data), 'text'); } }, t('copyAgain'))));
}

// ---------- filters ----------
const filterCount = () => ['pay', 'fee', 'mov'].filter((k) => state.f[k][0] > 0 || state.f[k][1] < FILTER_DEFAULT[k][1]).length
  + (state.f.drink !== 'all') + (state.f.sort !== 'claude');

function passes(d, data, drinks) {
  const r = data.restaurants[d.rid];
  const b = basket(d, r);
  const inRange = (v, [lo, hi], max) => v >= lo && (hi >= max || v <= hi);
  return passesDrink(d, state.f.drink, d.drink || drinks.has(d.key))
    && inRange(b.total, state.f.pay, PAY_MAX) && inRange(b.fee, state.f.fee, FEE_MAX) && inRange(r.mov || 0, state.f.mov, MOV_MAX);
}

const SORTS = [['claude', 'sClaude'], ['total', 'sTotal'], ['pct', 'sPct'], ['fee', 'sFee'], ['mov', 'sMov'], ['km', 'sKm']];
// "claude" keeps Claude's order inside a section; in the All tab it falls back to the basket total.
function sortDeals(list, data, key = state.f.sort) {
  if (key === 'claude') return list;
  const val = (d) => {
    const r = data.restaurants[d.rid];
    return key === 'total' ? basket(d, r).total : key === 'pct' ? -(d.pct || 0) : key === 'fee' ? basket(d, r).fee : key === 'mov' ? r.mov || 0 : r.km ?? Infinity;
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
        el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('drink'))),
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

// ---------- categories ----------
// Claude's sections plus an "All" tab (code-made: every deal), second after Featured. Filters and sorting apply
// to every tab.
function sectionsFor(data) {
  const claude = claudeResult();
  const drinks = new Set(claude.drink || []);
  const byKey = new Map(data.deals.map((d) => [d.key, d]));
  const ok = (d) => d && passes(d, data, drinks);
  const secs = claude.sections.map((s) => ({
    title: s.title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, ''),
    deals: sortDeals(s.keys.map((k) => byKey.get(k)).filter(ok), data),
  }));
  const all = { title: t('allTab'), deals: sortDeals(data.deals.filter(ok), data, state.f.sort === 'claude' ? 'total' : state.f.sort) };
  secs.splice(Math.min(1, secs.length), 0, all);
  return secs.filter((s) => s.deals.length);
}

// Two neighbouring tabs are active. Clicking a tab makes it the first of the pair; dragging the highlighted pair
// moves it; dragging anywhere else scrolls the strip.
function tabStrip(secs, start) {
  const strip = el('div', { className: 'ld-tabs', role: 'tablist' }, el('span', { className: 'ld-tabs-hl' }),
    secs.map((s, i) => el('button', { className: i === start || i === start + 1 ? 'act' : '', role: 'tab' }, s.title)));
  const tabs = () => [...strip.querySelectorAll('button')];
  const last = Math.max(0, secs.length - 2);
  const place = (st) => {
    tabs().forEach((b, i) => b.classList.toggle('act', i === st || i === st + 1));
    const act = tabs().filter((b) => b.classList.contains('act'));
    if (!act.length) return;
    const left = act[0].offsetLeft, end = act[act.length - 1];
    Object.assign(strip.firstChild.style, { left: left + 'px', width: end.offsetLeft + end.offsetWidth - left + 'px' });
  };
  const go = (st) => {
    st = Math.max(0, Math.min(st, last));
    if (st === state.pair) return place(st);
    state.anim = st > state.pair ? 1 : -1;
    state.pair = st;
    renderBody();
  };
  let drag = null;
  strip.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    const i = tabs().indexOf(b);
    drag = { x: e.clientX, s: strip.scrollLeft, pair: b && b.classList.contains('act'), from: i, at: state.pair, moved: false, st: state.pair };
    if (drag.pair) strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) < 6 && !drag.moved) return;
    drag.moved = true;
    strip.classList.add('drag');
    if (!drag.pair) { strip.scrollLeft = drag.s - dx; return; }
    const over = tabs().findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
    if (over >= 0) { drag.st = Math.max(0, Math.min(drag.at + over - drag.from, last)); place(drag.st); }
  });
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    strip.classList.remove('drag');
    if (d.moved) { if (d.pair) go(d.st); return; }
    // The tab pressed is taken from pointerdown: with pointer capture, pointerup targets the strip.
    if (d.from >= 0) go(d.from);
  };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', () => { drag = null; strip.classList.remove('drag'); place(state.pair); });
  requestAnimationFrame(() => {
    place(start);
    const a = tabs()[start];
    if (a) strip.scrollLeft = Math.max(0, a.offsetLeft - 40);
  });
  return strip;
}

// One category as pages of cols × 2 cards; arrows page sideways, the counter shows "page / pages".
// Swap two nodes inside a clipping viewport: the old one slides out while the new one slides in, and the
// viewport's height follows. Nothing fades, so there is never an empty frame.
function slide(viewport, oldNode, newNode, axis, dir) {
  if (!oldNode || matchMedia('(prefers-reduced-motion: reduce)').matches) return viewport.replaceChildren(newNode);
  // A click during a running slide: drop the leaving node now, so at most two nodes are ever inside.
  for (const n of [...viewport.children]) if (n !== oldNode && n !== newNode) n.remove();
  viewport.getAnimations().forEach((a) => a.cancel());
  oldNode.getAnimations().forEach((a) => a.cancel());
  const h0 = viewport.offsetHeight;
  Object.assign(oldNode.style, { position: 'absolute', top: '0', left: '0', width: '100%' });
  viewport.append(newNode);
  const h1 = newNode.offsetHeight;
  const opts = { duration: 380, easing: 'cubic-bezier(.22,.8,.24,1)' };
  const move = (v) => (axis === 'x' ? `translateX(calc(${v} * (100% + 24px)))` : `translateY(calc(${v} * (100% + 24px)))`);
  oldNode.animate([{ transform: 'none' }, { transform: move(-dir) }], opts);
  newNode.animate([{ transform: move(dir) }, { transform: 'none' }], opts);
  viewport.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], opts).onfinish = () => oldNode.remove();
}

// One category as pages of cols × 2 cards; arrows page sideways, the counter shows "page / pages".
// A short last page is padded with hidden cards so the grid, and the arrows on it, keep their place.
function catList(s, data) {
  const per = cols() * 2;
  const pages = Math.max(1, Math.ceil(s.deals.length / per));
  let p = Math.min(state.page[s.title] || 0, pages - 1);
  const viewport = el('div', { className: 'ld-viewport' });
  const counter = el('div', { className: 'ld-count' });
  const gridFor = (n) => {
    const cards = s.deals.slice(n * per, n * per + per).map((d) => card(d, data));
    while (pages > 1 && cards.length < per) {
      const ghost = card(s.deals[0], data);
      ghost.classList.add('ld-ghost');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.tabIndex = -1;
      cards.push(ghost);
    }
    return el('div', { className: 'ld-grid' }, cards);
  };
  const arrow = (dir) => el('button', { className: 'ld-arrow ' + (dir < 0 ? 'ld-prev' : 'ld-next'), ariaLabel: t(dir < 0 ? 'prev' : 'next'), onclick: () => show(p + dir, dir) }, dir < 0 ? '‹' : '›');
  const prev = arrow(-1), next = arrow(1);
  const show = (n, dir = 0) => {
    if (n < 0 || n >= pages) return;
    const old = viewport.firstChild;
    p = n;
    state.page[s.title] = n;
    slide(viewport, dir ? old : null, gridFor(n), 'x', dir);
    prev.disabled = n === 0;
    next.disabled = n >= pages - 1;
    counter.textContent = t('page', { p: n + 1, n: pages });
  };
  show(p);
  return el('div', { className: 'ld-cat' },
    el('h3', {}, s.title),
    el('div', { className: 'ld-stage' }, viewport, pages > 1 && prev, pages > 1 && next),
    pages > 1 && counter);
}

function categories(data) {
  const secs = sectionsFor(data);
  if (!secs.length) return [el('div', { className: 'ld-empty' }, t('empty'))];
  const start = Math.min(state.pair, Math.max(0, secs.length - 2));
  state.pair = start;
  const lists = el('div', { className: 'ld-lists' }, secs.slice(start, start + 2).map((s) => catList(s, data)));
  return [tabStrip(secs, start), el('div', { className: 'ld-viewport ld-vview' }, lists)];
}

const blockedUntil = () => GM_getValue('ld.blockedUntil', 0);
function blockedLine() {
  const until = blockedUntil();
  if (until <= Date.now()) return null;
  return el('div', { className: 'ld-warn' }, t('blocked', { t: new Date(until).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }));
}

const roundData = () => {
  const addr = readAddress();
  const raw = GM_getValue('ld.data', null);
  return raw && addr && raw.v === DATA_VERSION && raw.addr === addr.id ? raw : null;
};
const isExpired = (data) => !!data && state.progress == null && minutesLeft(data) === 0 && state.anywayFor !== data.at;

// Re-renders only the tabs and lists (filters, tab moves), so an open drawer stays put.
function renderBody() {
  const body = section?.querySelector('.ld-body-wrap');
  const data = roundData();
  if (!body || stage(data) !== 3) return render();
  const oldView = body.querySelector('.ld-vview');
  const dir = state.anim;
  state.anim = 0;
  const [strip, view] = categories(data);
  if (dir && oldView && view?.classList.contains('ld-vview')) {
    // Tab move: keep the old viewport, slide its lists out and the new ones in.
    body.firstChild.replaceWith(strip);
    slide(oldView, oldView.firstChild, view.firstChild, 'y', dir);
  } else {
    body.replaceChildren(...[strip, view].filter(Boolean));
  }
  const btn = section.querySelector('.ld-filter-btn');
  if (btn) btn.textContent = filterCount() ? `${t('filter')} (${filterCount()})` : t('filter');
}

function render() {
  if (!section) return;
  const addr = readAddress();
  const data = roundData();
  const cur = stage(data);
  const expired = isExpired(data);
  section.style.setProperty('--ld-cols', cols());
  const kids = [
    el('div', { className: 'ld-head' }, ring(data),
      el('h2', { className: 'u-font-heading-s u-margin--none' }, t('title')),
      el('span', { className: 'ld-grow' }),
      cur === 3 && !expired && el('button', { className: 'ld-btn ghost ld-filter-btn', onclick: () => { state.drawer = true; render(); } },
        filterCount() ? `${t('filter')} (${filterCount()})` : t('filter')),
      seg(LANGS.map((l) => [l, l.toUpperCase()]), lang(), (l) => { GM_setValue('ld.lang', l); render(); }, 'ld-lang')),
    !addr && el('div', { className: 'ld-meta' }, t('noAddr')),
    state.message && el('div', { className: 'ld-meta' }, state.message),
    blockedLine(),
    healthProblems().length > 0 && el('div', { className: 'ld-warn' }, t('health') + healthProblems().join(', ')),
    ordersPanelText() && el('div', { className: 'ld-meta ld-orders-line' }, ordersPanelText()),
  ];
  if (expired) {
    kids.push(el('div', { className: 'ld-expired-box' },
      el('b', {}, t('expiredT')),
      el('span', {}, t('expiredB')),
      el('div', {}, el('button', { className: 'ld-btn quiet', onclick: () => { state.anywayFor = data.at; render(); } }, t('showAnyway')))));
  } else if (cur < 3) {
    kids.push(el('div', { className: 'ld-flow' }, stepLine(cur), stepCard(cur, data)));
  } else {
    kids.push(el('div', { className: 'ld-body-wrap' }, categories(data)));
    if (state.drawer) kids.push(...drawer());
  }
  section.classList.toggle('ld-has-drawer', !!state.drawer && cur === 3 && !expired);
  // Optional rows come back as null/false; DOM methods would print them as text.
  section.replaceChildren(...kids.filter(Boolean));
}
