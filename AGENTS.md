# Lieferando Deals

Violentmonkey userscript for lieferando.de. On the restaurant list page it adds a `Fırsatlar` section under "Noch einmal bestellen" with the discounts near the selected address and good normal-price dishes next to them, compared by what the basket really costs, and folds the site's ads into an `ADS` bar. Shared rules for this folder's userscripts: `../AGENTS.md`.

## Files
- Build output: `lieferando-deals.user.js`. `tools/build.mjs` joins `src/` in the order of `PARTS`, inlines `ui/styles/*.css` (order: `STYLES`) as `CSS`, and fails when a file is in neither list. The built file is long on purpose; it is never edited.
- `src/header.js` userscript metadata and `@version`.
- `src/core/` constants (`config`), texts (`i18n`), helpers (`util`), site checks (`health`).
- `src/data/` what comes from the site: `address`, `scan`, `menu-cache`, `menu-fill` (slow reading after the scan), `offers` (offer prices and labels). `data/orders/`: `parse` (texts to numbers and dates), `store`, `modal` (the order list), `page` (one order page), `queue` (when to open the next).
- `src/logic/` no DOM: `basket` (totals), `rows` (which items go into the prompt), `prompt` (its text), `answer` (reading the AI's JSON).
- `src/ui/` one file per part of the section: `state`, `photo`, `card`, `ring`, `steps`, `filters`, `tabs` (entries per tab), `pages`, `section` (puts them together); beside it `ads`, `orders-ui` (order modal), `mount` (scan start, placing, observers). `ui/styles/` has the matching CSS.
- One file, one job: when a file starts doing a second thing or passes about 150 lines, split it and add it to `PARTS`.
- All parts share one scope inside one IIFE: no imports. A file may only use what files earlier in `PARTS` define (functions are hoisted, `const` is not).
- Git repo; `CLAUDE.local.md` is ignored. Ignored as well: `lf-*.json` and `lieferando-probe.json` are probe dumps from the live site and stay ignored (personal data).
- `docs/MAINTENANCE.md`: every assumption about the site, how it breaks, how to fix it, storage keys, release checklist.

## Long-term rule
Every change is made for the long run: update `docs/MAINTENANCE.md` and this file in the same step, and think about how the change can break later. When a pitfall would be hard to remember from a note, make the code robust instead (a `health` check, a fallback, a version bump) and document that. Any new assumption about the site gets a `check(...)` and a row in MAINTENANCE.md.

## Data sources (all public, no login)
| What | Request | Notes |
|---|---|---|
| Restaurants | `rest.api…/discovery/de/restaurants/enriched?latitude&longitude&serviceType=delivery` | `deals`, `deliveryCost`, `minimumDeliveryValue` (€), `deliveryFees.restaurants[id].bands` (cents). |
| Offers | `rest.api…/consumeroffers/notifications/de?optionalProperties=offerMenuItems&restaurantIds=…` | Ids as repeated params, at most 10 (11+ → 400; a comma list returns empty). `offerMenuItems[].id` is a variation id. Prices in cents. |
| Menu | `globalmenucdn…/<uniqueName>_de_items.json` and `_de_manifest.json` | `BasePrice` in €. Category `ItemIds` equal `Items[].Id` exactly (may contain `|suffix`). A manifest has several `Menus`. |

The address comes from the site's `activeAddress` cookie (`lat`, `lng`, `locationSlug`); the street label from `localStorage.recentlyActiveLocations`. The page's own discovery request is not reliable: after a reload the list is served without it.

## Page structure (CSS-module classes, match only the stable prefix)
- Ads: `[class*="embedded-webview_blueprint"]` (iframe webviews). Promo carousel: a `[class*="carousel-style_container"]` whose parent has no `h2`, containing "Jetzt bestellen".
- Anchor: the `[class*="u-margin-blockEnd"]` block around `h2` "Noch einmal bestellen"; fallback: top of `main[class*="main-content"]`.
- Colours: the site's `--xds-color-*` tokens; dark mode is `html[data-color-mode=dark]`.
- React re-renders the list: a MutationObserver re-places the section and the ADS bar.

## Flow
A round has three numbered steps: 1 scan (automatic on the first visit for an address, after `START_DELAY`), 2 `Prompt'u kopyala` (up to `CLAUDE_LIMIT` rows as TSV grouped by restaurant, with exact totals plus instructions: the discounts, items ordered before, a few normal-price dishes per restaurant), 3 paste the AI's JSON and `Uygula` (becomes `ld.claude`: three tiers, combinations, themes, type corrections, dropped chain branches). Items show only after step 3. Main tabs: all products, discounted (both split into the tiers Kaçırma / İyi / Fena değil by sub tabs), then the AI's themes. A small discounted item is shown as a combination with up to three meals of the same restaurant. A round lasts `ROUND_MIN` (30) minutes; the ring shows the time left and restarts the round when clicked. Code computes prices and totals, preselects rows by total and applies filters; it never rates or makes themes. Details in `docs/MAINTENANCE.md` → AI round trip.
Order history: once the user opens their orders, the newest 20 orders are read one by one in a frame under each card of the Bestellungen modal, only while it is open, and go into the prompt as `<order_history>`; see MAINTENANCE.md → Order history.

## Request budget
- A 429 stops the scan at once and blocks requests for `BLOCK_MIN` (`ld.blockedUntil`); never retry sooner.
- A scan: 1 discovery + ~17 offer batches + 2 menu files per restaurant whose offered items are not cached. 2 in parallel.
- Menus are cached per restaurant (`ld.menu.<slug>`: only offered variations, ordered items, 8 normal-price candidates and the cheapest drink, never the whole menu). 48 h (`MENU_TTL_H`) for restaurants with offers, 7 days for the others. First scan ≈ 340 requests, later scans ≈ 20 plus menus of new offers. The console logs the count of each scan.
- After the scan the other open restaurants' menus are read one restaurant at a time (2 requests, then a 1–2 s pause), only while the list page is open: roughly 220 restaurants ≈ 440 requests over 5–8 min the first time, then nothing for 7 days. The prompt can be copied before it is done.
- Order history: one order page at a time, 3–8 s apart, ~5 requests each (the page's own), each order at most twice and never again once read.

## Decisions
- Ads stay in a foldable `ADS` bar instead of being removed: they are sometimes worth seeing (e.g. 50 % app deals).
- Order data comes only from pages the user can open in the browser, never from the orders API with the login token; reading happens visibly in the modal, never hidden.
- Design: no emoji icons or decorative extras; the `frontend-design` skill (Anthropic, kept locally in `.claude/skills/`, not in git) is the reference.
- Themes and ranking are the AI's job. The meal / side / drink type is taken from the restaurant's own menu category; the AI returns only corrections (repeating known types cost a lot of answer time) and never overrules the restaurant silently: such an item stays under both types with a note on the card.
- The prompt's layout and steps are there for a faster answer, and the prompt tells the AI so: help, not strict rules.
- "All products" is what the prompt contained, not every menu item: only the AI can tell dips from meals.
- Every card has the same height; the tier mark is hidden inside a tier's own sub tab.

## Rules
- UI text says "AI", never "Claude": any AI chat works. UI text goes through `t()` in `src/core/i18n.js` (TR, EN, DE; the site's language unless one is picked next to Filter, `ld.lang`). The prompt asks the AI for titles in that language.
- Prefix: `ld-` for DOM, `ld.` for storage.
- The repo now takes normal commits (no more amending into one); push only when the user asks. The script version is 1.01 now; the shared version rule applies from here on.
