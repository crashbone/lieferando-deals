function categories(data) {
  const tabs = tabsFor(data);
  if (!tabs.length) return [el('div', { className: 'ld-empty' }, t('empty'))];
  const tab = tabs.find((x) => x.id === state.tab) || tabs[0];
  const inTier = (n) => tab.list.filter((e) => e.meals[0].tier === n);
  // A tier with nothing today has no sub tab; the best one that has something opens first.
  const tiers = tab.tiers ? [0, 1, 2].filter((n) => inTier(n).length) : [];
  const sub = !tab.tiers ? null : state.sub === -1 || tiers.includes(state.sub) ? state.sub : tiers[0] ?? -1;
  const all = sub === -1;
  const list = sortEntries(all || sub == null ? tab.list : inTier(sub), data, all && state.f.sort === 'claude' ? 'total' : state.f.sort);
  return [
    tabStrip(tabs, tab),
    tiers.length > 0 && el('div', { className: 'ld-subs' }, [-1, ...tiers].map((n) => el('button', {
      className: n === sub ? 'on' : '', ariaPressed: String(n === sub), onclick: () => { state.sub = n; renderBody(); },
    }, n < 0 ? t('tierAll') : t('tier' + n)))),
    // Inside a tier the mark would say the same on every card.
    cardList(`${tab.id}:${sub}`, list, data, all || sub == null),
  ].filter(Boolean);
}

const blockedUntil = () => GM_getValue('ld.blockedUntil', 0);
function blockedLine() {
  const until = blockedUntil();
  if (until <= Date.now()) return null;
  return el('div', { className: 'ld-warn' }, t('blocked', { t: new Date(until).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }));
}

// Re-renders only the tabs and lists (filters, tab moves), so an open drawer stays put.
function renderBody() {
  const body = section?.querySelector('.ld-body-wrap');
  const data = roundData();
  if (!body || stage(data) !== 3) return render();
  body.replaceChildren(...categories(data));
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
