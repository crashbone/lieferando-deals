# Maintenance

What this script assumes about lieferando.de, how each assumption fails, and what to do then. Keep this file true: every change that adds, removes or moves an assumption updates it in the same step.

## How a breakage shows up
Every assumption reports to `health` (`src/core/health.js`):
- In the section: `⚠ Site değişmiş olabilir: <check> (<detail>)`.
- In the console: `[ld] health <check>: FAIL · <detail>` once per change, `[ld] scan: N requests …` after each scan.

Start every investigation from the check name in the table below. Debug snippets for the console must copy their result themselves (`copy(...)`, synchronous; after an `await` Firefox drops the clipboard write, then download a file instead), must send no request, and must never output tokens (`oidc.*`, `id_token`, `access_token`).

## Assumptions and fixes
| Check | Assumption | Likely failure | Fix |
|---|---|---|---|
| `address` | `activeAddress` cookie holds `{address:{location:{lat,lng,locationSlug}}}`; `localStorage.recentlyActiveLocations[].geometry.coordinates` is `[lon, lat]`. Also fails when the user simply has no address selected. | Cookie renamed or reshaped. | Search cookies and `localStorage` for `lat`/`lng` with a snippet, update `readAddress` in `src/data/address.js`. |
| `anchor` | `h2` "Noch einmal bestellen" inside a `[class*="u-margin-blockEnd"]` block; fallback `main[class*="main-content"]`. | Classes renamed, heading text changed, page not German. | Dump the `main` skeleton (tag + classes, 5 levels) and update `anchorPoint` in `src/ui/mount.js`. |
| — (ads) | Ad webviews match `[class*="embedded-webview_blueprint"]`; promo carousel is a `[class*="carousel-style_container"]` without an `h2` next to it, containing "Jetzt bestellen". | Ads show again or the ADS bar disappears. Not a health check: zero ads is a normal state. | Inspect the ad, update `AD_WEBVIEW` in `config.js` **and** the literal selector in `styles.css`, or the promo test in `src/ui/ads.js`. |
| `api.discovery` | `rest.api…/discovery/de/restaurants/enriched` returns `restaurants[]` with `id`, `uniqueName`, `deals`, `minimumDeliveryValue`. | Endpoint versioned or fields renamed. | Open the list page with DevTools → Network, filter `enriched`, compare with `fetchRestaurants` in `src/data/scan.js`. |
| `api.offers` | `consumeroffers/notifications/de` takes up to 10 repeated `restaurantIds` and returns `offerNotifications[].offerMenuItems[]`. | 400 for every batch (limit changed), or field renamed. | Test with 1, 5, 10 ids by hand; adjust `OFFER_CHUNK` or parsing. |
| `api.menu` | `globalmenucdn…/<slug>_de_items.json` (`Items[].Variations[]`) and `_de_manifest.json` (`Menus[].Categories[].ItemIds`). | More than half of the menus fail. | Open one restaurant page, look at Network for the menu files, update `indexMenu` in `src/data/menu-cache.js`. |
| `deals` | `offerMenuItems[].id` equals a menu `Variations[].Id`. | Offers exist but nothing matches. | Compare one offer id with the items file; the id may have moved to `Items[].Id` or gained a suffix. |
| `orders.list` | The "Bestellungen" modal (list page `?openOnWeb=true#bestellverlauf`) has one `[data-qa^="order-card-item-<orderId>"]` per order; its `pie-card` text is restaurant, date ("Vor 5 Minuten" / "Heute um" / "Gestern um" / "12. Dezember 2026 um 17:55"), a hidden line, total. | Cards exist but none parses. | Run the card probe from the session notes on the modal; fix `captureOrderList` / `orderDate` in `src/data/orders.js`. |
| `orders.serviceFee` | The "Servicegebühr" on read order pages equals `serviceFee(Zwischensumme)`: 5 %, cut to the cent, max 1,19 €. | A read order's fee differs by more than 1 cent. | Update `SERVICE_RATE`/`SERVICE_MAX` in `core/config.js` (the message lists subtotal → fee pairs). |
| `orders.frame` | Order pages render and get read inside a frame on lieferando.de. | A frame read timed out and no frame has ever read an order. | The site may send frame-blocking headers now. Reading stays off by design (no hidden tab); find another visible way or drop the feature. |
| `orders.detail` | `/foodtracker/<orderId>` shows the receipt with `data-qa` `item-details` (line "N Name für X €"), `receipt` ("Label X €" lines), `payment-info-total-amount`, `restaurant-info-name`, `restaurant-info-logo-link` (`/speisekarte/<slug>`), partly inside shadow roots. The `#ld-read` hash survives the page load. | 2+ order tabs opened, none read. | Open one order page with `#ld-read`; if the banner is missing, the hash got dropped (mark the tab another way); else fix the selectors in `readOrderPage`. |
| `api.hours` | The menu manifest has `RestaurantInfo.RestaurantOpeningTimes[]` with a `delivery` entry, `TimesPerDay[{DayOfWeek, Times[{FromLocalTime, ToLocalTime}]}]`. | Manifests fetched but none has it. | Cards just omit the closing time; find the hours in a manifest and update `deliveryHours` in `src/data/menu-cache.js`. |
| `api.distance` | Each discovery restaurant has `driveDistanceMeters`. | Field missing. | Cards just omit km; look for the new distance field in the `enriched` response and map it in `fetchRestaurants`. |
| — (429) | The site never answers 429 at our pace. | `⏸ … (429)` line; no request for `BLOCK_MIN`. | Do not retry sooner. Lower `PARALLEL`, raise `ROUND_MIN`, or skip menus that are cached. |

