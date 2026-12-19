// UI language: the one picked in the section (ld.lang), else the site's own (<html lang>: de or en).
// Every visible string goes through t(); a missing key shows the key itself, so it is noticed.
const LANGS = ['de', 'en', 'tr'];
const LANG_NAME = { de: 'German', en: 'English', tr: 'Turkish' };
const lang = () => {
  const picked = GM_getValue('ld.lang', '');
  if (LANGS.includes(picked)) return picked;
  return /^en/i.test(document.documentElement.lang || '') ? 'en' : 'de';
};

const TEXT = {
  title: ['Fırsatlar', 'Deals', 'Angebote'],
  filter: ['Filtre', 'Filter', 'Filter'],
  noAddr: ['Adres seçilmedi.', 'No address selected.', 'Keine Adresse ausgewählt.'],
  step: ['Adım {n} / 3', 'Step {n} of 3', 'Schritt {n} von 3'],
  s1: ['Tara', 'Scan', 'Suchen'],
  s2: ['Kopyala', 'Copy', 'Kopieren'],
  s3: ['Yapıştır', 'Paste', 'Einfügen'],
  scanning: ['Fırsatlar taranıyor', 'Scanning deals', 'Angebote werden gesucht'],
  scanTitle: ['Fırsatları tara', 'Scan deals', 'Angebote suchen'],
  scanBtn: ['Taramayı başlat', 'Start scan', 'Suche starten'],
  copyTitle: ["Prompt'u kopyala ve AI'a yapıştır", 'Copy the prompt and paste it into the AI', 'Prompt kopieren und in die KI einfügen'],
  scanned: ['{d} fırsat, {r} restoran tarandı.', '{d} deals from {r} restaurants.', '{d} Angebote aus {r} Restaurants.'],
  copyBtn: ["Prompt'u kopyala", 'Copy prompt', 'Prompt kopieren'],
  pasteTitle: ["AI'ın cevabını yapıştır", "Paste the AI's answer", 'Antwort der KI einfügen'],
  pastePh: ["AI'ın cevabını buraya yapıştır", "Paste the AI's answer here", 'Antwort der KI hier einfügen'],
  apply: ['Uygula', 'Apply', 'Übernehmen'],
  copyAgain: ["Prompt'u tekrar kopyala", 'Copy prompt again', 'Prompt erneut kopieren'],
  badAnswer: ['Cevap okunamadı: ', 'Could not read the answer: ', 'Antwort nicht lesbar: '],
  restart: ['Sıfırdan başla', 'Start over', 'Neu starten'],
  expiredT: ['Bu turun süresi doldu', 'This round has expired', 'Diese Runde ist abgelaufen'],
  expiredB: ['Fiyatlar ve indirimler değişmiş olabilir. Halkaya basıp sıfırdan başlayabilirsin.', 'Prices and discounts may have changed. Click the ring to start over.', 'Preise und Rabatte können sich geändert haben. Klicke auf den Ring, um neu zu starten.'],
  showAnyway: ['Yine de göster', 'Show anyway', 'Trotzdem anzeigen'],
  empty: ['Bu filtrelere uyan fırsat yok.', 'No deals match these filters.', 'Keine Angebote passen zu diesen Filtern.'],
  allTab: ['Hepsi', 'All', 'Alle'],
  total: ['Toplam', 'Total', 'Gesamt'],
  delivery: ['Teslimat {x}', 'Delivery {x}', 'Lieferung {x}'],
  freeDelivery: ['Teslimat ücretsiz', 'Free delivery', 'Gratis Lieferung'],
  withDrink: ['içecekli', 'with drink', 'mit Getränk'],
  qty: ['{n} adet ', '{n}× ', '{n}× '],
  filterTitle: ['Filtrele ve sırala', 'Filter and sort', 'Filtern und sortieren'],
  close: ['Kapat', 'Close', 'Schließen'],
  sort: ['Sırala', 'Sort', 'Sortieren'],
  sClaude: ['Önerilen', 'Recommended', 'Empfohlen'],
  sTotal: ['Tutar', 'Total', 'Gesamtpreis'],
  sPct: ['İndirim', 'Discount', 'Rabatt'],
  sFee: ['Teslimat', 'Delivery', 'Lieferung'],
  sMov: ['Minimum', 'Minimum', 'Mindestwert'],
  sKm: ['Mesafe', 'Distance', 'Entfernung'],
  asc: ['Artan', 'Ascending', 'Aufsteigend'],
  desc: ['Azalan', 'Descending', 'Absteigend'],
  pay: ['Ödenecek tutar', 'Amount to pay', 'Zu zahlen'],
  fee: ['Teslimat ücreti', 'Delivery fee', 'Liefergebühr'],
  mov: ['Minimum sipariş', 'Minimum order', 'Mindestbestellwert'],
  drink: ['İçecek', 'Drinks', 'Getränke'],
  dAll: ['Hepsi', 'All', 'Alle'],
  dNone: ['İçeceksiz', 'Without drinks', 'Ohne Getränke'],
  dWith: ['İçecekli', 'With drinks', 'Mit Getränken'],
  freeChip: ['Ücretsiz', 'Free', 'Gratis'],
  anyChip: ['Hepsi', 'Any', 'Alle'],
  upTo: ['en fazla {x}', 'up to {x}', 'bis {x}'],
  any: ['hepsi', 'any', 'alle'],
  reset: ['Sıfırla', 'Reset', 'Zurücksetzen'],
  done: ['Tamam', 'Done', 'Fertig'],
  blocked: ['Lieferando çok fazla istek geldiğini söyledi (429). Saat {t} öncesinde hiç istek atılmayacak.', 'Lieferando reported too many requests (429). No requests before {t}.', 'Lieferando meldet zu viele Anfragen (429). Vor {t} keine Anfragen.'],
  health: ['Site değişmiş olabilir, şu kontroller tutmadı: ', 'The site may have changed; these checks failed: ', 'Die Seite hat sich evtl. geändert; diese Prüfungen schlugen fehl: '],
  closes: ['Kapanış {x}', 'Closes {x}', 'Schließt {x}'],
  minShort: ['dk', 'min', 'Min.'],
  minLeft: ['{n} dakika kaldı', '{n} minutes left', 'noch {n} Minuten'],
  ordNone: ["Siparişler henüz okunmadı. Öneriler sana göre olsun diye hesap menüsünden Bestellungen'i aç; okuma orada, pencere açıkken yapılır.", 'Orders not read yet. For suggestions that fit you, open Bestellungen from the account menu; reading happens there while it is open.', 'Bestellungen noch nicht gelesen. Für passende Vorschläge öffne Bestellungen im Kontomenü; gelesen wird, solange es offen ist.'],
  ordTodo: ['Siparişler: son {t} siparişinin {r} tanesi okundu, {o} kaldı{f}. Okuma Bestellungen penceresi açıkken sürer.', 'Orders: {r} of your last {t} read, {o} left{f}. Reading continues while Bestellungen is open.', 'Bestellungen: {r} von {t} gelesen, {o} offen{f}. Gelesen wird, solange Bestellungen offen ist.'],
  ordFailed: [', {n} tanesi okunamadı', ', {n} could not be read', ', {n} nicht lesbar'],
  oboxTitle: ['Siparişlerin okunuyor', 'Reading your orders', 'Bestellungen werden gelesen'],
  pause: ['Durdur', 'Pause', 'Anhalten'],
  resume: ['Devam et', 'Resume', 'Fortsetzen'],
  paused: ['Durduruldu.', 'Paused.', 'Angehalten.'],
  reading: ['Okunuyor: {x}.', 'Reading: {x}.', 'Wird gelesen: {x}.'],
  nextIn: ['Sıradaki sipariş {n} sn sonra açılacak.', 'Next order opens in {n} s.', 'Nächste Bestellung in {n} s.'],
  waiting: ['Sıra bekliyor.', 'Waiting.', 'Wartet.'],
  oboxLine: ['{r} / {t} okundu, {o} kaldı. {now}', '{r} / {t} read, {o} left. {now}', '{r} / {t} gelesen, {o} offen. {now}'],
  ordDone: ['Son {n} siparişin artık önerilerde dikkate alınacak.', 'Your last {n} orders now shape the suggestions.', 'Deine letzten {n} Bestellungen fließen jetzt in die Vorschläge ein.'],
  testToast: ['Test: son {n} sipariş tekrar okunacak.', 'Test: the last {n} orders will be read again.', 'Test: die letzten {n} Bestellungen werden neu gelesen.'],
  readerBanner: ['Lieferando Deals bu siparişin ürünlerini okuyor.', 'Lieferando Deals is reading the items of this order.', 'Lieferando Deals liest die Artikel dieser Bestellung.'],
  page: ['{p} / {n}', '{p} / {n}', '{p} / {n}'],
  prev: ['Önceki sayfa', 'Previous page', 'Vorherige Seite'],
  next: ['Sonraki sayfa', 'Next page', 'Nächste Seite'],
  langLabel: ['Dil', 'Language', 'Sprache'],
};

function t(key, vars = {}) {
  const row = TEXT[key];
  let s = row ? row[{ tr: 0, en: 1, de: 2 }[lang()]] : key;
  for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
  return s;
}
