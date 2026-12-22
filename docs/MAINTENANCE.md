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
| — (ads) | Ad webviews match `[class*="embedded-webview_blueprint"]`; promo carousel is a `[class*="carousel-style_container"]` without an `h2` next to it, containing "Jetzt bestellen". | Ads show again or the ADS bar disappears. Not a health check: zero ads is a normal state. | Inspect the ad, update `AD_WEBVIEW` in `config.js` **and** the literal selector in `src/ui/styles/base.css`, or the promo test in `src/ui/ads.js`. |
| `api.discovery` | `rest.api…/discovery/de/restaurants/enriched` returns `restaurants[]` with `id`, `uniqueName`, `deals`, `minimumDeliveryValue`. | Endpoint versioned or fields renamed. | Open the list page with DevTools → Network, filter `enriched`, compare with `fetchRestaurants` in `src/data/scan.js`. |
| `api.offers` | `consumeroffers/notifications/de` takes up to 10 repeated `restaurantIds` and returns `offerNotifications[].offerMenuItems[]`. | 400 for every batch (limit changed), or field renamed. | Test with 1, 5, 10 ids by hand; adjust `OFFER_CHUNK` or parsing. |
| `api.menu` | `globalmenucdn…/<slug>_de_items.json` (`Items[].Variations[]` with `BasePrice`, `DealOnly`) and `_de_manifest.json` (`Menus[].Categories[].ItemIds`). | More than half of the menus of a scan fail, or `FILL_MAX_ERRORS` in a row while the rest is read. | Open one restaurant page, look at Network for the menu files, update `indexMenu` / `fetchMenu` in `src/data/menu-cache.js`. |
| `orders.match` | Item names on order pages equal menu item names (compared without case, spaces and punctuation, with or without the variation). | 5+ ordered items at restaurants with a cached menu, none found. | Compare one `ld.od.<id>` name with the menu's `Items[].Name`; adjust `plainName` / `indexMenu`. Until then ordered normal-price dishes are missing from the prompt. |
| — (photos) | Menu photos come from Cloudinary with free `c_thumb,w_<n>` sizes (600 on cards, 160 on tiles). | Cards show the restaurant logo instead of the dish. | Try the URL of one photo with the size the site itself uses, change `imgUrl` in `src/ui/photo.js`. |
| `deals` | `offerMenuItems[].id` equals a menu `Variations[].Id`. | Offers exist but nothing matches. | Compare one offer id with the items file; the id may have moved to `Items[].Id` or gained a suffix. |
| `orders.list` | The "Bestellungen" modal (list page `?openOnWeb=true#bestellverlauf`) has one `[data-qa^="order-card-item-<orderId>"]` per order; its `pie-card` text is restaurant, date ("Vor 5 Minuten" / "Heute um" / "Gestern um" / "12. Dezember 2026 um 17:55"), a hidden line, total. | Cards exist but none parses. | Run the card probe from the session notes on the modal; fix `captureOrderList` in `src/data/orders/modal.js` / `orderDate` in `parse.js` next to it. |
| `orders.serviceFee` | The "Servicegebühr" on read order pages equals `serviceFee(Zwischensumme)`: 5 %, cut to the cent, max 1,19 €. | A read order's fee differs by more than 1 cent. | Update `SERVICE_RATE`/`SERVICE_MAX` in `core/config.js` (the message lists subtotal → fee pairs). |
| `orders.frame` | Order pages render and get read inside a frame on lieferando.de. | A frame read timed out and no frame has ever read an order. | The site may send frame-blocking headers now. Reading stays off by design (no hidden tab); find another visible way or drop the feature. |
| `orders.detail` | `/foodtracker/<orderId>` shows the receipt with `data-qa` `item-details` (line "N Name für X €"), `receipt` ("Label X €" lines), `payment-info-total-amount`, `restaurant-info-name`, `restaurant-info-logo-link` (`/speisekarte/<slug>`), partly inside shadow roots. The `#ld-read` hash survives the page load. | 2+ order tabs opened, none read. | Open one order page with `#ld-read`; if the banner is missing, the hash got dropped (mark the tab another way); else fix the selectors in `readOrderPage`. |
| `api.hours` | The menu manifest has `RestaurantInfo.RestaurantOpeningTimes[]` with a `delivery` entry, `TimesPerDay[{DayOfWeek, Times[{FromLocalTime, ToLocalTime}]}]`. | Manifests fetched but none has it. | Cards just omit the closing time; find the hours in a manifest and update `deliveryHours` in `src/data/menu-cache.js`. |
| `api.distance` | Each discovery restaurant has `driveDistanceMeters`. | Field missing. | Cards just omit km; look for the new distance field in the `enriched` response and map it in `fetchRestaurants`. |
| — (429) | The site never answers 429 at our pace. | `⏸ … (429)` line; no request for `BLOCK_MIN`. | Do not retry sooner. Lower `PARALLEL`, raise `ROUND_MIN`, or skip menus that are cached. |

