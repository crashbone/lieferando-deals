// Every assumption about the site (cookie, DOM anchor, API shape) reports here, so a site change shows up
// as a named warning in the section and in the console instead of a silent blank. See docs/MAINTENANCE.md.
const health = new Map();

// `detail` describes the failure; it is dropped when the check passes.
function check(name, ok, detail = '') {
  detail = ok ? '' : detail;
  const prev = health.get(name);
  health.set(name, { ok: !!ok, detail });
  if (!prev || prev.ok !== !!ok || prev.detail !== detail) {
    (ok ? console.info : console.warn)(`[ld] health ${name}: ${ok ? 'ok' : 'FAIL'}${detail ? ' · ' + detail : ''}`);
  }
  return !!ok;
}

// Throws with the check's name, so the section says which assumption broke.
function expect(ok, name, detail) {
  if (!check(name, ok, detail)) throw new Error(`${name}: ${detail}`);
}

const healthProblems = () => [...health].filter(([, v]) => !v.ok).map(([k, v]) => `${k}${v.detail ? ` (${v.detail})` : ''}`);
