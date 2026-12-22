// Restaurant ids of the chain branches the AI dropped. One counts only when a restaurant starting with the same word
// stays, so a wrong number cannot hide a restaurant that has no other branch.
function skippedBranches(list, items) {
  const rests = GM_getValue('ld.data', null)?.restaurants || {};
  const rids = exportRests(items);
  const nos = new Set((Array.isArray(list) ? list : []).map((x) => String(x).match(/^R?(\d+)$/i)?.[1]).filter(Boolean).map(Number));
  const word = (rid) => (rests[rid]?.name || '').toLowerCase().split(/[\s-]+/)[0];
  const staying = new Set(rids.filter((_, n) => !nos.has(n)).map(word));
  return rids.filter((rid, n) => nos.has(n) && word(rid) && staying.has(word(rid)));
}

function claudeImport(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no JSON object found');
  const json = JSON.parse(text.slice(start, end + 1));
  const exp = GM_getValue('ld.export', null);
  if (exp?.v !== CLAUDE_VERSION) throw new Error('copy the prompt first');
  // Ids are row numbers: an answer to an older prompt would silently point at other dishes.
  if (!json.round) throw new Error('"round" missing');
  if (json.round !== roundId(exp.at)) throw new Error(t('oldAnswer'));
  if (![json.top, json.good, json.ok].some((x) => Array.isArray(x) && x.length)) throw new Error('"top", "good" and "ok" missing');
  // Only digits count as an id: Number(null) would be row 0.
  const num = (x) => (/^\d+$/.test(x) ? +x : NaN);
  const ids = (list) => [...new Set((Array.isArray(list) ? list : []).map(num))].filter((i) => exp.items[i]);
  const combos = [];
  for (const c of Array.isArray(json.combos) ? json.combos : []) {
    const addId = num(c?.add), add = exp.items[addId];
    if (!add || !Array.isArray(c.with) || combos.some((x) => x.add === addId)) continue;
    // Only meals of the same restaurant can be in one order.
    const meals = c.with.map((id, n) => ({ id: num(id), tier: [0, 1, 2].includes(c.tiers?.[n] - 1) ? c.tiers[n] - 1 : null }))
      .filter((m, n, all) => exp.items[m.id]?.rid === add.rid && m.id !== addId && all.findIndex((x) => x.id === m.id) === n).slice(0, 3);
    if (meals.length) combos.push({ add: addId, meals });
  }
  GM_setValue('ld.claude', {
    v: CLAUDE_VERSION, basedOn: exp.at, at: Date.now(),
    tiers: [ids(json.top), ids(json.good), ids(json.ok)], combos,
    themes: (Array.isArray(json.themes) ? json.themes : []).map((s) => ({ title: String(s?.title || '').slice(0, 40), ids: ids(s?.ids) })).filter((s) => s.title && s.ids.length),
    types: { meal: ids(json.types?.meal), side: ids(json.types?.side), drink: ids(json.types?.drink) },
    skip: skippedBranches(json.skip, exp.items),
  });
}