## AI round trip
- Tiers, themes and combinations come only from the AI. Code supplies the data and the exact numbers (price, basket total, minimum-order gap, fee), preselects the rows and applies filters; it never rates or groups. Without an answer for the current scan nothing is shown.
- Rows (`exportItems`, at most `CLAUDE_LIMIT`): always what was ordered before and, where a drink is on offer, a cheaper normal-price drink; then one meal of every restaurant whose menu was read; then the discounts by basket total with `NORMAL_ROWS` kept free for normal-price dishes (every restaurant's best before anybody's second, at most `NORMAL_PER_REST`). The candidates are picked by lowest basket total, then by highest price: below the minimum order value the total is the same, so the dearer dish is more food.
- Layout (made for a fast answer): rows are grouped under one `## R<n>` line per restaurant, alphabetically so that branches of a chain are neighbours; offers or sizes of one dish stand together under a line with their number. `R<n>` is the restaurant's position in `exportRests(ld.export.items)`, so the row order must not change after the export.
- Types: `menuKind` fills in meal / side / drink from the restaurant's category (`DRINK_CAT`, `SIDE_CAT`), a drink also from its name; the AI only returns corrections (`types`). Where the category named the type, a corrected item stays under both kinds and the card says "Menüde: <category>"; where it was only our guess (name, or the default "meal"), the AI's word replaces it.
- Chains: the AI picks one branch and returns the others in `skip`. Their items disappear from the page, except those the AI used anyway or that were ordered before. `skippedBranches` ignores a number when no restaurant starting with the same word stays.
- `ld.export` keeps these rows; ids in the prompt are their indexes, and "All products" shows exactly them, minus dropped branches. Copying again in the same round reuses them, so an answer to either copy fits. `round` in the answer must match, else it belongs to an older prompt.
- Combinations: `add` (a side or drink) with up to three meals of the same restaurant (others are dropped on import). The total is that of both items together. The tier belongs to the shown meal, so it changes with the choice.
- The prompt (`src/logic/prompt.js`) follows Anthropic's prompting guide: TSV data first in `<data>`, then `<context>` (goal and why), `<instructions>`, `<examples>`, `<output_format>` last. Keep that order when editing it.
- The import takes the text between the first `{` and the last `}`, so the code block the prompt asks for (one-click copy) or a sentence around the JSON is fine. Unknown ids are skipped. A broken answer shows which part is missing; never try to repair JSON.
- A round is one scan plus the answer made from it (`basedOn` = scan `at`). Stage comes from storage: no scan → 1 Tara; `ld.export.at` ≠ scan → 2 Kopyala; no `ld.claude` with `basedOn` = scan → 3 Yapıştır; else the deals.
- A round is valid `ROUND_MIN` (30) minutes from the scan. The ring shows the minutes left (red from 5), and is the restart button (hover: reload icon + floating "Sıfırdan başla"). Restart deletes `ld.claude` and `ld.export` and scans again. When the time is up the deals hide behind "Bu turun süresi doldu" with "Yine de göster". There is no automatic rescan any more; only the first visit for an address scans by itself.
- Changing the prompt's output shape or the export mapping: bump `CLAUDE_VERSION`; an older `ld.claude` is then dropped.
- If answers start breaking often: the next step is an AI API with structured outputs (e.g. the the AI API) (guaranteed JSON), not a smarter parser. That needs an API key and costs money; ask first.

