// A "round" is one scan plus the Claude answer made from it. It is valid for ROUND_MIN minutes after the scan;
// then the section hides the deals until the user restarts from the ring (or picks "show anyway").
// Deals show only when the round is complete: scanned, prompt copied, answer applied.
const FILTER_DEFAULT = { pay: [0, PAY_MAX], fee: [0, FEE_MAX], mov: [0, MOV_MAX], kind: 'meal', drink: 'all', sort: 'claude', dir: 1 };
const state = {
  progress: null, message: '', drawer: false, anywayFor: 0,
  tab: 'all', sub: null, page: {}, // sub: -1 all, 0-2 a tier, null the best tier that has something
  shown: {}, // combination -> its meals in the order picked, the shown one first
  f: { ...FILTER_DEFAULT, ...GM_getValue('ld.filters', {}) },
};
let section = null;

const saveFilters = () => GM_setValue('ld.filters', state.f);
const claudeResult = () => {
  const c = GM_getValue('ld.claude', null);
  return c?.v === CLAUDE_VERSION ? c : null;
};
const exported = () => {
  const e = GM_getValue('ld.export', null);
  return e?.v === CLAUDE_VERSION ? e : null;
};
const minutesLeft = (data) => Math.max(0, Math.ceil(ROUND_MIN - (Date.now() - data.at) / 60e3));

// 0 scan, 1 copy the prompt, 2 paste the answer, 3 ready.
function stage(data) {
  if (!data || state.progress != null) return 0;
  if (exported()?.at !== data.at) return 1;
  return claudeResult()?.basedOn === data.at ? 3 : 2;
}

const resetView = () => Object.assign(state, { tab: 'all', sub: null, page: {}, shown: {} });

function restart() {
  GM_deleteValue('ld.claude');
  GM_deleteValue('ld.export');
  state.anywayFor = 0;
  state.message = '';
  resetView();
  refresh(true);
}

const roundData = () => {
  const addr = readAddress();
  const raw = GM_getValue('ld.data', null);
  return raw && addr && raw.v === DATA_VERSION && raw.addr === addr.id ? raw : null;
};
const isExpired = (data) => !!data && state.progress == null && minutesLeft(data) === 0 && state.anywayFor !== data.at;