## AI round trip
- Sections come only from the AI. Code supplies the data and the exact numbers (price, basket total, minimum-order gap, fee) and applies filters on top; it never ranks or groups by itself. Without an answer for the current scan no deal is shown at all.
- The prompt (`src/logic/claude.js`) follows Anthropic's prompting guide: TSV data first in `<data>`, then `<context>` (goal and why), `<instructions>`, `<examples>`, `<output_format>` last. Keep that order when editing it.
- The import takes the text between the first `{` and the last `}`, so a code fence or a sentence around the JSON is fine. Unknown ids are skipped. A broken answer shows which part is missing; never try to repair JSON.
- A round is one scan plus the answer made from it (`basedOn` = scan `at`). Stage comes from storage: no scan → 1 Tara; `ld.exportKeys.at` ≠ scan → 2 Kopyala; no `ld.claude` with `basedOn` = scan → 3 Yapıştır; else the deals.
- A round is valid `ROUND_MIN` (30) minutes from the scan. The ring shows the minutes left (red from 5), and is the restart button (hover: reload icon + floating "Sıfırdan başla"). Restart deletes `ld.claude` and `ld.exportKeys` and scans again. When the time is up the deals hide behind "Bu turun süresi doldu" with "Yine de göster". There is no automatic rescan any more; only the first visit for an address scans by itself.
- Changing the prompt's output shape or the export mapping: bump `CLAUDE_VERSION`; an older `ld.claude` is then dropped.
- If answers start breaking often: the next step is an AI API with structured outputs (e.g. the the AI API) (guaranteed JSON), not a smarter parser. That needs an API key and costs money; ask first.