## Cards and pages
- A card: photo; name; restaurant (width-capped), ★, km, Min., Teslimat, closing time (red within 60 min; from the hours stored with the menu cache) on one wrapping line; badge, struck price, item price; one "Toplam" line (`basket().total`: items + top-up to the minimum + delivery + service fee). A combination adds a row for the small item and tiles for the other meals; picking one slides the big photo (`slidePhoto`) and changes the rest at once. Fixed height: 16:9 photo + 164 px of text; changing a line's height in `src/ui/styles/card.css` means changing the 164.
- Tier mark: three-part line on the top edge plus a paper tag. Hidden inside a tier's sub tab.
- Main tabs: all products, discounted, then the AI's themes. The first two have sub tabs: all (sorted by basket total) and the tiers that have something; the best such tier opens first.
- Each list is pages of `cols()` × 2 cards with arrows and a "page / pages" counter; a page turn slides sideways. Filters and sort apply to every tab.
- UI language: `t()` in `src/core/i18n.js`, TR/EN/DE. Default is the site's `<html lang>` (en, else de); the TR/EN/DE switch next to Filter stores `ld.lang`. the AI titles are written in the language active when the prompt was copied; switching later does not translate them.
- Filters live in a drawer that opens from the section's left edge (over the section only; closes on backdrop, Esc, Tamam): one sort (Önerilen = the AI's order, Tutar, İndirim, Teslimat, Minimum, Mesafe, with Artan/Azalan), two-thumb ranges with quick chips for Ödenecek tutar, Teslimat ücreti, Minimum sipariş (the slider maximum means no limit), Ürün (Yemekler by default, Yan ürünler, İçecekler: from the menu plus the AI's corrections) and İçecek. Saved in `ld.filters`.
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
- **Drinks:** `drink` / `withDrink` come from category and name regexes in `config.js`. Expect false hits (e.g. "Wasserbüffel"). The AI corrects them (`types`). A side in a category that does not say so counts as a meal until the AI corrects it.
- **Normal prices:** `BasePrice` is the price without required extras, and up to 7 days old for restaurants without offers. A dish with paid mandatory choices can cost more.
- **Free items without a minimum spend:** their basket total is just the restaurant's minimum order value plus fee; the qualifying purchase they need is unknown, so the total can look too low when the minimum order value is 0.
- **Language:** detection uses German texts ("Noch einmal bestellen", "Jetzt bestellen"). Another site language breaks `anchor` (falls back) and the promo detection.
- **Only lieferando.de:** other Just Eat Takeaway domains use the same APIs with another country code; not supported.
- **Service fee:** "Servicegebühr 5% (max 1,19 €)", cut down to the cent (14,92 → 0,74). Basket totals include it (`serviceFee` in `logic/basket.js`, `SERVICE_RATE`/`SERVICE_MAX` in config). Health `orders.serviceFee` compares it with the fee on every read order page; if it fires, update the two constants.

## Storage
| Key | Content | Lifetime |
|---|---|---|
| `ld.data` | Last scan `{v, at, addr, restaurants, deals}` | Replaced by each scan; deleted at start if `v` ≠ `DATA_VERSION`. |
| `ld.menu.<slug>` | Kept items of one restaurant `{v, at, items, hours, names}`; `names` = the ordered names it was searched for | `MENU_TTL_H` with offers, else `MENU_PLAIN_TTL_H`; expired or old-version entries deleted at start. Violentmonkey loads all values into every page: never store whole menus. |
| `ld.fillLock` | Tab that reads the remaining menus `{me, until}` | Runs out by itself after 30 s. |
| `ld.blockedUntil` | Timestamp after a 429 | Ignored once past. |
| `ld.export` | `{v, at, items}`: the rows of the prompt, `at` = scan time | Replaced by the first export of a round; dropped if `v` ≠ `CLAUDE_VERSION`. |
| `ld.orders` | `{v, seenAt, list: {id: {id, rest, at, total, tries}}}` from the modal | Kept; dropped only if `v` ≠ `ORDERS_VERSION`. |
| `ld.od.<orderId>` | `{at, slug, rest, items[{qty, name, price}], costs{label: €}, total, pay}` | Kept forever; its existence means "read, never open again". |
| `ld.ordersLock`, `ld.ordersPaused`, `ld.ordersFrameOk` | Queue lock, Durdur switch, a frame has worked once | Lock expires by itself. |
| `ld.lang` | Picked UI language `tr`/`en`/`de` | Kept. |
| `ld.filters` | `{pay, fee, mov: [lo, hi], kind, drink, sort, dir}` | Kept; unknown keys fall back to defaults. |
| `ld.claude` | `{v, basedOn, at, tiers[3][ids], combos[{add, meals[{id, tier}]}], themes[{title, ids}], types{meal, side, drink}, skip[rid]}` | Replaced by each import; dropped if `v` ≠ `CLAUDE_VERSION`. |

Changing the shape of `ld.data`: bump `DATA_VERSION`; of `ld.menu.*`: bump `MENU_VERSION` (costs a full ~340-request scan, so only when the menu shape really changes). Never write migration code for a cache; dropping it costs one scan.

## Release checklist
1. Edit `src/`, never `lieferando-deals.user.js`.
2. Bump `@version` in `src/header.js`.
3. `node tools/build.mjs` (includes `node --check`).
4. Update this file and `AGENTS.md` if an assumption, key or request count changed.
5. No full scan to test: count requests from the code, or test 1–2 restaurants.
6. The user re-imports the built file in Violentmonkey.
