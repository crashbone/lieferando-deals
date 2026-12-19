# Lieferando Deals

Violentmonkey userscript for lieferando.de. On the restaurant list page it adds a `Fırsatlar` section under "Noch einmal bestellen" with every item-level discount near the selected address, ranked by what the basket really costs, and folds the site's ads into an `ADS` bar.

## Files
- Source is in `src/`; the installable file `lieferando-deals.user.js` is build output. Never edit it by hand.
- After every change: `node tools/build.mjs` (joins `src/` in the order of `PARTS`, inlines `ui/styles.css` as `CSS`, runs `node --check`).
- `src/header.js` userscript metadata and `@version` · `core/` constants, helpers, `health` checks · `data/` address, menu cache, offer pricing, scan · `logic/` basket math, the AI export/import · `ui/` styles, ads, section rendering, mounting.
- All parts share one scope inside one IIFE: no imports. A file may only use what files earlier in `PARTS` define (functions are hoisted, `const` is not).

- `AGENTS.md` (this file) holds the project rules for any AI coding tool; `CLAUDE.md` only imports it with `@AGENTS.md`.
- Git repo. Anything about the person working on it (names, personal rules, workflow) goes in `CLAUDE.local.md`, which is ignored. Ignored as well: `lf-*.json` and `lieferando-probe.json` are probe dumps from the live site and stay ignored (personal data).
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
- React re-renders the list: a MutationObserver re-places the section and the ADS bar. Code run from the observer must not change the DOM when nothing changed, or it loops.

## Flow
A round has three numbered steps: 1 scan (automatic on the first visit for an address, after `START_DELAY`), 2 `Prompt'u kopyala` (every deal as TSV with exact totals plus instructions), 3 paste the AI's JSON and `Uygula` (becomes `ld.claude`: sections incl. Featured, meal/side/drink tags). Deals show only after step 3, as the AI's 5–6 sections plus a code-made "All" tab (second). A round lasts `ROUND_MIN` (30) minutes; the ring shows the time left and restarts the round when clicked. Code computes prices and totals and applies filters; it never groups. Details in `docs/MAINTENANCE.md` → AI round trip.
Order history: once the user opens their orders, the newest 20 orders are read one by one in a frame under each card of the Bestellungen modal, only while it is open, and go into the prompt as `<order_history>`; see MAINTENANCE.md → Order history.

## Request budget
The goal is to never look like a bot: keep requests as few and as calm as a person browsing would make.
- A 429 stops the scan at once and blocks requests for `BLOCK_MIN` (`ld.blockedUntil`); never retry sooner.
- A scan: 1 discovery + ~17 offer batches + 2 menu files per restaurant whose offered items are not cached. 2 in parallel.
- Menus are cached per restaurant (`ld.menu.<slug>`, only the offered variations, `MENU_TTL_H` 48 h). First scan ≈ 340 requests, later scans ≈ 20 plus menus of new offers. The console logs the count of each scan.
- Order history: one order page at a time, 3–8 s apart, ~5 requests each (the page's own), each order at most twice and never again once read.
- While developing, never run a full scan to measure or test. Count from the code, or test against one or two restaurants.

## Decisions
- Ads stay in a foldable `ADS` bar instead of being removed: they are sometimes worth seeing (e.g. 50 % app deals).
- Order data comes only from pages the user can open in the browser, never from the orders API with the login token; reading happens visibly in the modal, never hidden.
- Design: no emoji icons or decorative extras; the `frontend-design` skill (Anthropic, kept locally in `.claude/skills/`, not in git) is the reference.
- Grouping and ranking are the AI's job; code never decides categories.

## Rules
- Everything in the code is English. UI text says "AI", never "Claude": any AI chat works. UI text goes through `t()` in `src/core/i18n.js` (TR, EN, DE; the site's language unless one is picked next to Filter, `ld.lang`). The prompt asks the AI for titles in that language.
- Plain JavaScript, no dependencies. Comment only what the code cannot show.
- DOM ids and classes prefixed `ld-`, storage keys `ld.`.
- Until the user says otherwise, the version stays 1.0 and the repo keeps a single commit: changes are amended into it, and pushed (force) only when the user asks. After that, versions go 1.1, … 1.9, 1.10, 1.11 and on; the major number does not change by itself.
- Installed scripts don't follow the file on disk: the user re-imports it in Violentmonkey.
