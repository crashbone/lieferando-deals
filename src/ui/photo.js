const imgUrl = (path, w) => path.replace('{transformations}', `c_thumb,w_${w}/f_auto/q_auto`);

// Dish photo, then the restaurant logo, then a plain tile with the restaurant name: some menu image URLs do not load.
function photo(d, r, w = 600) {
  const fallback = () => el('div', { className: 'ld-img ld-noimg' }, r.name);
  const srcs = [d.img && imgUrl(d.img, w), r.logo].filter(Boolean);
  if (!srcs.length) return fallback();
  const img = el('img', { className: 'ld-img', src: srcs.shift(), loading: 'lazy', alt: '' });
  img.onerror = () => (srcs.length ? (img.src = srcs.shift()) : img.replaceWith(fallback()));
  return img;
}

// The new photo pushes the old one out from the right with a thin seam; everything else on the card changes at once.
// A click during the slide rebuilds the card, so nothing of an unfinished one is left.
function slidePhoto(pic, old, thumb) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const now = pic.querySelector('.ld-img');
  // The big photo may still be loading: its small version, already on screen in the tile, shows until then.
  if (thumb) now.style.background = `center / cover url("${thumb}")`;
  const fresh = now.cloneNode(true);
  if (fresh.tagName === 'IMG') fresh.loading = 'eager';
  const column = el('div', { className: 'ld-fx' }, fresh);
  const seam = el('div', { className: 'ld-fx ld-seam' });
  old.classList.add('ld-fx');
  now.after(old, column, seam);
  const w = pic.clientWidth;
  const opts = { duration: 340, easing: 'cubic-bezier(.4,.1,.2,1)', fill: 'both' };
  const x = (v) => ({ transform: `translateX(${v}px)` });
  old.animate([x(0), x(-w / 2)], opts);
  fresh.animate([x(w / 2), x(0)], opts);
  column.animate([{ clipPath: `inset(0 0 0 ${w}px)` }, { clipPath: 'inset(0 0 0 0px)' }], opts);
  seam.animate([x(w), x(-2)], opts).onfinish = () => [old, column, seam].forEach((n) => n.remove());
}
