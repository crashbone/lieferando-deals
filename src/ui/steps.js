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
      el('span', { className: 'ld-meta ld-fill-line' }, fillText(data)),
      el('div', { className: 'ld-row' }, el('button', { className: 'ld-btn primary', onclick: () => {
        // Another tab may have scanned since this card was drawn: then only show the new state.
        if (roundData()?.at === data.at) GM_setClipboard(claudeExport(data), 'text');
        state.message = '';
        render();
      } }, t('copyBtn'))));
  }
  const box = el('textarea', { className: 'ld-paste', placeholder: t('pastePh') });
  return el('div', { className: 'ld-step' }, head(t('pasteTitle')), box,
    el('div', { className: 'ld-row' },
      el('button', { className: 'ld-btn primary', onclick: () => {
        try { claudeImport(box.value); state.message = ''; resetView(); } catch (e) { state.message = t('badAnswer') + e.message; }
        render();
      } }, t('apply')),
      el('button', { className: 'ld-btn quiet', onclick: () => { if (roundData()?.at === data.at) GM_setClipboard(claudeExport(data), 'text'); else render(); } }, t('copyAgain'))));
}
