// Offer prices: API amounts are cents, menu BasePrice is euros.
function priceOffer(offer, mi, base) {
  const d = mi.discount || {};
  if (offer.offerType === 'BogofMixMatch' || offer.offerType === 'Bogof') return { price: base, qty: 2, pct: 50 };
  if (offer.offerType === 'FixedPriceBundle') {
    const m = (offer.itemOfferTag || offer.description).match(/(\d+)\s*(?:for|für)\s*([\d.,]+)/i);
    if (!m) return null;
    const n = +m[1], total = parseFloat(m[2].replace(',', '.'));
    return { price: total, qty: n, pct: Math.round((1 - total / (base * n)) * 100) };
  }
  if (d.discountedItemPrice != null) return { price: d.discountedItemPrice / 100, qty: 1, pct: Math.round((1 - d.discountedItemPrice / 100 / base) * 100) };
  if (d.discountPercentage != null) return { price: +(base * (1 - d.discountPercentage / 100)).toFixed(2), qty: 1, pct: d.discountPercentage };
  if (d.discountAmount != null) return { price: Math.max(0, base - d.discountAmount / 100), qty: 1, pct: Math.round(d.discountAmount / 100 / base * 100) };
  return null;
}

function toDeal(offer, mi, item) {
  const p = priceOffer(offer, mi, item.base);
  if (!p || p.pct <= 0) return null;
  const drink = DRINK_CAT.test(item.cat) || (DRINK_NAME.test(item.name) && !/pizza|burger|menü|box/i.test(item.name));
  return {
    key: `${offer.restaurantId}:${mi.id}:${offer.offerType}`, rid: offer.restaurantId, ...item, ...p,
    minSpend: offer.minimumSpendValue?.value ? offer.minimumSpendValue.value / 100 : 0,
    maxQty: offer.maximumRedemptions || null,
    offer: offer.description, type: offer.offerType,
    drink, withDrink: !drink && WITH_DRINK.test(item.name + ' ' + item.desc),
  };
}
