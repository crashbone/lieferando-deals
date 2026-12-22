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
  const drink = isDrink(item.name, item.cat);
  return {
    key: `${offer.restaurantId}:${mi.id}:${offer.offerType}`, rid: offer.restaurantId, vid: mi.id, ...item, ...p,
    minSpend: offer.minimumSpendValue?.value ? offer.minimumSpendValue.value / 100 : 0,
    maxQty: offer.maximumRedemptions || null,
    offer: offer.description, type: offer.offerType,
    drink, withDrink: !drink && WITH_DRINK.test(item.name + ' ' + item.desc),
  };
}

// A menu item without a discount, in the same shape as a deal.
function toNormal(rid, vid, item) {
  const drink = isDrink(item.name, item.cat);
  return {
    key: `${rid}:${vid}:Normal`, rid, vid, ...item, price: item.base, qty: 1, pct: 0, minSpend: 0, maxQty: null,
    offer: '', type: 'Normal', drink, withDrink: !drink && WITH_DRINK.test(item.name + ' ' + item.desc),
  };
}

// How an offer is written on a card and in the prompt.
function badge(d) {
  if (d.type === 'Normal') return '';
  if (d.type === 'ItemLevelDiscount') return `−${d.pct}%`;
  if (d.type === 'Bogof' || d.type === 'BogofMixMatch') return '2 für 1';
  if (d.type === 'FixedPriceBundle') return `${d.qty} für ${euro(d.price)}`;
  if (d.type === 'FreeItem') return 'Gratis';
  return d.offer.slice(0, 18);
}

function condition(d) {
  if (d.minSpend) return `ab ${euro(d.minSpend)}`;
  if (d.type === 'FreeItem') return 'mit anderem Produkt';
  if (d.qty > 1) return `${d.qty} Stück`;
  return '';
}
