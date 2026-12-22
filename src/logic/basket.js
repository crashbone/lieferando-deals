function feeFor(bands, subtotalCents, fallback) {
  if (!bands?.length) return fallback;
  const band = [...bands].sort((a, b) => b.minimumAmount - a.minimumAmount).find((b) => subtotalCents >= b.minimumAmount);
  return (band || bands[0]).fee / 100;
}

// 14,92 € -> 0,74 € (74.6 cents cut, not rounded; checked against a real basket).
const serviceFee = (subtotal) => Math.min(SERVICE_MAX, Math.floor(Math.round(subtotal * 100) * SERVICE_RATE + 1e-9) / 100);

// Cheapest total for these items together: the minimum order value has to be reached, then delivery and service fee
// are added.
function basket(items, r) {
  const sum = items.reduce((s, d) => s + d.price, 0);
  const floor = Math.max(sum, r.mov || 0, ...items.map((d) => d.minSpend || 0));
  const fee = feeFor(r.bands, Math.round(floor * 100), r.fee || 0);
  const service = serviceFee(floor);
  return { total: +(floor + fee + service).toFixed(2), gap: +(floor - sum).toFixed(2), fee, service };
}