## Cards and pages
- A card: name; restaurant (width-capped), ★, km, Min., Teslimat, closing time (red within 60 min; from the hours stored with the menu cache, so menus cached before 1.1 show none until they expire, ≤ 48 h) on one wrapping line; badge, struck price, item price; one "Toplam" line (`basket().total`: item + top-up to the minimum + delivery).
- Categories are tabs: the AI's sections plus a code-made All tab (every deal, second; the Recommended sort falls back to basket total there). Two neighbours are active and their lists show stacked. A click makes the clicked tab the first of the pair; dragging the highlighted pair moves it; dragging elsewhere scrolls the strip. A pair move slides the lists vertically.
- Each list is pages of `cols()` × 2 cards with arrows and a "page / pages" counter; a page turn slides sideways. Filters and sort apply to every tab.
- UI language: `t()` in `src/core/i18n.js`, TR/EN/DE. Default is the site's `<html lang>` (en, else de); the TR/EN/DE switch next to Filter stores `ld.lang`. the AI titles are written in the language active when the prompt was copied; switching later does not translate them.
- Filters live in a drawer that opens from the section's left edge (over the section only; closes on backdrop, Esc, Tamam): one sort (Önerilen = the AI's order, Tutar, İndirim, Teslimat, Minimum, Mesafe, with Artan/Azalan), two-thumb ranges with quick chips for Ödenecek tutar, Teslimat ücreti, Minimum sipariş (the slider maximum means no limit), and İçecek. Saved in `ld.filters`.
- Some menu image URLs do not load: `photo()` falls back to the restaurant logo, then to a plain tile with the restaurant name.
- Look: no emoji icons, sentence-case labels, one accent (the amount to pay). The `frontend-design` skill (local only, `.claude/skills/`) (Anthropic's) is the reference; old the AI titles with a leading emoji are stripped on render.

## Order history
- Source is only what Lieferando shows: the modal list, then each order page in a frame inside a speech bubble under that order's card in the modal (fixed 1000 × 640 page scaled to the bubble), one at a time, only while the modal is open, `ORDER_GAP` 3–8 s apart, closed after reading or `ORDER_TIMEOUT`. No own API request, no token.
- About 5 requests per order page (the page's own: order, tracking, marketing, an ad). 20 orders ≈ 100 requests over ~3 min. Each order is opened at most `ORDER_TRIES` times, and never again once `ld.od.<id>` exists; new orders later only open the new ones.
- Only the newest `ORDER_LIMIT` (20) orders are read. The modal loads more on scroll; older ones are stored but not opened.
- There is no background-tab fallback on purpose (reading must stay visible). If no frame has ever read an order and one times out, health `orders.frame` fires: the site may refuse frames; reading then just fails (each order at most `ORDER_TRIES`).
- While orders are left, `#ld-obox` sits sticky at the top of the column that holds the order cards (`ordersColumn`: on wide screens the modal is a row with a side column, so the modal itself would squeeze the box into a column of its own): bar, the order being read or the countdown, Durdur. The modal scrolls to the card being read, which gets an orange outline. Closing the modal mid-read gives the try back. The section has one summary line. No link to the modal: `?openOnWeb=true#bestellverlauf` as a link did not open it; the text points to the account menu (Bestellungen).
- One list tab runs the queue (`ld.ordersLock`). Two tabs reaching a free lock in the same second could open two order pages at once; rare, accepted.
- Under each modal card the items, fees and total are added (`decorateOrderCards`). The prompt gets `<order_history>` (restaurants with count/last/avg, top 40 items).
- Not stored: address, name, phone, order reference.
- Testing the reader: with the Bestellungen modal open run `location.hash = 'ld-test-orders'` in the console. The 2 newest orders lose their details and are read again (2 order pages). Only when the user asks for a test.
- Reading runs only while the Bestellungen modal is open; it stops when the newest 20 are read (each at most twice).

## Known gaps (not bugs yet)
- **MBW:** basket totals assume the minimum order value counts the discounted price. Unverified; if the site counts the full price, `basket()` in `src/logic/basket.js` must use `deal.base * deal.qty`.
- **Drinks:** `drink` / `withDrink` come from category and name regexes in `config.js`. Expect false hits (e.g. "Wasserbüffel"). the AI's `drink` tags are added on top for filtering.
- **Free items without a minimum spend:** their basket total is just the restaurant's minimum order value plus fee; the qualifying purchase they need is unknown, so the total can look too low when the minimum order value is 0.
- **Language:** detection uses German texts ("Noch einmal bestellen", "Jetzt bestellen"). Another site language breaks `anchor` (falls back) and the promo detection.
- **Only lieferando.de:** other Just Eat Takeaway domains use the same APIs with another country code; not supported.
- **Service fee:** "Servicegebühr 5% (max 1,19 €)", cut down to the cent (14,92 → 0,74). Basket totals include it (`serviceFee` in `logic/basket.js`, `SERVICE_RATE`/`SERVICE_MAX` in config). Health `orders.serviceFee` compares it with the fee on every read order page; if it fires, update the two constants.

## Storage
| Key | Content | Lifetime |
|---|---|---|
| `ld.data` | Last scan `{v, at, addr, restaurants, deals}` | Replaced by each scan; deleted at start if `v` ≠ `DATA_VERSION`. |
| `ld.menu.<slug>` | Offered variations of one restaurant `{v, at, items}` | `MENU_TTL_H`; expired or old-version entries deleted at start. |
| `ld.blockedUntil` | Timestamp after a 429 | Ignored once past. |
| `ld.exportKeys` | `{at, keys}`: prompt row index → deal key, `at` = scan time | Replaced by each export. |
| `ld.orders` | `{v, seenAt, list: {id: {id, rest, at, total, tries}}}` from the modal | Kept; dropped only if `v` ≠ `ORDERS_VERSION`. |
| `ld.od.<orderId>` | `{at, slug, rest, items[{qty, name, price}], costs{label: €}, total, pay}` | Kept forever; its existence means "read, never open again". |
| `ld.ordersLock`, `ld.ordersPaused`, `ld.ordersFrameOk` | Queue lock, Durdur switch, a frame has worked once | Lock expires by itself. |
| `ld.lang` | Picked UI language `tr`/`en`/`de` | Kept. |
| `ld.filters` | `{pay, fee, mov: [lo, hi], drink, sort, dir}` | Kept; unknown keys fall back to defaults. |
| `ld.claude` | `{v, basedOn, at, sections[{title, keys}], meal, side, drink}` | Replaced by each import; dropped if `v` ≠ `CLAUDE_VERSION`. |

Changing the shape of `ld.data`: bump `DATA_VERSION`; of `ld.menu.*`: bump `MENU_VERSION` (costs a full ~340-request scan, so only when the menu shape really changes). Never write migration code for a cache; dropping it costs one scan.

## Release checklist
1. Edit `src/`, never `lieferando-deals.user.js`.
2. Bump `@version` in `src/header.js`.
3. `node tools/build.mjs` (includes `node --check`).
4. Update this file and `AGENTS.md` if an assumption, key or request count changed.
5. No full scan to test: count requests from the code, or test 1–2 restaurants.
6. The user re-imports the built file in Violentmonkey.
