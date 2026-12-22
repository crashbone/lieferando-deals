const cols = () => { const w = section?.clientWidth || 1000; return w >= 1100 ? 4 : w >= 720 ? 3 : 2; };

// Swap two nodes inside a clipping viewport: the old one slides out while the new one slides in, and the
// viewport's height follows. Nothing fades, so there is never an empty frame.
function slide(viewport, oldNode, newNode, dir) {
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
  const move = (v) => `translateX(calc(${v} * (100% + 24px)))`;
  oldNode.animate([{ transform: 'none' }, { transform: move(-dir) }], opts);
  newNode.animate([{ transform: move(dir) }, { transform: 'none' }], opts);
  viewport.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], opts).onfinish = () => oldNode.remove();
}

// One list as pages of cols × 2 cards; arrows page sideways, the counter shows "page / pages".
// A short last page is padded with hidden cards so the grid, and the arrows on it, keep their place.
function cardList(key, list, data, mark) {
  const per = cols() * 2;
  const pages = Math.max(1, Math.ceil(list.length / per));
  let p = Math.min(state.page[key] || 0, pages - 1);
  const viewport = el('div', { className: 'ld-viewport' });
  const counter = el('div', { className: 'ld-count' });
  const gridFor = (n) => {
    const cards = list.slice(n * per, n * per + per).map((e) => card(e, data, mark));
    while (pages > 1 && cards.length < per) {
      cards.push(el('div', { className: 'ld-card ld-ghost', ariaHidden: 'true' }));
    }
    return el('div', { className: 'ld-grid' }, cards);
  };
  const arrow = (dir) => el('button', { className: 'ld-arrow ' + (dir < 0 ? 'ld-prev' : 'ld-next'), ariaLabel: t(dir < 0 ? 'prev' : 'next'), onclick: () => show(p + dir, dir) }, dir < 0 ? '‹' : '›');
  const prev = arrow(-1), next = arrow(1);
  const show = (n, dir = 0) => {
    if (n < 0 || n >= pages) return;
    const old = viewport.firstChild;
    p = n;
    state.page[key] = n;
    slide(viewport, dir ? old : null, gridFor(n), dir);
    prev.disabled = n === 0;
    next.disabled = n >= pages - 1;
    counter.textContent = t('page', { p: n + 1, n: pages });
  };
  show(p);
  return el('div', { className: 'ld-cat' },
    el('div', { className: 'ld-stage' }, viewport, pages > 1 && prev, pages > 1 && next),
    pages > 1 && counter);
}
