const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.flat().forEach((k) => k != null && k !== false && n.append(k));
  return n;
};

// GM_xmlhttpRequest instead of fetch: the content-script fetch in Firefox is not the page origin, so CORS may refuse it.
const getJson = (url) => new Promise((resolve, reject) => GM_xmlhttpRequest({
  url, method: 'GET', responseType: 'json',
  onload: (r) => (r.status === 200 && r.response ? resolve(r.response) : reject(Object.assign(new Error(`${r.status} ${url}`), { status: r.status }))),
  onerror: () => reject(Object.assign(new Error(`network ${url}`), { status: 0 })),
}));

// A 429 means the site wants us to slow down: never retry, stop everything and stay quiet for BLOCK_MIN.
const isRateLimit = (e) => e?.status === 429;

async function pool(items, fn, onStep) {
  let next = 0, done = 0, stop = null;
  const errors = [];
  const worker = async () => {
    while (next < items.length && !stop) {
      const item = items[next++];
      try { await fn(item); } catch (e) {
        if (isRateLimit(e)) stop = e;
        else { errors.push(e); console.warn('[ld]', e.message); }
      }
      onStep(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (stop) throw stop;
  return errors;
}

const isListPage = () => location.pathname.startsWith('/lieferservice/');
