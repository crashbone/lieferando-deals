const API = 'https://rest.api.eu-central-1.production.jet-external.com';
const MENU_CDN = 'https://globalmenucdn.eu-central-1.production.jet-external.com';
const PARALLEL = 2;
const OFFER_CHUNK = 10; // The offers API answers 400 above 10 ids.
const ROUND_MIN = 30; // a round (scan + Claude answer) is shown this long, then a restart is needed
const BLOCK_MIN = 60; // After a 429 no request is made for this long.
// Bump when the shape of ld.data changes: older data is then ignored and deleted (one scan, menus stay cached).
const DATA_VERSION = 2;
// Separate from DATA_VERSION: dropping the menu cache costs ~2 requests per restaurant (~340 per scan).
const MENU_VERSION = 1;
const CLAUDE_VERSION = 2; // Shape of ld.claude / ld.exportKeys; an older answer is ignored.
const MENU_TTL_H = 48;
const START_DELAY = 1500;
// Upper ends of the filter sliders; the maximum means "no limit".
// Lieferando's service fee: 5 % of the subtotal, cut down to the cent, at most 1,19 € (seen 12.2026).
const SERVICE_RATE = 0.05;
const SERVICE_MAX = 1.19;
const PAY_MAX = 30;
const FEE_MAX = 6;
const MOV_MAX = 40;
const CLAUDE_LIMIT = 900;
// Order history: one order page at a time, a random pause in between, each order tried at most twice.
const ORDERS_VERSION = 1;
const ORDER_GAP = [3, 8]; // seconds between two order pages
const ORDER_TIMEOUT = 30; // seconds an order page may take before its tab is closed
const ORDER_TRIES = 2;
const ORDER_LIMIT = 20; // only the newest orders are read; older ones already read stay stored
const DRINK_CAT = /getränk|drink|softdrink|limo|säfte|saft|wasser|bier|wein|alkohol|spirituos|kaffee|heißgetränk/i;
const DRINK_NAME = /\b(cola|fanta|sprite|ayran|mezzo|wasser|bier|pils|wein|eistee|fritz|club.?mate|red bull|energy)\b|\d[,.]?\d*\s?(l|ml)\b/i;
const WITH_DRINK = /getränk|drink|\+\s?(cola|softdrink)|inkl\.?\s?(cola|getr)/i;
const PROMO_CAT = /aktion|deal|angebot|beliebt|popular|empfehl|neu\b|highlight/i;
// Hashed CSS-module classes: only the stable prefix is matched, the "__xxxxx" suffix changes with each site build.
// styles.css repeats AD_WEBVIEW literally.
const AD_WEBVIEW = '[class*="embedded-webview_blueprint"]';
const CAROUSEL = '[class*="carousel-style_container"]';
