async function fetchRestaurants(addr) {
  const disc = await getJson(`${API}/discovery/de/restaurants/enriched?latitude=${addr.lat}&longitude=${addr.lon}&serviceType=delivery&ratingsOutOfFive=true&vertical=all`);
  expect(Array.isArray(disc?.restaurants) && disc.restaurants.length, 'api.discovery', 'no restaurants array');
  const sample = disc.restaurants[0];
  expect(sample.id && sample.uniqueName && 'deals' in sample && 'minimumDeliveryValue' in sample, 'api.discovery', 'restaurant fields renamed');
  check('api.distance', 'driveDistanceMeters' in sample, 'driveDistanceMeters missing, cards show no km');
  const bandsById = disc.deliveryFees?.restaurants || {};
  const restaurants = {};
  for (const r of disc.restaurants) {
    if (!r.isOpenNowForDelivery || r.isTemporarilyOffline || r.isTestRestaurant) continue;
    if (!r.deals?.some((d) => d.offerType !== 'StampCard' && d.offerType !== 'Notification')) continue;
    restaurants[r.id] = {
      id: r.id, name: r.name, slug: r.uniqueName, rating: r.rating?.starRating, eta: r.deliveryEtaMinutes?.rangeUpper,
      mov: r.minimumDeliveryValue, fee: r.deliveryCost, bands: bandsById[r.id]?.bands || null,
      cuisines: (r.cuisines || []).map((c) => c.name), logo: r.logoUrl, km: r.driveDistanceMeters ?? null,
    };
  }
  return restaurants;
}

async function fetchOffers(ids, onStep) {
  const offers = [];
  const chunks = [];
  for (let i = 0; i < ids.length; i += OFFER_CHUNK) chunks.push(ids.slice(i, i + OFFER_CHUNK));
  // Several ids are sent as repeated `restaurantIds`: a comma-separated list returns nothing.
  const errors = await pool(chunks, async (chunk) => {
    const qs = chunk.map((id) => `restaurantIds=${id}`).join('&');
    const res = await getJson(`${API}/consumeroffers/notifications/de?optionalProperties=offerMenuItems&${qs}`);
    if (!Array.isArray(res.offerNotifications)) throw new Error('offerNotifications missing');
    offers.push(...res.offerNotifications.filter((o) => o.offerMenuItems?.length));
  }, onStep);
  expect(errors.length < chunks.length || !chunks.length, 'api.offers', errors[0]?.message || 'all batches failed');
  return { offers, requests: chunks.length };
}

async function fetchMenus(restaurants, wantedBy, onStep) {
  const menus = {};
  const toFetch = [];
  let hoursSeen = 0;
  for (const [id, wanted] of Object.entries(wantedBy)) {
    const hit = cachedMenu(restaurants[id].slug, [...wanted]);
    if (hit) menus[id] = hit; else toFetch.push(id);
  }
  const errors = await pool(toFetch, async (id) => {
    const slug = restaurants[id].slug;
    const [items, manifest] = await Promise.all([
      getJson(`${MENU_CDN}/${slug}_de_items.json`), getJson(`${MENU_CDN}/${slug}_de_manifest.json`),
    ]);
    if (!Array.isArray(items?.Items)) throw new Error(`Items missing in ${slug}`);
    menus[id] = indexMenu(items, manifest, wantedBy[id]);
    const hours = deliveryHours(manifest);
    if (hours) hoursSeen++;
    GM_setValue(menuKey(slug), { v: MENU_VERSION, at: Date.now(), items: menus[id], hours });
  }, onStep);
  check('api.menu', errors.length <= toFetch.length / 2, `${errors.length}/${toFetch.length} menus failed`);
  if (toFetch.length > errors.length) check('api.hours', hoursSeen > 0, 'no RestaurantInfo.RestaurantOpeningTimes delivery entry in any manifest');
  for (const id of Object.keys(wantedBy)) restaurants[id].hours = cachedHours(restaurants[id].slug);
  return { menus, fetched: toFetch.length };
}

async function scan(addr, onProgress) {
  onProgress(0.05);
  const restaurants = await fetchRestaurants(addr);
  const { offers, requests } = await fetchOffers(Object.keys(restaurants), (d, n) => onProgress(0.05 + 0.35 * d / n));
  const wantedBy = {};
  for (const o of offers) {
    if (!restaurants[o.restaurantId]) continue;
    const set = (wantedBy[o.restaurantId] ||= new Set());
    o.offerMenuItems.forEach((mi) => set.add(mi.id));
  }
  const { menus, fetched } = await fetchMenus(restaurants, wantedBy, (d, n) => onProgress(0.4 + 0.6 * d / n));

  const deals = [];
  const seen = new Set();
  for (const offer of offers) {
    for (const mi of offer.offerMenuItems) {
      const item = menus[offer.restaurantId]?.[mi.id];
      const deal = item?.base && toDeal(offer, mi, item);
      if (!deal || seen.has(deal.key)) continue;
      seen.add(deal.key);
      deals.push(deal);
    }
  }
  check('deals', !offers.length || deals.length, `${offers.length} offers but no item matched a menu variation`);
  console.info(`[ld] scan: ${1 + requests + fetched * 2} requests, ${fetched} menus fetched, ${Object.keys(wantedBy).length - fetched} from cache`);
  const data = { v: DATA_VERSION, at: Date.now(), addr: addr.id, restaurants, deals };
  GM_setValue('ld.data', data);
  onProgress(1);
  return data;
}
