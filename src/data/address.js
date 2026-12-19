// The site keeps the selected address in the `activeAddress` cookie; `recentlyActiveLocations` has the street.
function readAddress() {
  let lat, lon, slug;
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('activeAddress='));
    const l = raw && JSON.parse(decodeURIComponent(raw.slice('activeAddress='.length))).address?.location;
    if (l?.lat) ({ lat, lng: lon, locationSlug: slug } = l);
  } catch (e) { console.warn('[ld] activeAddress', e.message); }
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem('recentlyActiveLocations') || '[]'); } catch { /* ignore */ }
  const near = (r) => lat && Math.abs(r.geometry.coordinates[1] - lat) < 1e-4 && Math.abs(r.geometry.coordinates[0] - lon) < 1e-4;
  const match = recent.find(near) || (!lat && recent[0]);
  if (!lat && match) [lon, lat] = match.geometry.coordinates;
  if (!check('address', lat, 'no activeAddress cookie and no recentlyActiveLocations')) return null;
  const a = match?.properties?.structuredAddress;
  const label = a ? `${a.line1 || a.street}, ${a.postcode}` : slug || `${(+lat).toFixed(4)}, ${(+lon).toFixed(4)}`;
  return { lat: +lat, lon: +lon, label, id: `${(+lat).toFixed(5)},${(+lon).toFixed(5)}` };
}
