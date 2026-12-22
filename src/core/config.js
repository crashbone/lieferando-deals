const API = 'https://rest.api.eu-central-1.production.jet-external.com';
const MENU_CDN = 'https://globalmenucdn.eu-central-1.production.jet-external.com';
const PARALLEL = 2;
const OFFER_CHUNK = 10; // The offers API answers 400 above 10 ids.
const ROUND_MIN = 30; // a round (scan + Claude answer) is shown this long, then a restart is needed
const BLOCK_MIN = 60; // After a 429 no request is made for this long.
// Bump when the shape of ld.data changes: older data is then ignored and deleted (one scan, menus stay cached).
const DATA_VERSION = 3;
// Separate from DATA_VERSION: dropping the menu cache costs ~2 requests per restaurant (~340 per scan).
const MENU_VERSION = 2;
const CLAUDE_VERSION = 4; // Shape of ld.claude / ld.export; an older answer is ignored.
const MENU_TTL_H = 48; // for restaurants with offers today
const MENU_PLAIN_TTL_H = 168; // for the others: only normal prices are read from them
// Menus the scan did not need are read afterwards, one restaurant at a time (data/menu-fill.js).
const FILL_GAP = [1, 2]; // seconds between two restaurants
const FILL_MAX_ERRORS = 5; // in a row, then the filling stops until the page is reloaded
// Normal-price items kept per restaurant. The whole menu is never stored: Violentmonkey loads every stored value
// into each page, and ~400 full menus would be over 20 MB.
const NORMAL_KEEP = 8; // in the cache; some of them may be on offer tomorrow
const NORMAL_PER_REST = 4; // at most this many go into the prompt
const NORMAL_MIN = 5; // €; below this it is mostly dips and extras
const START_DELAY = 1500;
// Upper ends of the filter sliders; the maximum means "no limit".
// Lieferando's service fee: 5 % of the subtotal, cut down to the cent, at most 1,19 € (seen 12.2026).
const SERVICE_RATE = 0.05;
const SERVICE_MAX = 1.19;
const PAY_MAX = 30;
const FEE_MAX = 6;
const MOV_MAX = 40;
const CLAUDE_LIMIT = 900; // rows in the prompt
const NORMAL_ROWS = 300; // of these, kept free for normal-price items
// Order history: one order page at a time, a random pause in between, each order tried at most twice.
const ORDERS_VERSION = 1;
const ORDER_GAP = [3, 8]; // seconds between two order pages
const ORDER_TIMEOUT = 30; // seconds an order page may take before its tab is closed
const ORDER_TRIES = 2;
const ORDER_LIMIT = 20; // only the newest orders are read; older ones already read stay stored
const DRINK_CAT = /getränk|drink|softdrink|limo|säfte|saft|wasser|bier|wein|alkohol|spirituos|kaffee|heißgetränk/i;
const DRINK_NAME = /\b(cola|fanta|sprite|ayran|mezzo|wasser|bier|pils|wein|eistee|fritz|club.?mate|red bull|energy)\b|\d[,.]?\d*\s?(l|ml)\b/i;
const WITH_DRINK = /getränk|drink|\+\s?(cola|softdrink)|inkl\.?\s?(cola|getr)/i;
// Only category names that say it outright; "Pasta mit Sauce" or "Menü mit Beilage" are meals.
const SIDE_CAT = /^(?!.*(\bmit\b|men[üu]))(?=.*\b(beilagen?|dips?|sauces?|saucen|so(ß|ss)en?|desserts?|nachtische?|nachspeisen?|vorspeisen?|side dish(es)?|sides|extras)\b)/i;
const PROMO_CAT = /aktion|deal|angebot|beliebt|popular|empfehl|neu\b|highlight/i;
// Hashed CSS-module classes: only the stable prefix is matched, the "__xxxxx" suffix changes with each site build.
// ui/styles/base.css repeats AD_WEBVIEW literally.
const AD_WEBVIEW = '[class*="embedded-webview_blueprint"]';
const CAROUSEL = '[class*="carousel-style_container"]';
