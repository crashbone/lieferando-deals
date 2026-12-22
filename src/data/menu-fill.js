// After a scan the restaurants whose menu the scan did not need (no offers today) are read one at a time, with a pause
// in between, only while the list page is open. What is read stays cached, so closing the page just pauses it.
const fill = { at: 0, todo: [], tries: {}, failed: 0, total: 0, next: 0, busy: false, errors: 0, me: Math.random().toString(36).slice(2) };

// Above PAY_MAX nothing from the restaurant could pass as a cheap meal, so its menu is not worth two requests.
const fillWanted = (data) => Object.values(data.restaurants).filter((r) => (r.mov || 0) <= PAY_MAX);

function fillPlan(data) {
  if (fill.at === data.at) return;
  const all = fillWanted(data);
  Object.assign(fill, { at: data.at, total: all.length, errors: 0, tries: {}, failed: 0, todo: all.filter((r) => !cachedMenu(r.slug, [], orderedNames(r))) });
}

// Called every second by mount.js.
async function fillTick(data) {
  if (!data || scanning || fill.busy || Date.now() < fill.next || blockedUntil() > Date.now() || orderJob.tab) return;
  fillPlan(data);
  if (!fill.todo.length || fill.errors >= FILL_MAX_ERRORS) return;
  // One tab at a time; the lock runs out by itself when that tab is closed.
  const lock = GM_getValue('ld.fillLock', null);
  if (lock && lock.me !== fill.me && lock.until > Date.now()) return;
  GM_setValue('ld.fillLock', { me: fill.me, until: Date.now() + 30e3 });
  const r = fill.todo.shift();
  // Another tab may have read it meanwhile.
  if (cachedMenu(r.slug, [], orderedNames(r))) return;
  fill.busy = true;
  try {
    // Offered variations are kept, or the next scan would have to read this menu again.
    await fetchMenu(r, new Set(data.deals.filter((d) => d.rid === r.id).map((d) => d.vid)));
    fill.errors = 0;
  } catch (e) {
    if (isRateLimit(e)) {
      GM_setValue('ld.blockedUntil', Date.now() + BLOCK_MIN * 60e3);
      fill.todo.unshift(r);
      render();
    } else {
      fill.errors++;
      console.warn('[ld]', e.message);
      // No menu there: remembered as empty, or every page load would ask again.
      if (e.status === 404) GM_setValue(menuKey(r.slug), { v: MENU_VERSION, at: Date.now(), items: {}, hours: null, names: orderedNames(r) });
      // Anything else gets one more try, after all the others.
      else if ((fill.tries[r.slug] = (fill.tries[r.slug] || 0) + 1) < 2) fill.todo.push(r);
      else fill.failed++;
      check('api.menu', fill.errors < FILL_MAX_ERRORS, `${fill.errors} menus in a row failed`);
    }
  }
  const [lo, hi] = FILL_GAP;
  fill.next = Date.now() + (lo + Math.random() * (hi - lo)) * 1000;
  fill.busy = false;
}

function fillText(data) {
  if (!data) return '';
  fillPlan(data);
  const vars = { d: fill.total - fill.todo.length - fill.failed - (fill.busy ? 1 : 0), t: fill.total };
  if (fill.errors >= FILL_MAX_ERRORS || (!fill.todo.length && fill.failed)) return t('fillStopped', vars);
  return fill.todo.length || fill.busy ? t('fillRun', vars) : t('fillDone', vars);
}
