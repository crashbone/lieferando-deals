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
