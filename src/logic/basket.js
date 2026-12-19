function feeFor(bands, subtotalCents, fallback) {
  if (!bands?.length) return fallback;
  const band = [...bands].sort((a, b) => b.minimumAmount - a.minimumAmount).find((b) => subtotalCents >= b.minimumAmount);
  return (band || bands[0]).fee / 100;
}

// 14,92 € -> 0,74 € (74.6 cents cut, not rounded; checked against a real basket).
const serviceFee = (subtotal) => Math.min(SERVICE_MAX, Math.floor(Math.round(subtotal * 100) * SERVICE_RATE + 1e-9) / 100);

// Cheapest total for this deal alone: the minimum order value has to be reached, then delivery and service fee are added.
function basket(deal, r) {
  const floor = Math.max(deal.price, r.mov || 0, deal.minSpend || 0);
  const fee = feeFor(r.bands, Math.round(floor * 100), r.fee || 0);
  const service = serviceFee(floor);
  return { total: +(floor + fee + service).toFixed(2), gap: +(floor - deal.price).toFixed(2), fee, service };
}

function passesDrink(d, mode, isDrink = d.drink) {
  if (mode === 'none') return !isDrink && !d.withDrink;
  if (mode === 'with') return isDrink || d.withDrink;
  return true;
}

// Other deals of the same restaurant that fill the gap to the minimum order value.
function fillers(deal, all, gap, drinkMode) {
  if (gap <= 0) return [];
  const pick = [];
  let left = gap;
  // Free items add nothing towards the minimum order value.
  const candidates = all.filter((d) => d.rid === deal.rid && d.key !== deal.key && d.price > 0 && passesDrink(d, drinkMode))
    .sort((a, b) => b.pct - a.pct || a.price - b.price);
  for (const d of candidates) {
    if (left <= 0 || pick.length >= 3) break;
    pick.push(d);
    left -= d.price;
  }
  return pick;
}
