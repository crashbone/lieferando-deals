// ==UserScript==
// @name         Lieferando Deals
// @namespace    lieferando-deals
// @version      1.01
// @description  Shows every item-level discount near your address inside the restaurant list, and folds the ads away.
// @match        https://www.lieferando.de/*
// @run-at       document-idle
// @inject-into  content
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_setClipboard
// @connect      rest.api.eu-central-1.production.jet-external.com
// @connect      globalmenucdn.eu-central-1.production.jet-external.com
// ==/UserScript==

// Built from src/ by tools/build.mjs — edit src/, not this file.
(() => {
  'use strict';

const CSS = `
/* Colours are the site's own --xds-* tokens; light and dark follow the site's data-color-mode. */
html {
  --ld-card: #fff;
  --ld-text: var(--xds-color-charcoal-80, #242e30);
  --ld-sub: var(--xds-color-charcoal-60, #5d7074);
  --ld-line: var(--xds-color-mozzarella-30, #dbd9d7);
  --ld-chip: var(--xds-color-mozzarella-10, #f5f3f1);
  --ld-skel: var(--xds-color-mozzarella-20, #efedea);
  --ld-accent: var(--xds-color-orange-30, #ff8000);
  --ld-tag: var(--xds-color-orange-10, #fddfc3);
  --ld-tagtext: var(--xds-color-orange-75, #944600);
}
html[data-color-mode=dark] {
  --ld-card: var(--xds-color-mozzarella-90, #262626);
  --ld-text: var(--xds-color-mozzarella-5, #fcfcfc);
  --ld-sub: var(--xds-color-mozzarella-50, #9e9c9a);
  --ld-line: var(--xds-color-mozzarella-75, #494847);
  --ld-chip: var(--xds-color-mozzarella-80, #3b3a39);
  --ld-skel: var(--xds-color-mozzarella-80, #3b3a39);
  --ld-tag: var(--xds-color-orange-90, #613105);
  --ld-tagtext: var(--xds-color-orange-20, #fbc592);
}

/* Ads: hidden until the ADS bar is opened. Same selector as AD_WEBVIEW in config.js. */
[class*="embedded-webview_blueprint"], .ld-ad-hidden { display: none !important; }
html.ld-ads-open [class*="embedded-webview_blueprint"], html.ld-ads-open .ld-ad-hidden { display: block !important; }
#ld-ads {
  display: flex; align-items: center; gap: 8px; margin: 8px 0 16px; padding: 8px 14px;
  border-radius: 12px; border: 1px dashed var(--ld-line); background: var(--ld-card); color: var(--ld-sub);
  cursor: pointer; font-size: 14px; font-weight: 700; user-select: none;
}
#ld-ads:hover { color: var(--ld-text); }

/* Deals section */
/* Faint tint and rounded edge: shows where our section starts and ends without competing with the site. */
#ld-deals { position: relative; color: var(--ld-text); background: color-mix(in srgb, var(--ld-text) 3%, transparent); border-radius: 20px; padding: 16px 18px 20px; }
#ld-deals.ld-has-drawer { min-height: 560px; }
#ld-deals .ld-head { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
#ld-deals .ld-grow { flex: 1; }
#ld-deals .ld-meta { font-size: 13px; color: var(--ld-sub); margin: 2px 0; }
#ld-deals .ld-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
#ld-deals .ld-btn {
  border: 0; border-radius: 999px; padding: 9px 18px; font: inherit; font-size: 14px; font-weight: 800; cursor: pointer; min-height: 38px;
}
#ld-deals .ld-btn.primary { background: var(--ld-accent); color: #fff; }
#ld-deals .ld-btn.ghost { background: transparent; color: var(--ld-text); border: 1px solid var(--ld-line); }
#ld-deals .ld-btn.quiet { background: none; color: var(--ld-text); text-decoration: underline; padding: 9px 6px; }
#ld-deals .ld-btn:disabled { opacity: .5; cursor: default; }
#ld-deals button:focus-visible, #ld-deals input:focus-visible, #ld-deals textarea:focus-visible { outline: 2px solid var(--ld-accent); outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) { #ld-deals * { transition: none !important; animation: none !important; } }

/* Ring: minutes left in the round; on hover it turns into the restart button, its label floats below. */
#ld-deals .ld-ring { position: relative; width: 46px; height: 46px; flex: none; border: 0; background: none; padding: 0; color: var(--ld-text); cursor: pointer; }
#ld-deals .ld-ring:disabled { cursor: default; }
#ld-deals .ld-ring svg:not(.ld-ico) { width: 100%; height: 100%; transform: rotate(-90deg); display: block; }
#ld-deals .ld-ring circle { fill: none; stroke-width: 7; }
#ld-deals .ld-ring .t { stroke: var(--ld-line); }
#ld-deals .ld-ring .f { stroke: var(--ld-accent); stroke-linecap: round; transition: stroke-dashoffset .4s; }
#ld-deals .ld-ring.ld-late .f { stroke: #e5484d; }
#ld-deals .ld-ring b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 14px; line-height: 1; }
#ld-deals .ld-ring b i { font-style: normal; font-size: 9px; font-weight: 700; display: block; }
#ld-deals .ld-ring .ld-num { text-align: center; }
#ld-deals .ld-ring .ld-ico { display: none; width: 18px; height: 18px; }
#ld-deals .ld-ring:not(:disabled):hover .ld-num, #ld-deals .ld-ring:not(:disabled):focus-visible .ld-num, #ld-deals .ld-ring.ld-expired .ld-num { display: none; }
#ld-deals .ld-ring:not(:disabled):hover .ld-ico, #ld-deals .ld-ring:not(:disabled):focus-visible .ld-ico, #ld-deals .ld-ring.ld-expired .ld-ico { display: block; }
#ld-deals .ld-ring.ld-expired .ld-ico { color: #e5484d; }
#ld-deals .ld-tip {
  position: absolute; left: 50%; top: calc(100% + 6px); transform: translateX(-50%); z-index: 4; white-space: nowrap; pointer-events: none;
  background: var(--ld-text); color: var(--ld-card); font-size: 12px; font-weight: 700; padding: 4px 8px; border-radius: 6px; opacity: 0; transition: opacity .15s;
}
#ld-deals .ld-ring:not(:disabled):hover .ld-tip, #ld-deals .ld-ring:not(:disabled):focus-visible .ld-tip { opacity: 1; }

/* Steps: the numbered line and the current step share one width. */
#ld-deals .ld-flow { max-width: 560px; display: flex; flex-direction: column; gap: 14px; margin-top: 8px; }
#ld-deals .ld-steps { display: flex; align-items: center; gap: 8px; }
#ld-deals .ld-dash { flex: 1; height: 2px; background: var(--ld-line); }
#ld-deals .ld-dash.ok { background: #2e9e6a; }
#ld-deals .ld-sn { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: 800; background: var(--ld-chip); border: 1px solid var(--ld-line); }
#ld-deals .ld-sn.done { background: #2e9e6a; border-color: #2e9e6a; color: #fff; }
#ld-deals .ld-sn.now { background: var(--ld-accent); border-color: var(--ld-accent); color: #fff; }
#ld-deals .ld-step { border: 1px solid var(--ld-accent); border-radius: 14px; padding: 14px 16px; background: var(--ld-card); display: flex; flex-direction: column; gap: 8px; }
#ld-deals .ld-step .ld-meta { margin: 0; }
#ld-deals .ld-step-title { font-size: 17px; }
#ld-deals .ld-paste {
  width: 100%; height: 42px; min-height: 42px; box-sizing: border-box; resize: vertical; font: inherit; font-size: 12px; padding: 8px;
  background: var(--ld-chip); color: var(--ld-text); border: 1px dashed var(--ld-line); border-radius: 10px;
}
#ld-deals .ld-bar { height: 4px; border-radius: 4px; background: var(--ld-skel); overflow: hidden; }
#ld-deals .ld-bar i { display: block; height: 100%; width: 0; background: var(--ld-accent); transition: width .3s; }
#ld-deals .ld-expired-box { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 14px; background: var(--ld-card); border: 1px solid var(--ld-line); max-width: 560px; margin-top: 8px; }
#ld-deals .ld-warn { font-size: 13px; font-weight: 700; color: var(--ld-tagtext); background: var(--ld-tag); border-radius: 8px; padding: 6px 10px; margin: 6px 0; }
#ld-deals .ld-empty { padding: 16px 0; color: var(--ld-sub); }

/* Main tabs (all, discounted, themes) and under them the tiers. */
#ld-deals .ld-tabs { display: flex; overflow-x: auto; scrollbar-width: thin; border-bottom: 1px solid var(--ld-line); margin: 6px 0 12px; }
#ld-deals .ld-tabs button { flex: none; border: 0; background: none; color: var(--ld-sub); font: inherit; font-size: 14px; font-weight: 800; padding: 10px 14px; cursor: pointer; }
#ld-deals .ld-tabs button:hover, #ld-deals .ld-subs button:hover { color: var(--ld-text); }
#ld-deals .ld-tabs button.act { color: var(--ld-text); background: var(--ld-chip); border-radius: 10px 10px 0 0; box-shadow: inset 0 -3px 0 var(--ld-text); }
#ld-deals .ld-tabs button:focus-visible { outline-offset: -3px; }
#ld-deals .ld-subs { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 0 12px; }
#ld-deals .ld-subs button { border: 0; background: none; color: var(--ld-sub); border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
#ld-deals .ld-subs button.on { background: var(--ld-text); color: var(--ld-card); }
#ld-deals .ld-grid { display: grid; grid-template-columns: repeat(var(--ld-cols, 4), minmax(0, 1fr)); gap: 12px; }

/* Card: name, restaurant facts, price line, one total. Every card has the same height: a 16:9 photo plus 164 px of
   text on a plain card; on a combination the photo gives up the room for the extra row. */
#ld-deals .ld-stage { container-type: inline-size; }
#ld-deals .ld-card {
  position: relative; box-sizing: border-box; height: calc((100cqw - 12px * (var(--ld-cols, 4) - 1)) / var(--ld-cols, 4) * .5625 + 164px);
  background: var(--ld-card); border: 1px solid var(--ld-line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column;
}
#ld-deals .ld-link { position: absolute; inset: 0; z-index: 1; border-radius: 16px; }
#ld-deals .ld-link:focus-visible { outline: 2px solid var(--ld-accent); outline-offset: -3px; }
#ld-deals .ld-pic { position: relative; flex: 1; min-height: 0; overflow: hidden; }
#ld-deals .ld-img { width: 100%; height: 100%; object-fit: cover; display: block; background: var(--ld-skel); flex: none; }
#ld-deals .ld-pic > .ld-img, #ld-deals .ld-fx { position: absolute; inset: 0; }
#ld-deals .ld-fx { pointer-events: none; }
#ld-deals .ld-seam { right: auto; width: 2px; background: var(--ld-card); }
/* Other meals of a combination, in the photo's corner, above the card's link. */
#ld-deals .ld-alts { position: absolute; right: 8px; bottom: 8px; z-index: 2; display: flex; gap: 6px; }
#ld-deals .ld-alt { width: 68px; padding: 0; border: 2px solid var(--ld-card); border-radius: 12px; overflow: hidden; background: var(--ld-card); color: var(--ld-text); font: inherit; cursor: pointer; }
#ld-deals .ld-alt:hover { border-color: var(--ld-accent); }
#ld-deals .ld-alt .ld-img { height: auto; aspect-ratio: 1.35; }
#ld-deals .ld-alt .ld-noimg { font-size: 9px; padding: 0 2px; overflow: hidden; }
#ld-deals .ld-alt span { display: block; text-align: center; font-size: 12px; line-height: 1.4; font-weight: 800; padding: 2px 0; }
#ld-deals .ld-add { display: flex; align-items: center; gap: 8px; padding: 5px 8px 5px 5px; border-radius: 10px; background: var(--ld-chip); font-size: 13px; white-space: nowrap; }
#ld-deals .ld-add .ld-img { width: 34px; height: 34px; border-radius: 7px; }
#ld-deals .ld-add .ld-noimg { font-size: 0; padding: 0; }
#ld-deals .ld-add s { color: var(--ld-sub); }
#ld-deals .ld-an { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 700; }
/* Tier: the line sits on the card's edge and follows the theme; the tag lies on the photo, so its colours are fixed. */
#ld-deals .ld-tl { position: absolute; z-index: 1; inset: 0 0 auto 0; height: 3px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; background: var(--ld-card); }
#ld-deals .ld-tl i { background: var(--ld-line); }
#ld-deals .ld-tl .f { background: var(--ld-text); }
#ld-deals .ld-tl.t0 .f { background: var(--ld-accent); }
#ld-deals .ld-tt { position: absolute; z-index: 1; left: 10px; top: 13px; height: 24px; padding: 0 10px 0 24px; font-size: 12px; font-weight: 700; line-height: 24px; white-space: nowrap; color: #242e30; filter: drop-shadow(0 1px 2px rgb(0 0 0 / .35)); }
#ld-deals .ld-tt::before { content: ''; position: absolute; z-index: -1; inset: 0; background: #fff; border-radius: 0 6px 6px 0; clip-path: polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%); }
#ld-deals .ld-tt::after { content: ''; position: absolute; left: 11px; top: 8.5px; width: 7px; height: 7px; box-sizing: border-box; border-radius: 50%; border: 1.5px solid #ff8000; background: #ff8000; }
#ld-deals .ld-tt.t0 { color: #7a3900; font-weight: 800; }
#ld-deals .ld-tt.t0::before { background: #ffd2a6; }
#ld-deals .ld-tt.t2 { color: #5d6669; font-weight: 600; }
#ld-deals .ld-tt.t2::after { background: none; }
#ld-deals .ld-noimg { display: flex; align-items: center; justify-content: center; padding: 0 12px; text-align: center; font-weight: 800; font-size: 15px; color: var(--ld-sub); }
#ld-deals .ld-body { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px 12px; flex: none; }
#ld-deals .ld-n { font-weight: 700; font-size: 15px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#ld-deals .ld-meta-row { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 12px; color: var(--ld-sub); }
#ld-deals .ld-meta-row span { white-space: nowrap; }
#ld-deals .ld-soon { color: #e5484d; font-weight: 700; }
#ld-deals .ld-rn { max-width: 11em; overflow: hidden; text-overflow: ellipsis; color: var(--ld-text); }
#ld-deals .ld-p { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: 14px; margin-top: 2px; }
#ld-deals .ld-p s { color: var(--ld-sub); white-space: nowrap; }
#ld-deals .ld-price { font-weight: 700; white-space: nowrap; }
#ld-deals .ld-cond { font-size: 12px; color: var(--ld-sub); }
#ld-deals .ld-tag { display: inline-block; background: var(--ld-tag); color: var(--ld-tagtext); border-radius: 6px; padding: 1px 6px; font-size: 12px; font-weight: 800; white-space: nowrap; }
#ld-deals .ld-total { margin-top: auto; padding-top: 6px; border-top: 1px dashed var(--ld-line); display: flex; justify-content: space-between; font-size: 15px; font-weight: 800; color: var(--ld-accent); }

/* Fixed line counts per card part, so every card on every page has the same height. */
#ld-deals .ld-n { height: 2.5em; }
#ld-deals .ld-n.ld-one { height: 1.25em; -webkit-line-clamp: 1; }
#ld-deals .ld-meta-row { height: 3em; overflow: hidden; align-content: flex-start; line-height: 1.5; }
#ld-deals .ld-p { flex-wrap: nowrap; overflow: hidden; height: 1.9em; }
#ld-deals .ld-p .ld-cond { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

/* Filter drawer: opens from the section's own left edge, over the section only. */
#ld-deals .ld-back { position: absolute; inset: 0; z-index: 5; border-radius: 20px; background: rgba(0,0,0,.4); }
#ld-deals .ld-drawer {
  position: absolute; z-index: 6; top: 0; left: 0; bottom: 0; width: min(400px, 100%); display: flex; flex-direction: column;
  background: var(--ld-card); border-right: 1px solid var(--ld-line); border-radius: 20px 0 0 20px; box-shadow: 8px 0 24px rgba(0,0,0,.25);
}
#ld-deals .ld-dhead, #ld-deals .ld-dfoot { display: flex; align-items: center; gap: 10px; padding: 12px 18px; }
#ld-deals .ld-dhead { justify-content: space-between; border-bottom: 1px solid var(--ld-line); font-size: 17px; }
#ld-deals .ld-dfoot { border-top: 1px solid var(--ld-line); }
#ld-deals .ld-dbody { flex: 1; overflow-y: auto; padding: 0 18px; }
#ld-deals .ld-fsec { padding: 14px 0; border-bottom: 1px solid var(--ld-line); display: flex; flex-direction: column; gap: 10px; }
#ld-deals .ld-fsec:last-child { border-bottom: 0; }
#ld-deals .ld-fhead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 15px; }
#ld-deals .ld-fhead span { color: var(--ld-accent); font-weight: 700; font-size: 14px; }
#ld-deals .ld-fhead .ld-btn.quiet { padding: 0; min-height: 0; font-size: 13px; }
#ld-deals .ld-qrow { display: flex; gap: 6px; overflow: hidden; }
#ld-deals .ld-chip { flex: none; border: 1px solid var(--ld-line); background: var(--ld-chip); color: var(--ld-text); border-radius: 999px; padding: 5px 10px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; }
#ld-deals .ld-chip.on { background: var(--ld-accent); border-color: var(--ld-accent); color: #fff; }
/* Sort and drink: one row, the active option is a filled pill. */
#ld-deals .ld-seg { display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; }
#ld-deals .ld-seg button { flex: none; border: 0; background: none; color: var(--ld-sub); font: inherit; font-size: 13px; font-weight: 700; padding: 6px 10px; border-radius: 999px; cursor: pointer; white-space: nowrap; }
#ld-deals .ld-seg button:hover { color: var(--ld-text); }
#ld-deals .ld-seg button.on { background: var(--ld-text); color: var(--ld-card); }
/* Two-thumb slider: two range inputs on one track, only the thumbs take the pointer. */
#ld-deals .ld-dual { position: relative; height: 24px; }
#ld-deals .ld-track { position: absolute; left: 0; right: 0; top: 10px; height: 4px; border-radius: 4px; background: var(--ld-skel); }
#ld-deals .ld-track i { position: absolute; top: 0; bottom: 0; background: var(--ld-accent); border-radius: 4px; }
#ld-deals .ld-dual input { position: absolute; inset: 0; width: 100%; margin: 0; background: none; pointer-events: none; -webkit-appearance: none; appearance: none; }
#ld-deals .ld-dual input::-moz-range-track { background: none; }
#ld-deals .ld-dual input::-moz-range-thumb { pointer-events: auto; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--ld-accent); background: var(--ld-card); cursor: pointer; }
#ld-deals .ld-dual input::-webkit-slider-thumb { pointer-events: auto; -webkit-appearance: none; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--ld-accent); background: var(--ld-card); cursor: pointer; }
#ld-deals .ld-seg.ld-wrap { flex-wrap: wrap; overflow: visible; row-gap: 4px; }
#ld-deals .ld-lang { background: var(--ld-chip); border-radius: 999px; padding: 2px; }
#ld-deals .ld-lang button { padding: 4px 8px; font-size: 12px; }

/* Pages: arrows beside the grid, "page / pages" under the grid. */
#ld-deals .ld-stage { position: relative; }
#ld-deals .ld-viewport { position: relative; overflow: hidden; }

#ld-deals .ld-ghost { visibility: hidden; }
#ld-deals .ld-stage .ld-arrow { position: absolute; top: 50%; transform: translateY(-50%); z-index: 2; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
#ld-deals .ld-prev { left: 8px; }
#ld-deals .ld-next { right: 8px; }
#ld-deals .ld-stage .ld-arrow:disabled { display: none; }
#ld-deals .ld-arrow { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--ld-line); background: var(--ld-chip); color: var(--ld-text); font-size: 20px; line-height: 1; cursor: pointer; }
#ld-deals .ld-arrow:disabled { opacity: .35; cursor: default; }
#ld-deals .ld-count { text-align: center; font-size: 13px; color: var(--ld-sub); margin-top: 8px; font-variant-numeric: tabular-nums; }

/* Under each card of the "Bestellungen" modal: the items Lieferando does not show there. */
.ld-order-items { margin: -4px 16px 12px; padding: 8px 12px; border-radius: 0 0 12px 12px; background: var(--ld-chip); color: var(--ld-text); font-size: 14px; }
.ld-oi { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; }
.ld-oi span:last-child { white-space: nowrap; }
.ld-oi-fee { color: var(--ld-sub); font-size: 13px; }
.ld-oi-total { margin-top: 4px; padding-top: 6px; border-top: 1px solid var(--ld-line); font-weight: 800; }

/* Order page opened by the queue: says why the tab is there. */
.ld-reader { position: sticky; top: 0; z-index: 9999; padding: 10px 16px; background: var(--ld-text); color: var(--ld-card); font-size: 14px; font-weight: 700; }

.ld-toast {
  position: fixed; right: 24px; bottom: 24px; z-index: 9999; max-width: 340px; padding: 14px 18px; border-radius: 12px;
  background: var(--ld-text); color: var(--ld-card); font-size: 14px; font-weight: 700; box-shadow: 0 6px 24px rgba(0,0,0,.18);
  transition: opacity .5s, transform .5s;
}
.ld-toast.ld-out { opacity: 0; transform: translateY(8px); }
@media (prefers-reduced-motion: reduce) { .ld-toast { transition: none; } }

/* Progress box at the top of the Bestellungen modal; sticks while the order list scrolls. */
#ld-obox {
  position: sticky; top: 0; z-index: 5; margin: 0 0 16px; padding: 12px 14px; border-radius: 14px;
  background: var(--ld-card); color: var(--ld-text); border: 1px solid var(--ld-line); box-shadow: 0 6px 18px rgba(0,0,0,.18);
  font-size: 14px; display: flex; flex-direction: column; gap: 8px; width: 100%; box-sizing: border-box; flex: 0 0 auto;
}
#ld-obox .ld-obox-top { display: flex; justify-content: space-between; align-items: center; font-size: 16px; }
#ld-obox .ld-obox-btn {
  border: 1px solid var(--ld-line); background: var(--ld-chip); color: var(--ld-text); border-radius: 999px;
  padding: 5px 14px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer;
}
#ld-obox .ld-obox-bar { height: 4px; border-radius: 4px; background: var(--ld-skel); overflow: hidden; }
#ld-obox .ld-obox-bar i { display: block; height: 100%; background: var(--ld-accent); transition: width .3s; }
#ld-obox .ld-obox-line { color: var(--ld-sub); }

/* The card being read and the bubble with its live page, pointing up at the card. */
.ld-reading > pie-card { outline: 2px solid var(--ld-accent); outline-offset: 2px; border-radius: 16px; }
.ld-bubble { position: relative; margin: 14px 0 18px; padding: 8px; border-radius: 14px; background: var(--ld-card); border: 2px solid var(--ld-accent); }
.ld-bubble::before, .ld-bubble::after { content: ''; position: absolute; left: 40px; border: solid transparent; }
.ld-bubble::before { top: -12px; border-width: 0 11px 12px; border-bottom-color: var(--ld-accent); }
.ld-bubble::after { top: -9px; left: 42px; border-width: 0 9px 10px; border-bottom-color: var(--ld-card); }
.ld-bubble-view { position: relative; overflow: hidden; border-radius: 8px; background: var(--ld-skel); }
.ld-bubble-view iframe { position: absolute; top: 0; left: 0; border: 0; transform-origin: 0 0; pointer-events: none; }
`;

// ---------- core/config.js ----------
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

// ---------- core/i18n.js ----------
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
  empty: ['Bu filtrelere uyan ürün yok.', 'No deals match these filters.', 'Keine Angebote passen zu diesen Filtern.'],
  allTab: ['Tüm ürünler', 'All products', 'Alle Produkte'],
  saleTab: ['İndirimdekiler', 'Discounted', 'Reduziert'],
  tierAll: ['Hepsi', 'All', 'Alle'],
  tier0: ['Kaçırma', 'Don’t miss', 'Nicht verpassen'],
  tier1: ['İyi', 'Good', 'Gut'],
  tier2: ['Fena değil', 'Not bad', 'Nicht schlecht'],
  ordered: ['{n} kez sipariş ettin', 'ordered {n}×', '{n}× bestellt'],
  free: ['Ücretsiz', 'Free', 'Gratis'],
  swapTo: ['{x}, toplam {y}', '{x}, total {y}', '{x}, gesamt {y}'],
  oldAnswer: ['bu cevap eski bir prompt için verilmiş, prompt’u tekrar kopyala', 'this answer belongs to an older prompt, copy the prompt again', 'diese Antwort gehört zu einem älteren Prompt, kopiere ihn erneut'],
  fillRun: ['Normal fiyatlı yemekler için menüler okunuyor: {d}/{t} restoran. Beklersen liste daha dolu olur, istersen hemen kopyala.', 'Reading menus for normal-price dishes: {d}/{t} restaurants. Waiting gives a fuller list, or copy right away.', 'Menüs für Gerichte zum Normalpreis werden gelesen: {d}/{t} Restaurants. Warten ergibt eine vollere Liste, oder gleich kopieren.'],
  fillDone: ['Normal fiyatlı yemekler de hazır ({t} restoran).', 'Normal-price dishes are ready too ({t} restaurants).', 'Gerichte zum Normalpreis sind auch bereit ({t} Restaurants).'],
  fillStopped: ['Bazı menüler okunamadı: {d}/{t} restoran hazır.', 'Some menus could not be read: {d}/{t} restaurants are ready.', 'Einige Menüs waren nicht lesbar: {d}/{t} Restaurants sind bereit.'],
  kind: ['Ürün', 'Products', 'Produkte'],
  kMeal: ['Yemekler', 'Meals', 'Gerichte'],
  kSide: ['Yan ürünler', 'Sides', 'Beilagen'],
  kDrink: ['İçecekler', 'Drinks', 'Getränke'],
  inMenu: ['Menüde: {x}', 'On the menu: {x}', 'Im Menü: {x}'],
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

// ---------- core/util.js ----------
const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.flat().forEach((k) => k != null && k !== false && n.append(k));
  return n;
};

// GM_xmlhttpRequest instead of fetch: the content-script fetch in Firefox is not the page origin, so CORS may refuse it.
const getJson = (url) => new Promise((resolve, reject) => GM_xmlhttpRequest({
  url, method: 'GET', responseType: 'json',
  onload: (r) => (r.status === 200 && r.response ? resolve(r.response) : reject(Object.assign(new Error(`${r.status} ${url}`), { status: r.status }))),
  onerror: () => reject(Object.assign(new Error(`network ${url}`), { status: 0 })),
}));

// A 429 means the site wants us to slow down: never retry, stop everything and stay quiet for BLOCK_MIN.
const isRateLimit = (e) => e?.status === 429;

async function pool(items, fn, onStep) {
  let next = 0, done = 0, stop = null;
  const errors = [];
  const worker = async () => {
    while (next < items.length && !stop) {
      const item = items[next++];
      try { await fn(item); } catch (e) {
        if (isRateLimit(e)) stop = e;
        else { errors.push(e); console.warn('[ld]', e.message); }
      }
      onStep(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (stop) throw stop;
  return errors;
}

const isListPage = () => location.pathname.startsWith('/lieferservice/');

// ---------- core/health.js ----------
// Every assumption about the site (cookie, DOM anchor, API shape) reports here, so a site change shows up
// as a named warning in the section and in the console instead of a silent blank. See docs/MAINTENANCE.md.
const health = new Map();

// `detail` describes the failure; it is dropped when the check passes.
function check(name, ok, detail = '') {
  detail = ok ? '' : detail;
  const prev = health.get(name);
  health.set(name, { ok: !!ok, detail });
  if (!prev || prev.ok !== !!ok || prev.detail !== detail) {
    (ok ? console.info : console.warn)(`[ld] health ${name}: ${ok ? 'ok' : 'FAIL'}${detail ? ' · ' + detail : ''}`);
  }
  return !!ok;
}

// Throws with the check's name, so the section says which assumption broke.
function expect(ok, name, detail) {
  if (!check(name, ok, detail)) throw new Error(`${name}: ${detail}`);
}

const healthProblems = () => [...health].filter(([, v]) => !v.ok).map(([k, v]) => `${k}${v.detail ? ` (${v.detail})` : ''}`);

// ---------- data/address.js ----------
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

// ---------- data/menu-cache.js ----------
// Per restaurant only what can be shown is kept: offered variations, items ordered before, the best normal-price
// candidates and the cheapest drink. An offered id or an ordered name the entry has not seen triggers a refetch.
const VARIATION = ' – '; // between item and variation name
const menuKey = (slug) => `ld.menu.${slug}`;
const menuExpired = (c) => !c || c.v !== MENU_VERSION || Date.now() - c.at > MENU_PLAIN_TTL_H * 3600e3;

function cachedMenu(slug, ids, ordered = []) {
  const c = GM_getValue(menuKey(slug), null);
  if (menuExpired(c) || (ids.length && Date.now() - c.at > MENU_TTL_H * 3600e3)) return null;
  return ids.every((id) => id in c.items) && ordered.every((n) => c.names?.includes(n)) ? c.items : null;
}

// Delivery hours from the manifest: { Sunday: [["12:00", "22:30"]], ... }. Stored with the menu, so they cost no
// request of their own; a restaurant without a cached menu has none.
function deliveryHours(manifest) {
  const svc = (manifest?.RestaurantInfo?.RestaurantOpeningTimes || []).find((s) => /delivery/i.test(s.ServiceType));
  if (!svc) return null;
  return Object.fromEntries((svc.TimesPerDay || []).map((d) => [d.DayOfWeek, (d.Times || []).map((x) => [x.FromLocalTime, x.ToLocalTime])]));
}

function cleanStorage() {
  for (const k of GM_listValues()) {
    if (k.startsWith('ld.menu.') && menuExpired(GM_getValue(k, null))) GM_deleteValue(k);
  }
  if (GM_getValue('ld.data', null)?.v !== DATA_VERSION) GM_deleteValue('ld.data');
  if (GM_getValue('ld.claude', null)?.v !== CLAUDE_VERSION) GM_deleteValue('ld.claude');
  if (GM_getValue('ld.export', null)?.v !== CLAUDE_VERSION) GM_deleteValue('ld.export');
  GM_deleteValue('ld.exportKeys'); // now ld.export
  GM_deleteValue('ld.ordersMode'); // the background-tab fallback is gone
  // Order details saved before the payment method was dropped still carry it.
  for (const k of GM_listValues()) {
    const d = k.startsWith('ld.od.') && GM_getValue(k, null);
    if (d && 'pay' in d) { delete d.pay; GM_setValue(k, d); }
  }
}

const isDrink = (name, cat) => DRINK_CAT.test(cat) || (DRINK_NAME.test(name) && !/pizza|burger|menü|box/i.test(name));

function indexMenu(items, manifest, wanted, r, ordered) {
  const catOf = new Map();
  for (const cat of (manifest.Menus || []).flatMap((m) => m.Categories || [])) {
    // Category ItemIds match Items[].Id exactly; both may carry a "|<suffix>".
    for (const id of cat.ItemIds || []) {
      const prev = catOf.get(id);
      if (!prev || (PROMO_CAT.test(prev) && !PROMO_CAT.test(cat.Name))) catOf.set(id, cat.Name);
    }
  }
  const out = {};
  const keep = (item, v) => (out[v.Id] ||= {
    name: v.Name ? `${item.Name}${VARIATION}${v.Name}` : item.Name,
    desc: (item.Description || '').slice(0, 160),
    cat: catOf.get(item.Id) || '',
    base: v.BasePrice,
    img: item.ImageSources?.[0]?.Path || '', // still with {transformations}, see imgUrl()
  });
  const normal = [];
  let drink = null;
  for (const item of items.Items || []) {
    const cat = catOf.get(item.Id) || '';
    const vars = item.Variations || [];
    vars.forEach((v) => wanted.has(v.Id) && keep(item, v));
    // One variation (the cheapest) stands for the item at its normal price.
    const v = vars.filter((x) => x.BasePrice > 0 && !x.DealOnly).sort((a, b) => a.BasePrice - b.BasePrice)[0];
    if (!v) continue;
    // The size ordered before, when the order names one; else the cheapest.
    const sizes = vars.filter((x) => x.BasePrice > 0 && x.Name && ordered.includes(plainName(item.Name + x.Name)));
    if (sizes.length) sizes.forEach((x) => { keep(item, x).known = true; });
    else if (ordered.includes(plainName(item.Name))) keep(item, v).known = true;
    if (isDrink(item.Name, cat)) {
      if (!drink || v.BasePrice < drink.v.BasePrice) drink = { item, v };
    } else if (v.BasePrice >= NORMAL_MIN) normal.push({ item, v, cat, total: basket([{ price: v.BasePrice }], r).total });
  }
  if (drink) keep(drink.item, drink.v).cheapDrink = true;
  // Below the minimum order value every item costs the same in the end, so among equal totals the dearer item is more
  // food for the money. At most two per menu category, or one page of similar pizzas would fill the list.
  normal.sort((a, b) => a.total - b.total || b.v.BasePrice - a.v.BasePrice);
  const perCat = {};
  let rank = 0;
  for (const n of normal) {
    if (rank >= NORMAL_KEEP) break;
    if ((perCat[n.cat] = (perCat[n.cat] || 0) + 1) > 2) continue;
    keep(n.item, n.v).rank = ++rank;
  }
  return out;
}

// Reads one restaurant's menu (2 requests) and caches it. Returns the cache entry.
async function fetchMenu(r, wanted = new Set()) {
  const ordered = orderedNames(r);
  const [items, manifest] = await Promise.all([
    getJson(`${MENU_CDN}/${r.slug}_de_items.json`), getJson(`${MENU_CDN}/${r.slug}_de_manifest.json`),
  ]);
  if (!Array.isArray(items?.Items)) throw new Error(`Items missing in ${r.slug}`);
  const entry = { v: MENU_VERSION, at: Date.now(), items: indexMenu(items, manifest, wanted, r, ordered), hours: deliveryHours(manifest), names: ordered };
  GM_setValue(menuKey(r.slug), entry);
  return entry;
}

// ---------- data/offers.js ----------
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

// ---------- data/scan.js ----------
async function fetchRestaurants(addr) {
  const disc = await getJson(`${API}/discovery/de/restaurants/enriched?latitude=${addr.lat}&longitude=${addr.lon}&serviceType=delivery&ratingsOutOfFive=true&vertical=all`);
  expect(Array.isArray(disc?.restaurants) && disc.restaurants.length, 'api.discovery', 'no restaurants array');
  const sample = disc.restaurants[0];
  expect(sample.id && sample.uniqueName && 'deals' in sample && 'minimumDeliveryValue' in sample, 'api.discovery', 'restaurant fields renamed');
  check('api.distance', 'driveDistanceMeters' in sample, 'driveDistanceMeters missing, cards show no km');
  const bandsById = disc.deliveryFees?.restaurants || {};
  const restaurants = {};
  for (const r of disc.restaurants) {
    if (!r.isOpenNowForDelivery || r.isTemporarilyOffline || r.isTestRestaurant) continue;
    restaurants[r.id] = {
      id: r.id, name: r.name, slug: r.uniqueName, rating: r.rating?.starRating, eta: r.deliveryEtaMinutes?.rangeUpper,
      mov: r.minimumDeliveryValue, fee: r.deliveryCost, bands: bandsById[r.id]?.bands || null,
      cuisines: (r.cuisines || []).map((c) => c.name), logo: r.logoUrl, km: r.driveDistanceMeters ?? null,
      onOffer: !!r.deals?.some((d) => d.offerType !== 'StampCard' && d.offerType !== 'Notification'),
    };
  }
  return restaurants;
}

async function fetchOffers(ids, onStep) {
  const offers = [];
  const chunks = [];
  for (let i = 0; i < ids.length; i += OFFER_CHUNK) chunks.push(ids.slice(i, i + OFFER_CHUNK));
  // Several ids are sent as repeated `restaurantIds`: a comma-separated list returns nothing.
  const errors = await pool(chunks, async (chunk) => {
    const qs = chunk.map((id) => `restaurantIds=${id}`).join('&');
    const res = await getJson(`${API}/consumeroffers/notifications/de?optionalProperties=offerMenuItems&${qs}`);
    if (!Array.isArray(res.offerNotifications)) throw new Error('offerNotifications missing');
    offers.push(...res.offerNotifications.filter((o) => o.offerMenuItems?.length));
  }, onStep);
  expect(errors.length < chunks.length || !chunks.length, 'api.offers', errors[0]?.message || 'all batches failed');
  return { offers, requests: chunks.length };
}

async function fetchMenus(restaurants, wantedBy, onStep) {
  const menus = {};
  const toFetch = [];
  let hoursSeen = 0;
  for (const [id, wanted] of Object.entries(wantedBy)) {
    const hit = cachedMenu(restaurants[id].slug, [...wanted], orderedNames(restaurants[id]));
    if (hit) menus[id] = hit; else toFetch.push(id);
  }
  const errors = await pool(toFetch, async (id) => {
    const entry = await fetchMenu(restaurants[id], wantedBy[id]);
    menus[id] = entry.items;
    if (entry.hours) hoursSeen++;
  }, onStep);
  check('api.menu', errors.length <= toFetch.length / 2, `${errors.length}/${toFetch.length} menus failed`);
  if (toFetch.length > errors.length) check('api.hours', hoursSeen > 0, 'no RestaurantInfo.RestaurantOpeningTimes delivery entry in any manifest');
  return { menus, fetched: toFetch.length };
}

async function scan(addr, onProgress) {
  onProgress(0.05);
  const restaurants = await fetchRestaurants(addr);
  const { offers, requests } = await fetchOffers(Object.keys(restaurants).filter((id) => restaurants[id].onOffer), (d, n) => onProgress(0.05 + 0.35 * d / n));
  const wantedBy = {};
  for (const o of offers) {
    if (!restaurants[o.restaurantId]) continue;
    const set = (wantedBy[o.restaurantId] ||= new Set());
    o.offerMenuItems.forEach((mi) => set.add(mi.id));
  }
  const { menus, fetched } = await fetchMenus(restaurants, wantedBy, (d, n) => onProgress(0.4 + 0.6 * d / n));

  const deals = [];
  const seen = new Set();
  for (const offer of offers) {
    for (const mi of offer.offerMenuItems) {
      const item = menus[offer.restaurantId]?.[mi.id];
      const deal = item?.base && toDeal(offer, mi, item);
      if (!deal || seen.has(deal.key)) continue;
      seen.add(deal.key);
      deals.push(deal);
    }
  }
  check('deals', !offers.length || deals.length, `${offers.length} offers but no item matched a menu variation`);
  console.info(`[ld] scan: ${1 + requests + fetched * 2} requests, ${fetched} menus fetched, ${Object.keys(wantedBy).length - fetched} from cache`);
  const data = { v: DATA_VERSION, at: Date.now(), addr: addr.id, restaurants, deals };
  GM_setValue('ld.data', data);
  onProgress(1);
  return data;
}

// ---------- data/menu-fill.js ----------
// After a scan the restaurants whose menu the scan did not need (no offers today) are read one at a time, with a pause
// in between, only while the list page is open. What is read stays cached, so closing the page just pauses it.
const fill = { at: 0, todo: [], tries: {}, failed: 0, total: 0, next: 0, busy: false, errors: 0, me: Math.random().toString(36).slice(2) };

// Above PAY_MAX nothing from the restaurant could pass as a cheap meal, so its menu is not worth two requests.
const fillWanted = (data) => Object.values(data.restaurants).filter((r) => (r.mov || 0) <= PAY_MAX);

function fillPlan(data) {
  if (fill.at === data.at) return;
  const all = fillWanted(data);
  Object.assign(fill, { at: data.at, total: all.length, errors: 0, tries: {}, failed: 0, todo: all.filter((r) => !cachedMenu(r.slug, [], orderedNames(r))) });
}

// Called every second by mount.js.
async function fillTick(data) {
  if (!data || scanning || fill.busy || Date.now() < fill.next || blockedUntil() > Date.now() || orderJob.tab) return;
  fillPlan(data);
  if (!fill.todo.length || fill.errors >= FILL_MAX_ERRORS) return;
  // One tab at a time; the lock runs out by itself when that tab is closed.
  const lock = GM_getValue('ld.fillLock', null);
  if (lock && lock.me !== fill.me && lock.until > Date.now()) return;
  GM_setValue('ld.fillLock', { me: fill.me, until: Date.now() + 30e3 });
  const r = fill.todo.shift();
  // Another tab may have read it meanwhile.
  if (cachedMenu(r.slug, [], orderedNames(r))) return;
  fill.busy = true;
  try {
    // Offered variations are kept, or the next scan would have to read this menu again.
    await fetchMenu(r, new Set(data.deals.filter((d) => d.rid === r.id).map((d) => d.vid)));
    fill.errors = 0;
  } catch (e) {
    if (isRateLimit(e)) {
      GM_setValue('ld.blockedUntil', Date.now() + BLOCK_MIN * 60e3);
      fill.todo.unshift(r);
      render();
    } else {
      fill.errors++;
      console.warn('[ld]', e.message);
      // No menu there: remembered as empty, or every page load would ask again.
      if (e.status === 404) GM_setValue(menuKey(r.slug), { v: MENU_VERSION, at: Date.now(), items: {}, hours: null, names: orderedNames(r) });
      // Anything else gets one more try, after all the others.
      else if ((fill.tries[r.slug] = (fill.tries[r.slug] || 0) + 1) < 2) fill.todo.push(r);
      else fill.failed++;
      check('api.menu', fill.errors < FILL_MAX_ERRORS, `${fill.errors} menus in a row failed`);
    }
  }
  const [lo, hi] = FILL_GAP;
  fill.next = Date.now() + (lo + Math.random() * (hi - lo)) * 1000;
  fill.busy = false;
}

function fillText(data) {
  if (!data) return '';
  fillPlan(data);
  const vars = { d: fill.total - fill.todo.length - fill.failed - (fill.busy ? 1 : 0), t: fill.total };
  if (fill.errors >= FILL_MAX_ERRORS || (!fill.todo.length && fill.failed)) return t('fillStopped', vars);
  return fill.todo.length || fill.busy ? t('fillRun', vars) : t('fillDone', vars);
}

// ---------- data/orders/parse.js ----------
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const money = (s) => {
  const m = String(s).match(/(-?)\s?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/);
  return m ? +(m[1] + m[2].replace(/\./g, '').replace(',', '.')) : null;
};

// "Vor 5 Minuten", "Heute um 12:05", "Gestern um 17:07", "12. Dezember 2026 um 17:55".
function orderDate(s) {
  const rel = s.match(/vor\s+(\d+)\s+(minute|stunde)/i);
  if (rel) return Date.now() - rel[1] * (/stunde/i.test(rel[2]) ? 3600e3 : 60e3);
  const time = s.match(/(\d{1,2}):(\d{2})/);
  const d = new Date();
  if (/gestern/i.test(s)) d.setDate(d.getDate() - 1);
  else if (!/heute/i.test(s)) {
    const m = s.match(/(\d{1,2})\.\s*([a-zä]+)\s+(\d{4})/i);
    const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
    if (month < 0) return null;
    d.setFullYear(+m[3], month, +m[1]);
  }
  d.setHours(time ? +time[1] : 12, time ? +time[2] : 0, 0, 0);
  return d.getTime();
}

// ---------- data/orders/store.js ----------
// Order history, read from what Lieferando shows the user, never from its API:
// 1. the "Bestellungen" modal (list page + #bestellverlauf) gives id, restaurant, date and total per order;
// 2. each order's /foodtracker/<id> page is opened in a visible frame under its card, one at a time with a random
//    pause, and read there (items, fees, total). Never in a hidden or background tab. An order read once is never
//    opened again.
// No address, name, order reference or payment method is stored. Summaries live in ld.orders, details in ld.od.<id>, so the
// list tab and the reader tab never write the same key.

const ordersStore = () => {
  const o = GM_getValue('ld.orders', null);
  return o?.v === ORDERS_VERSION ? o : { v: ORDERS_VERSION, list: {} };
};
const orderDetail = (id) => GM_getValue('ld.od.' + id, null);

const recentOrders = () => Object.values(ordersStore().list).sort((a, b) => b.at - a.at).slice(0, ORDER_LIMIT);

const plainName = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// How often each item was ordered at this restaurant: plain name -> count. Matched by slug, else by restaurant name.
function orderedAt(r) {
  const out = {};
  for (const o of recentOrders()) {
    const d = orderDetail(o.id);
    if (!d || (d.slug ? d.slug !== r.slug : plainName(d.rest || o.rest) !== plainName(r.name))) continue;
    for (const i of d.items) out[plainName(i.name)] = (out[plainName(i.name)] || 0) + i.qty;
  }
  return out;
}
const orderedNames = (r) => Object.keys(orderedAt(r));

function ordersSummary() {
  const list = recentOrders();
  const read = list.filter((o) => orderDetail(o.id));
  const failed = list.filter((o) => !orderDetail(o.id) && o.tries >= ORDER_TRIES);
  return { total: list.length, read: read.length, failed: failed.length, todo: list.length - read.length - failed.length };
}

// ---------- data/orders/modal.js ----------
// Called on every DOM change; writes only when the modal shows an order that is new or changed.
function captureOrderList() {
  if (!document.querySelector('[data-qa="subpage-modal-account-orders"]')) return;
  const cards = [...document.querySelectorAll('[data-qa^="order-card-item-"]')];
  if (!cards.length) return;
  const store = ordersStore();
  let changed = false, parsed = 0;
  for (const c of cards) {
    const id = c.dataset.qa.slice('order-card-item-'.length);
    const lines = (c.querySelector('pie-card')?.innerText || c.innerText).split('\n').map((s) => s.trim()).filter(Boolean);
    const total = money(lines.find((l) => /^-?[\d.,]+\s*€$/.test(l)) || '');
    const at = lines[1] && orderDate(lines[1]);
    if (!lines[0] || total == null || !at) continue;
    parsed++;
    const prev = store.list[id];
    if (prev && prev.total === total && prev.rest === lines[0]) continue;
    store.list[id] = { id, rest: lines[0], at, total, tries: prev?.tries || 0 };
    changed = true;
  }
  check('orders.list', parsed > 0, `${cards.length} order cards, none had restaurant + date + total`);
  if (!changed) return;
  store.seenAt = Date.now();
  GM_setValue('ld.orders', store);
  render();
}

const ordersModal = () => document.querySelector('[data-qa="subpage-modal-account-orders"]');
const orderCard = (id) => document.querySelector(`[data-qa="order-card-item-${id}"]`);

// ---------- data/orders/page.js ----------
// Looks inside open shadow roots too: the order pages are built from pie-* web components.
function deepAll(sel, root = document, out = []) {
  out.push(...root.querySelectorAll(sel));
  for (const e of root.querySelectorAll('*')) if (e.shadowRoot) deepAll(sel, e.shadowRoot, out);
  return out;
}
const deepText = (sel) => deepAll(sel)[0]?.innerText.trim() || '';

// Runs in the tab opened by the queue (marked with #ld-read). Reads the receipt only, never the address block.
function readOrderPage() {
  if (!location.pathname.startsWith('/foodtracker/') || location.hash !== '#ld-read') return;
  const id = location.pathname.split('/')[2];
  document.body.prepend(el('div', { className: 'ld-reader' }, t('readerBanner')));
  const started = Date.now();
  const timer = setInterval(() => {
    const items = deepAll('[data-qa="item-details"]');
    const total = money(deepText('[data-qa="payment-info-total-amount"]'));
    if ((!items.length || total == null) && Date.now() - started < (ORDER_TIMEOUT - 5) * 1000) return;
    clearInterval(timer);
    if (!items.length || total == null) return;
    const parsed = items.map((it) => {
      const lines = it.innerText.split('\n').map((s) => s.trim()).filter(Boolean);
      const full = lines.map((l) => l.match(/^(\d+)\s+(.+?)\s+für\s+(-?[\d.,]+\s*€)$/)).find(Boolean);
      if (full) return { qty: +full[1], name: full[2], price: money(full[3]) };
      return {
        qty: +(it.querySelector('[data-qa="item-details-product-quantity"]')?.innerText || 1) || 1,
        name: lines.find((l) => !/^\d+$/.test(l) && money(l) == null) || '?',
        price: money(it.querySelector('[data-qa="item-details-product-price"]')?.innerText || ''),
      };
    });
    // "Zwischensumme 14,29 €", "Lieferkosten 0,99 €", "Servicegebühr 0,71 €", discounts: every "label amount" line.
    const costs = {};
    for (const l of (deepAll('[data-qa="receipt"]')[0]?.innerText || '').split('\n')) {
      const m = l.trim().match(/^([A-Za-zÄÖÜäöüß][^\d€]{2,40}?)\s+(-?[\d.,]+\s*€)$/);
      if (m && !parsed.some((p) => l.includes(p.name))) costs[m[1]] = money(m[2]);
    }
    const slug = (deepAll('[data-qa="restaurant-info-logo-link"]')[0]?.getAttribute('href') || '').split('/').filter(Boolean).pop() || '';
    GM_setValue('ld.od.' + id, {
      at: Date.now(), slug, rest: deepText('[data-qa="restaurant-info-name"]'),
      items: parsed, costs, total,
    });
    window.close(); // Usually refused for script-opened tabs; the queue closes the tab anyway.
  }, 1000);
}

// ---------- data/orders/queue.js ----------
// The queue runs only while the Bestellungen modal is open, in one tab at a time (ld.ordersLock). It opens one
// order page in a frame under that order's card, waits for its detail
// or ORDER_TIMEOUT, closes it, pauses ORDER_GAP seconds and takes the next. Each try is counted before the
// tab opens, so a crash can never make an order open more than ORDER_TRIES times.
const orderJob = { next: 0, tab: null, current: null, readThisRun: 0 };
// Test switch, only on request: `location.hash = 'ld-test-orders'` in the console forgets the details of the
// 2 newest orders, so the queue reads just those two again. Script storage itself is not reachable from the console.
function testOrdersHook() {
  if (location.hash !== '#ld-test-orders') return;
  history.replaceState(null, '', location.pathname + location.search);
  const store = ordersStore();
  const two = recentOrders().slice(0, 2);
  for (const o of two) { GM_deleteValue('ld.od.' + o.id); store.list[o.id].tries = 0; }
  GM_setValue('ld.orders', store);
  toast(t('testToast', { n: two.length }));
  render();
}

const nextOrders = () => recentOrders().filter((o) => !orderDetail(o.id) && (o.tries || 0) < ORDER_TRIES);

function orderTick() {
  if (orderJob.next || orderJob.tab || !ordersModal() || GM_getValue('ld.ordersPaused', false)) return;
  if (blockedUntil() > Date.now() || GM_getValue('ld.ordersLock', 0) > Date.now()) return;
  if (!nextOrders().length) return;
  const [lo, hi] = ORDER_GAP;
  const wait = (lo + Math.random() * (hi - lo)) * 1000;
  orderJob.next = Date.now() + wait;
  GM_setValue('ld.ordersLock', orderJob.next + (ORDER_TIMEOUT + 10) * 1000);
  setTimeout(openNextOrder, wait);
}

// Read orders whose "Servicegebühr" does not match serviceFee(Zwischensumme): the rate or cap has changed.
function checkServiceFee() {
  const bad = [];
  for (const o of recentOrders()) {
    const c = orderDetail(o.id)?.costs;
    const subKey = c && Object.keys(c).find((k) => /zwischensumme/i.test(k));
    const feeKey = c && Object.keys(c).find((k) => /servicegeb/i.test(k));
    if (subKey && feeKey && Math.abs(c[feeKey] - serviceFee(c[subKey])) > 0.011) bad.push(`${c[subKey]} → ${c[feeKey]}`);
  }
  check('orders.serviceFee', !bad.length, `service fee differs from ${SERVICE_RATE * 100}% / max ${SERVICE_MAX}: ${bad.slice(0, 3).join(', ')}`);
}

function finishOrder() {
  orderJob.tab?.close();
  orderJob.tab = null;
  orderJob.current = null;
  orderJob.next = 0;
  GM_setValue('ld.ordersLock', 0);
  const s = ordersSummary();
  check('orders.detail', !(s.failed >= 2 && s.read === 0), `${s.failed} order pages opened but nothing could be read`);
  if (!s.todo && orderJob.readThisRun) {
    updateOrdersBox();
    toast(t('ordDone', { n: s.read }));
    orderJob.readThisRun = 0;
    render();
  }
  orderTick();
  checkServiceFee();
}

function openNextOrder() {
  const o = nextOrders()[0];
  if (!o || !ordersModal() || GM_getValue('ld.ordersPaused', false)) return finishOrder();
  const store = ordersStore();
  store.list[o.id].tries = (o.tries || 0) + 1;
  GM_setValue('ld.ordersLock', Date.now() + (ORDER_TIMEOUT + 10) * 1000);
  GM_setValue('ld.orders', store);
  orderJob.next = 0;
  orderJob.current = o;
  updateOrdersBox();
  // The order page opens in a frame in a bubble under its own card, always visible. There is deliberately no
  // fallback to a background tab: if the site starts refusing frames, reading stops and health says so.
  const url = `${location.origin}/foodtracker/${o.id}#ld-read`;
  const bubble = readerBubble(o, url);
  orderJob.tab = { close: () => { bubble.remove(); orderCard(o.id)?.classList.remove('ld-reading'); } };
  const started = Date.now();
  const poll = setInterval(() => {
    const done = !!orderDetail(o.id);
    // Modal closed (or React dropped the card) mid-read: not the order's fault, so the try is given back.
    const lost = !done && !bubble.isConnected;
    if (!done && !lost && Date.now() - started < ORDER_TIMEOUT * 1000) return;
    clearInterval(poll);
    if (lost) {
      const s = ordersStore();
      s.list[o.id].tries = Math.max(0, (s.list[o.id].tries || 1) - 1);
      GM_setValue('ld.orders', s);
    } else if (done) {
      orderJob.readThisRun++;
      GM_setValue('ld.ordersFrameOk', true);
    } else {
      check('orders.frame', GM_getValue('ld.ordersFrameOk', false), 'an order page in the frame was never read: the site may refuse frames');
    }
    finishOrder();
  }, 1000);
}

// ---------- logic/basket.js ----------
function feeFor(bands, subtotalCents, fallback) {
  if (!bands?.length) return fallback;
  const band = [...bands].sort((a, b) => b.minimumAmount - a.minimumAmount).find((b) => subtotalCents >= b.minimumAmount);
  return (band || bands[0]).fee / 100;
}

// 14,92 € -> 0,74 € (74.6 cents cut, not rounded; checked against a real basket).
const serviceFee = (subtotal) => Math.min(SERVICE_MAX, Math.floor(Math.round(subtotal * 100) * SERVICE_RATE + 1e-9) / 100);

// Cheapest total for these items together: the minimum order value has to be reached, then delivery and service fee
// are added.
function basket(items, r) {
  const sum = items.reduce((s, d) => s + d.price, 0);
  const floor = Math.max(sum, r.mov || 0, ...items.map((d) => d.minSpend || 0));
  const fee = feeFor(r.bands, Math.round(floor * 100), r.fee || 0);
  const service = serviceFee(floor);
  return { total: +(floor + fee + service).toFixed(2), gap: +(floor - sum).toFixed(2), fee, service };
}

// ---------- logic/rows.js ----------
// What the restaurant's menu says an item is. `sure`: its category names it; otherwise it is only our guess and the
// AI's word replaces it.
function menuKind(d) {
  if (d.drink) return { kind: 'drink', sure: DRINK_CAT.test(d.cat) };
  return SIDE_CAT.test(d.cat) ? { kind: 'side', sure: true } : { kind: 'meal', sure: false };
}

const dishName = (d) => d.name.split(VARIATION)[0];

// The rows for the prompt: what was ordered before, a drink cheaper than the one on offer, one dish of every
// restaurant, then discounts and a few normal-price items per restaurant. When there is too much, the dearest totals
// drop out.
function exportItems(data) {
  const totals = new Map();
  const total = (d) => totals.get(d) ?? (totals.set(d, basket([d], data.restaurants[d.rid]).total), totals.get(d));
  const byTotal = (a, b) => total(a) - total(b);
  const onOffer = new Set(data.deals.map((d) => `${d.rid}:${d.vid}`));
  const drinkOffer = {};
  for (const d of data.deals) if (d.drink) drinkOffer[d.rid] = Math.min(drinkOffer[d.rid] ?? Infinity, d.price / d.qty);
  const always = [], normal = [], counts = {};
  let asked = 0, found = 0;
  for (const r of Object.values(data.restaurants)) {
    const c = GM_getValue(menuKey(r.slug), null);
    if (menuExpired(c)) continue;
    counts[r.id] = orderedAt(r);
    r.hours = c.hours;
    asked += c.names?.length || 0;
    const items = Object.entries(c.items).filter(([, i]) => i.base > 0);
    found += items.filter(([, i]) => i.known).length;
    const free = items.filter(([vid]) => !onOffer.has(`${r.id}:${vid}`));
    const rest = [];
    for (const [vid, i] of free) {
      const d = toNormal(r.id, vid, i);
      if (i.known || (i.cheapDrink && i.base < drinkOffer[r.id])) always.push(d);
      else if (i.rank) rest.push(d);
    }
    rest.sort((x, y) => x.rank - y.rank).slice(0, NORMAL_PER_REST).forEach((d, n) => normal.push({ d, n }));
  }
  check('orders.match', asked < 5 || found, `${asked} ordered items, none found in the restaurants' menus`);
  // Every restaurant's best candidate comes before anybody's second.
  const normals = normal.sort((a, b) => a.n - b.n || byTotal(a.d, b.d)).map((x) => x.d);
  const deals = [...data.deals].sort(byTotal);
  const isMeal = (d) => menuKind(d).kind === 'meal';
  const covered = new Set(always.filter(isMeal).map((d) => d.rid));
  const first = new Map();
  for (const d of [...deals, ...normals]) {
    if (isMeal(d) && !covered.has(d.rid) && !(first.has(d.rid) && total(first.get(d.rid)) <= total(d))) first.set(d.rid, d);
  }
  const room = Math.max(0, CLAUDE_LIMIT - always.length);
  const firsts = new Set([...first.values()].sort(byTotal).slice(0, room));
  const left = room - firsts.size;
  const moreNormals = normals.filter((d) => !firsts.has(d));
  const keepFree = Math.min(moreNormals.length, Math.max(0, NORMAL_ROWS - (normals.length - moreNormals.length)));
  const moreDeals = deals.filter((d) => !firsts.has(d)).slice(0, Math.max(0, left - keepFree));
  const rows = [...always, ...firsts, ...moreDeals, ...moreNormals.slice(0, left - moreDeals.length)];
  for (const d of rows) {
    const n = counts[d.rid] || {};
    d.ordered = n[plainName(d.name)] || n[plainName(dishName(d))] || 0;
  }
  // By restaurant, alphabetically, so branches of a chain are neighbours; inside, sizes of a dish stay together at the
  // place of the cheapest one.
  const best = new Map();
  const dish = (d) => `${d.rid}:${dishName(d)}`;
  for (const d of rows) best.set(dish(d), Math.min(best.get(dish(d)) ?? Infinity, total(d)));
  const name = (d) => data.restaurants[d.rid].name;
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return rows.sort((a, b) => name(a).localeCompare(name(b), 'de') || cmp(a.rid, b.rid)
    || best.get(dish(a)) - best.get(dish(b)) || cmp(dishName(a), dishName(b)) || byTotal(a, b));
}

// Restaurant numbers in the prompt (R0, R1, …) are positions in this list.
const exportRests = (items) => [...new Set(items.map((d) => d.rid))];

const roundId = (at) => at.toString(36);

// Copying again in the same round gives the same rows, so an answer to either copy fits.
function roundRows(data) {
  let exp = GM_getValue('ld.export', null);
  if (exp?.v !== CLAUDE_VERSION || exp.at !== data.at) {
    exp = { v: CLAUDE_VERSION, at: data.at, items: exportItems(data) };
    // exportItems added the opening hours. Another tab may have scanned since: never put older data over newer.
    if (GM_getValue('ld.data', null)?.at === data.at) GM_setValue('ld.data', data);
    GM_setValue('ld.export', exp);
  }
  return exp.items;
}

// ---------- logic/prompt.js ----------
// The AI decides tiers, themes and combinations; code only supplies data and computed totals.
// Prompt layout follows Anthropic's prompting guide: long data first in XML tags, instructions and format last.
// Ids in the prompt are row indexes into ld.export.items, which is also everything the section can show.

// Past orders as two small tables: which restaurants and which items get ordered. Cuisines come from the scan when the
// restaurant is still in it (matched by slug, else by name).
function orderHistory(data) {
  const orders = Object.values(ordersStore().list).map((o) => ({ ...o, d: orderDetail(o.id) })).filter((o) => o.d);
  if (!orders.length) return '';
  const byName = new Map(Object.values(data.restaurants).map((r) => [r.name.toLowerCase(), r]));
  const bySlug = new Map(Object.values(data.restaurants).map((r) => [r.slug, r]));
  const clean = (s) => String(s).replace(/[\t\n]+/g, ' ');
  const day = (t) => new Date(t).toLocaleDateString('de-DE');
  const rest = new Map();
  const dish = new Map();
  for (const o of orders) {
    const name = o.d.rest || o.rest;
    const r = rest.get(name) || { name, n: 0, sum: 0, last: 0, cuisine: (bySlug.get(o.d.slug) || byName.get(name.toLowerCase()))?.cuisines.join('/') || '' };
    r.n++; r.sum += o.total; r.last = Math.max(r.last, o.at);
    rest.set(name, r);
    for (const i of o.d.items) {
      const k = `${i.name}\t${name}`;
      dish.set(k, (dish.get(k) || 0) + i.qty);
    }
  }
  const rRows = [...rest.values()].sort((a, b) => b.n - a.n).map((r) => [r.name, r.cuisine, r.n, day(r.last), (r.sum / r.n).toFixed(2)].map(clean).join('\t'));
  const dRows = [...dish].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => `${k}\t${n}`);
  return `<order_history>
My last ${orders.length} orders, ${day(Math.min(...orders.map((o) => o.at)))} to ${day(Math.max(...orders.map((o) => o.at)))}.
restaurant\tcuisine\torders\tlast_order\tavg_paid_eur
${rRows.join('\n')}

item\trestaurant\ttimes_ordered
${dRows.join('\n')}
</order_history>

`;
}

function dataBlock(data, items) {
  const clean = (s) => String(s).replace(/[\t\n]+/g, ' ');
  const out = [];
  let rid = null, dish = null, no = -1;
  items.forEach((d, i) => {
    const r = data.restaurants[d.rid];
    if (d.rid !== rid) {
      rid = d.rid; dish = null; no++;
      out.push('', `## R${no} ${[r.name, r.cuisines.join('/'), `minimum order ${(r.mov || 0).toFixed(2)}`, `delivery ${basket([], r).fee.toFixed(2)}`,
        r.km != null && `${(r.km / 1000).toFixed(1)} km`].filter(Boolean).map(clean).join(' | ')}`);
    }
    if (dishName(d) !== dish) {
      dish = dishName(d);
      const n = items.filter((x) => x.rid === rid && dishName(x) === dish).length;
      if (n > 1) out.push(`${clean(dish)} (one dish, ${n} offers or sizes):`);
    }
    const b = basket([d], r);
    out.push([i, d.name, d.cat, menuKind(d).kind + (d.withDrink ? '+drink' : ''), d.price.toFixed(2), (d.base * d.qty).toFixed(2), badge(d), condition(d),
      b.total.toFixed(2), b.gap.toFixed(2), d.ordered || ''].map(clean).join('\t'));
  });
  return `<data>
id\titem\tmenu_category\ttype\tprice_eur\tregular_eur\toffer\tcondition\tbasket_total_eur\tmin_order_gap_eur\ttimes_i_ordered_it
${out.join('\n')}
</data>`;
}

function claudeExport(data) {
  return `${dataBlock(data, roundRows(data))}

${orderHistory(data)}<context>
Today is ${new Date().toLocaleDateString('de-DE')}. The data above lists, grouped by restaurant, the current discounts from delivery restaurants near me, including drinks and free-item offers, and also items at their normal price (empty offer column): what I ordered before and the best-value dishes of each restaurant.
I want to eat well for as little money as possible: a full meal for about 4 € is a great find. basket_total_eur is what I really pay for that item alone, already including the minimum order value, the delivery fee and Lieferando's service fee, so compare by it, not by price_eur or by the size of the discount: a normal 10 € menu can beat one reduced from 20 € to 10 €. min_order_gap_eur is how much more I must add to reach the minimum order; adding something up to that amount costs me nothing extra. All numbers are computed exactly; never recompute them.
When <order_history> is present, it shows what I actually like: lean towards those restaurants, dishes and cuisines, and towards new places that are similar to them. Something I often order may be rated well at its normal price.
The result becomes a page that I scan quickly: tabs for all products and for the discounted ones, each split into your three tiers, plus your themes.
</context>

<instructions>
The grouping, the ready-made types and the steps below exist only to get you to the answer faster. They are help, not strict rules: when you see a quicker way to an equally good result, take it. Strict are only the output format, correct ids, and that meals of a combination come from the same restaurant.

1. Chains first: when several branches of the same chain are listed (they are neighbours in the list), decide on one and leave the others out of everything. Prefer the branch with the discounts; when that does not decide it, the one with the lower totals, then the lower delivery fee or shorter distance. Put the R numbers of the branches you drop into "skip". Different restaurants that only sound alike are not a chain.
2. "type" is already filled in from the restaurant's own menu, so do not classify again. Only where you are sure it is wrong, put the id into "types" under what it really is: "meal" (filling on its own), "side" (side dish, dip, snack, dessert, small item) or "drink". A small burger listed as a side may really be one: when in doubt, leave it.
3. Rate the meals in three tiers: "top" (must not be missed today, 4 to 12 items, fewer or none on a weak day), "good" (10 to 25) and "ok" (not bad, 10 to 30). Best first inside each tier, an id in one tier only, at most two per restaurant in "top". Include discounted and normal-price items alike. Offers or sizes of one dish are listed together: judge them as one dish and rate only the best one or two. Leave the rest unrated. The page shows sides and drinks apart from meals, so rate those only as part of a combination (step 4).
4. Small discounted things are not worth an order by themselves. For a side or drink whose offer is really attractive, make a combination: "add" is its id, "with" are the 3 meals from the SAME restaurant (same group in the list) that fit it best (fewer if there are not 3), the best first, and "tiers" rates each of these meals together with it: 1 top, 2 good, 3 ok. 15 combinations is the upper limit, not a goal: few or none is normal, never fill up with weak ones. If the restaurant has a normal-price drink that is cheaper than the discounted one, use the cheaper one as "add". To place a combination in a tier list or theme, put its "add" id there.
5. Make 2 to 4 themes of your own, not Lieferando's cuisines or menu categories. When <order_history> is present, the first is the food I like, built from what I order. Add a niche theme when something in today's data stands out. Only when it has at least 3 strong items; an item may appear in several themes. Do not make themes for all products or all discounts; the page has those.
6. Theme titles: ${LANG_NAME[lang()]}, at most 4 words, plain text without emoji.
</instructions>

<examples>
These show the shape only; write the titles in the language asked for above.
<example>{"add":99,"with":[12,40,7],"tiers":[1,2,2]}</example>
<example>{"title":"Your burger favourites","ids":[3,18,22]}</example>
<example>{"title":"Filling under 12 €","ids":[51,99,64]}</example>
</examples>

<output_format>
Your whole answer is one Markdown code block (three backticks, language json) containing only this JSON object, so that I can copy it with one click. No text before or after it, and never the JSON as plain text. Copy "round" exactly:
\`\`\`json
{"round":"${roundId(data.at)}","top":[12,99],"good":[40],"ok":[7],"combos":[{"add":99,"with":[12,40,7],"tiers":[1,2,2]}],"themes":[{"title":"Your burger favourites","ids":[3,18,22]}],"types":{"meal":[],"side":[51],"drink":[]},"skip":[8]}
\`\`\`
</output_format>`;
}

// ---------- logic/answer.js ----------
// Restaurant ids of the chain branches the AI dropped. One counts only when a restaurant starting with the same word
// stays, so a wrong number cannot hide a restaurant that has no other branch.
function skippedBranches(list, items) {
  const rests = GM_getValue('ld.data', null)?.restaurants || {};
  const rids = exportRests(items);
  const nos = new Set((Array.isArray(list) ? list : []).map((x) => String(x).match(/^R?(\d+)$/i)?.[1]).filter(Boolean).map(Number));
  const word = (rid) => (rests[rid]?.name || '').toLowerCase().split(/[\s-]+/)[0];
  const staying = new Set(rids.filter((_, n) => !nos.has(n)).map(word));
  return rids.filter((rid, n) => nos.has(n) && word(rid) && staying.has(word(rid)));
}

function claudeImport(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no JSON object found');
  const json = JSON.parse(text.slice(start, end + 1));
  const exp = GM_getValue('ld.export', null);
  if (exp?.v !== CLAUDE_VERSION) throw new Error('copy the prompt first');
  // Ids are row numbers: an answer to an older prompt would silently point at other dishes.
  if (!json.round) throw new Error('"round" missing');
  if (json.round !== roundId(exp.at)) throw new Error(t('oldAnswer'));
  if (![json.top, json.good, json.ok].some((x) => Array.isArray(x) && x.length)) throw new Error('"top", "good" and "ok" missing');
  // Only digits count as an id: Number(null) would be row 0.
  const num = (x) => (/^\d+$/.test(x) ? +x : NaN);
  const ids = (list) => [...new Set((Array.isArray(list) ? list : []).map(num))].filter((i) => exp.items[i]);
  const combos = [];
  for (const c of Array.isArray(json.combos) ? json.combos : []) {
    const addId = num(c?.add), add = exp.items[addId];
    if (!add || !Array.isArray(c.with) || combos.some((x) => x.add === addId)) continue;
    // Only meals of the same restaurant can be in one order.
    const meals = c.with.map((id, n) => ({ id: num(id), tier: [0, 1, 2].includes(c.tiers?.[n] - 1) ? c.tiers[n] - 1 : null }))
      .filter((m, n, all) => exp.items[m.id]?.rid === add.rid && m.id !== addId && all.findIndex((x) => x.id === m.id) === n).slice(0, 3);
    if (meals.length) combos.push({ add: addId, meals });
  }
  GM_setValue('ld.claude', {
    v: CLAUDE_VERSION, basedOn: exp.at, at: Date.now(),
    tiers: [ids(json.top), ids(json.good), ids(json.ok)], combos,
    themes: (Array.isArray(json.themes) ? json.themes : []).map((s) => ({ title: String(s?.title || '').slice(0, 40), ids: ids(s?.ids) })).filter((s) => s.title && s.ids.length),
    types: { meal: ids(json.types?.meal), side: ids(json.types?.side), drink: ids(json.types?.drink) },
    skip: skippedBranches(json.skip, exp.items),
  });
}

// ---------- ui/ads.js ----------
// The promo carousel (brand cards like "2 für 1 bei McDonald's") has no section heading; real carousels do.
function markPromos() {
  for (const c of document.querySelectorAll(CAROUSEL)) {
    if (c.closest('#ld-deals') || c.classList.contains('ld-ad-hidden')) continue;
    if (!c.parentElement?.querySelector('h2') && /jetzt bestellen/i.test(c.textContent)) c.classList.add('ld-ad-hidden');
  }
}

// The DOM is only touched when something changed, otherwise the MutationObserver would keep firing.
function placeAdsToggle() {
  const ads = [...document.querySelectorAll(`${AD_WEBVIEW}, .ld-ad-hidden`)];
  let bar = document.getElementById('ld-ads');
  if (!ads.length) return bar?.remove();
  if (!bar) {
    bar = el('div', { id: 'ld-ads', onclick: () => { document.documentElement.classList.toggle('ld-ads-open'); placeAdsToggle(); } });
  }
  if (bar.nextElementSibling !== ads[0]) ads[0].before(bar);
  const open = document.documentElement.classList.contains('ld-ads-open');
  const text = `${open ? '▾' : '▸'} ADS (${ads.length})`;
  if (bar.textContent !== text) bar.textContent = text;
}

// ---------- ui/orders-ui.js ----------
// Lieferando's order cards show only restaurant, date and total; the items read by the queue go under each card.
// Runs from the MutationObserver: a card that already has its list is skipped.
function decorateOrderCards() {
  for (const c of document.querySelectorAll('[data-qa^="order-card-item-"]')) {
    if (c.querySelector(':scope > .ld-order-items')) continue;
    const d = orderDetail(c.dataset.qa.slice('order-card-item-'.length));
    if (!d) continue;
    const fees = Object.entries(d.costs).filter(([k]) => !/zwischensumme|gesamt/i.test(k));
    c.append(el('div', { className: 'ld-order-items' },
      d.items.map((i) => el('div', { className: 'ld-oi' }, el('span', {}, `${i.qty}× ${i.name}`), el('span', {}, i.price == null ? '' : euro(i.price)))),
      fees.map(([k, v]) => el('div', { className: 'ld-oi ld-oi-fee' }, el('span', {}, k), el('span', {}, euro(v)))),
      el('div', { className: 'ld-oi ld-oi-total' }, el('span', {}, 'Gesamt'), el('span', {}, euro(d.total)))));
  }
}

function toast(text) {
  document.querySelector('.ld-toast')?.remove();
  const t = el('div', { className: 'ld-toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('ld-out'), 6000);
  setTimeout(() => t.remove(), 6600);
}

function ordersPanelText() {
  const o = ordersSummary();
  if (!o.total) return t('ordNone');
  if (!o.todo) return '';
  return t('ordTodo', { t: o.total, r: o.read, o: o.todo, f: o.failed ? t('ordFailed', { n: o.failed }) : '' });
}

function boxText(o) {
  const wait = orderJob.next ? Math.max(0, Math.round((orderJob.next - Date.now()) / 1000)) : null;
  const now = GM_getValue('ld.ordersPaused', false) ? t('paused')
    : orderJob.current ? t('reading', { x: `${orderJob.current.rest}, ${new Date(orderJob.current.at).toLocaleDateString('de-DE')}` })
    : wait != null ? t('nextIn', { n: wait }) : t('waiting');
  return t('oboxLine', { r: o.read, t: o.total, o: o.todo, now });
}

// Progress box at the top of the Bestellungen modal, sticky while the list scrolls. Exists only while orders are
// left; called every second and from the MutationObserver, so it writes only what changed.
// The box goes into the column that holds the order cards: on wide screens the modal is a row (a side column on
// the left), and a box at the modal's top would become a narrow column of its own.
function ordersColumn() {
  const modal = ordersModal();
  let n = modal?.querySelector('[data-qa^="order-card-item-"]');
  if (!n) return modal;
  // Climb from a card to the first ancestor that sits in a side-by-side (flex/grid row) parent: that is the column.
  for (; n.parentElement && n.parentElement !== modal; n = n.parentElement) {
    const st = getComputedStyle(n.parentElement);
    const row = (st.display.includes('flex') && !st.flexDirection.startsWith('column')) || (st.display.includes('grid') && st.gridTemplateColumns.split(' ').length > 1);
    if (row && n.parentElement.children.length > 1) return n;
  }
  return n.parentElement === modal ? n : modal;
}

function updateOrdersBox() {
  const host = ordersColumn();
  const o = ordersSummary();
  let box = document.getElementById('ld-obox');
  if (!host || !o.todo) return box?.remove();
  if (!box || box.parentElement !== host) {
    box?.remove();
    box = el('div', { id: 'ld-obox' },
      el('div', { className: 'ld-obox-top' }, el('b', {}, t('oboxTitle')),
        el('button', { className: 'ld-obox-btn', onclick: () => { GM_setValue('ld.ordersPaused', !GM_getValue('ld.ordersPaused', false)); orderTick(); updateOrdersBox(); } })),
      el('div', { className: 'ld-obox-bar' }, el('i')),
      el('div', { className: 'ld-obox-line' }));
    host.prepend(box);
  }
  const set = (sel, text) => { const n = box.querySelector(sel); if (n.textContent !== text) n.textContent = text; };
  set('.ld-obox-btn', GM_getValue('ld.ordersPaused', false) ? t('resume') : t('pause'));
  set('.ld-obox-line', boxText(o));
  const w = Math.round(((o.read + o.failed) / o.total) * 100) + '%';
  const bar = box.querySelector('.ld-obox-bar i');
  if (bar.style.width !== w) bar.style.width = w;
}

// The order page being read, in a speech bubble pointing at its card. The frame is a fixed 1000 × 640 px page
// scaled to the bubble's width, so every order looks the same size whatever the page does.
const FRAME_W = 1000, FRAME_H = 640;
function readerBubble(o, url) {
  const card = orderCard(o.id);
  const bubble = el('div', { className: 'ld-bubble' }, el('div', { className: 'ld-bubble-view' }));
  if (card) {
    card.classList.add('ld-reading');
    card.append(bubble);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    document.getElementById('ld-obox')?.after(bubble);
  }
  const view = bubble.firstChild;
  const scale = (view.clientWidth || 480) / FRAME_W;
  view.style.height = Math.round(FRAME_H * scale) + 'px';
  view.append(el('iframe', { src: url, title: 'Sipariş', style: `width:${FRAME_W}px;height:${FRAME_H}px;transform:scale(${scale})` }));
  return bubble;
}

// ---------- ui/state.js ----------
// A "round" is one scan plus the Claude answer made from it. It is valid for ROUND_MIN minutes after the scan;
// then the section hides the deals until the user restarts from the ring (or picks "show anyway").
// Deals show only when the round is complete: scanned, prompt copied, answer applied.
const FILTER_DEFAULT = { pay: [0, PAY_MAX], fee: [0, FEE_MAX], mov: [0, MOV_MAX], kind: 'meal', drink: 'all', sort: 'claude', dir: 1 };
const state = {
  progress: null, message: '', drawer: false, anywayFor: 0,
  tab: 'all', sub: null, page: {}, // sub: -1 all, 0-2 a tier, null the best tier that has something
  shown: {}, // combination -> its meals in the order picked, the shown one first
  f: { ...FILTER_DEFAULT, ...GM_getValue('ld.filters', {}) },
};
let section = null;

const saveFilters = () => GM_setValue('ld.filters', state.f);
const claudeResult = () => {
  const c = GM_getValue('ld.claude', null);
  return c?.v === CLAUDE_VERSION ? c : null;
};
const exported = () => {
  const e = GM_getValue('ld.export', null);
  return e?.v === CLAUDE_VERSION ? e : null;
};
const minutesLeft = (data) => Math.max(0, Math.ceil(ROUND_MIN - (Date.now() - data.at) / 60e3));

// 0 scan, 1 copy the prompt, 2 paste the answer, 3 ready.
function stage(data) {
  if (!data || state.progress != null) return 0;
  if (exported()?.at !== data.at) return 1;
  return claudeResult()?.basedOn === data.at ? 3 : 2;
}

const resetView = () => Object.assign(state, { tab: 'all', sub: null, page: {}, shown: {} });

function restart() {
  GM_deleteValue('ld.claude');
  GM_deleteValue('ld.export');
  state.anywayFor = 0;
  state.message = '';
  resetView();
  refresh(true);
}

const roundData = () => {
  const addr = readAddress();
  const raw = GM_getValue('ld.data', null);
  return raw && addr && raw.v === DATA_VERSION && raw.addr === addr.id ? raw : null;
};
const isExpired = (data) => !!data && state.progress == null && minutesLeft(data) === 0 && state.anywayFor !== data.at;

// ---------- ui/photo.js ----------
const imgUrl = (path, w) => path.replace('{transformations}', `c_thumb,w_${w}/f_auto/q_auto`);

// Dish photo, then the restaurant logo, then a plain tile with the restaurant name: some menu image URLs do not load.
function photo(d, r, w = 600) {
  const fallback = () => el('div', { className: 'ld-img ld-noimg' }, r.name);
  const srcs = [d.img && imgUrl(d.img, w), r.logo].filter(Boolean);
  if (!srcs.length) return fallback();
  const img = el('img', { className: 'ld-img', src: srcs.shift(), loading: 'lazy', alt: '' });
  img.onerror = () => (srcs.length ? (img.src = srcs.shift()) : img.replaceWith(fallback()));
  return img;
}

// The new photo pushes the old one out from the right with a thin seam; everything else on the card changes at once.
// A click during the slide rebuilds the card, so nothing of an unfinished one is left.
function slidePhoto(pic, old, thumb) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const now = pic.querySelector('.ld-img');
  // The big photo may still be loading: its small version, already on screen in the tile, shows until then.
  if (thumb) now.style.background = `center / cover url("${thumb}")`;
  const fresh = now.cloneNode(true);
  if (fresh.tagName === 'IMG') fresh.loading = 'eager';
  const column = el('div', { className: 'ld-fx' }, fresh);
  const seam = el('div', { className: 'ld-fx ld-seam' });
  old.classList.add('ld-fx');
  now.after(old, column, seam);
  const w = pic.clientWidth;
  const opts = { duration: 340, easing: 'cubic-bezier(.4,.1,.2,1)', fill: 'both' };
  const x = (v) => ({ transform: `translateX(${v}px)` });
  old.animate([x(0), x(-w / 2)], opts);
  fresh.animate([x(w / 2), x(0)], opts);
  column.animate([{ clipPath: `inset(0 0 0 ${w}px)` }, { clipPath: 'inset(0 0 0 0px)' }], opts);
  seam.animate([x(w), x(-2)], opts).onfinish = () => [old, column, seam].forEach((n) => n.remove());
}

// ---------- ui/card.js ----------
// Closing time of the delivery window that contains now (restaurant local time = browser time in Germany).
// A window ending at or after midnight ("02:00" < "12:00") closes on the next day.
function closesAt(r, now = new Date()) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const mins = (s) => { const [h, m] = s.split(':'); return +h * 60 + +m; };
  const cur = now.getHours() * 60 + now.getMinutes();
  for (const back of [0, 1]) {
    const day = days[(now.getDay() + 7 - back) % 7];
    for (const [from, to] of r.hours?.[day] || []) {
      let a = mins(from) - back * 1440, b = mins(to) - back * 1440;
      if (b <= a) b += 1440;
      if (cur >= a && cur < b) {
        const d = new Date(now); d.setHours(0, 0, 0, 0); d.setMinutes(b);
        return d;
      }
    }
  }
  return null;
}

const km = (m) => (m / 1000).toFixed(1).replace('.', ',') + ' km';

function closing(r) {
  const at = closesAt(r);
  if (!at) return null;
  const hhmm = at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return el('span', { className: at - Date.now() <= 60 * 60e3 ? 'ld-closing ld-soon' : 'ld-closing' }, t('closes', { x: hhmm }));
}

// An entry is what one card shows: { id, meals: [{ d, tier }], add, note }. `add` is the small item of a combination;
// then `meals` holds up to three meals to choose from.
const entryItems = (e, meal = e.meals[0]) => (e.add ? [meal.d, e.add] : [meal.d]);
const entryRest = (e, data) => data.restaurants[e.meals[0].d.rid];
const shownMeals = (e) => (state.shown[e.id] || e.meals.map((_, i) => i)).map((i) => e.meals[i]);

const qtyPrefix = (d) => (d.qty > 1 ? t('qty', { n: d.qty }) : '');

// Three-part line on the card's top edge plus the paper tag.
const tierMark = (tier) => [
  el('span', { className: `ld-tl t${tier}`, ariaHidden: 'true' }, [0, 1, 2].map((i) => el('i', { className: i < 3 - tier ? 'f' : '' }))),
  el('span', { className: `ld-tt t${tier}` }, t('tier' + tier)),
];

function priceRow(d, note) {
  const free = d.type === 'FreeItem';
  return el('div', { className: 'ld-p' },
    d.pct > 0 && el('span', { className: 'ld-tag' }, badge(d)),
    d.pct > 0 && el('s', {}, euro(d.base * (free ? 1 : d.qty))),
    !free && el('span', { className: 'ld-price' }, qtyPrefix(d) + euro(d.price)),
    free && condition(d) && el('span', { className: 'ld-cond' }, condition(d)),
    d.ordered > 0 && el('span', { className: 'ld-cond' }, t('ordered', { n: d.ordered })),
    d.withDrink && el('span', { className: 'ld-cond' }, t('withDrink')),
    note && el('span', { className: 'ld-cond', title: note }, note));
}

function addRow(d, r) {
  const price = d.price ? euro(d.price) : t('free');
  return el('div', { className: 'ld-add' }, photo(d, r, 160), el('span', { className: 'ld-an', title: d.name }, `+ ${qtyPrefix(d)}${d.name}`),
    d.pct > 0 ? [el('s', {}, euro(d.base * d.qty)), el('span', { className: 'ld-tag' }, price)] : el('b', {}, price));
}

function cardParts(e, data, mark, onpick) {
  const r = entryRest(e, data);
  const [meal, ...alts] = shownMeals(e);
  const d = meal.d;
  const b = basket(entryItems(e, meal), r);
  return [
    // The link covers the card and sits beside the buttons: buttons inside a link are not valid HTML.
    el('a', { className: 'ld-link', href: `/speisekarte/${r.slug}`, target: '_blank', title: d.name, ariaLabel: `${d.name}, ${r.name}` }),
    el('div', { className: 'ld-pic' }, photo(d, r), mark && meal.tier != null && tierMark(meal.tier),
      alts.length > 0 && el('div', { className: 'ld-alts' }, alts.map((m, i) => {
        const sum = euro(basket(entryItems(e, m), r).total);
        const label = t('swapTo', { x: m.d.name, y: sum });
        return el('button', { className: 'ld-alt', title: label, ariaLabel: label, onclick: () => onpick(i + 1) }, photo(m.d, r, 160), el('span', {}, sum));
      }))),
    el('div', { className: 'ld-body' },
      el('div', { className: e.add ? 'ld-n ld-one' : 'ld-n' }, d.name),
      el('div', { className: 'ld-meta-row' },
        el('span', { className: 'ld-rn' }, r.name),
        r.rating != null && el('span', {}, `★ ${r.rating}`),
        r.km != null && el('span', {}, km(r.km)),
        el('span', {}, `Min. ${euro(r.mov || 0)}`),
        el('span', {}, b.fee ? t('delivery', { x: euro(b.fee) }) : t('freeDelivery')),
        closing(r)),
      priceRow(d, e.note),
      e.add && addRow(e.add, r),
      el('div', { className: 'ld-total' }, el('span', {}, t('total')), el('span', {}, euro(b.total)))),
  ];
}

function card(e, data, mark) {
  const node = el('div', { className: 'ld-card' });
  const fill = () => node.replaceChildren(...cardParts(e, data, mark, pick));
  // Another meal takes the big photo's place; the one shown so far moves into its tile.
  const pick = (k) => {
    const order = [...(state.shown[e.id] || e.meals.map((_, i) => i))];
    [order[0], order[k]] = [order[k], order[0]];
    state.shown[e.id] = order;
    const old = node.querySelector('.ld-pic > .ld-img');
    const thumb = node.querySelectorAll('.ld-alt')[k - 1].querySelector('img')?.currentSrc;
    fill();
    slidePhoto(node.querySelector('.ld-pic'), old, thumb);
    node.querySelectorAll('.ld-alt')[k - 1].focus({ preventScroll: true });
  };
  fill();
  return node;
}

// ---------- ui/ring.js ----------
const RING_C = 2 * Math.PI * 34;
const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => { const n = document.createElementNS(SVG_NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
const reloadIcon = () => svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'ld-ico' },
  svg('path', { d: 'M20 11a8 8 0 1 0-2.3 5.7' }), svg('path', { d: 'M20 4v7h-7' }));

function ring(data) {
  const busy = state.progress != null;
  const btn = el('button', { className: 'ld-ring', onclick: () => !busy && restart(), disabled: busy || !readAddress() || blockedUntil() > Date.now() },
    svg('svg', { viewBox: '0 0 80 80' }, svg('circle', { class: 't', cx: 40, cy: 40, r: 34 }), svg('circle', { class: 'f', cx: 40, cy: 40, r: 34 })),
    el('b', {}, el('span', { className: 'ld-num' }), reloadIcon()),
    el('span', { className: 'ld-tip', role: 'tooltip' }, t('restart')));
  updateRing(btn, data);
  return btn;
}

// Called every second by mount.js; touches only the ring.
function updateRing(btn = section?.querySelector('.ld-ring'), data = roundData()) {
  if (!btn) return;
  const busy = state.progress != null;
  const left = data && !busy ? minutesLeft(data) : 0;
  const frac = busy ? state.progress : data ? left / ROUND_MIN : 0;
  btn.querySelector('.f').style.strokeDasharray = RING_C;
  btn.querySelector('.f').style.strokeDashoffset = RING_C * (1 - frac);
  const num = btn.querySelector('.ld-num');
  const text = busy ? `${Math.round(state.progress * 100)}%` : data ? `${left}${t('minShort')}` : '';
  if (num.textContent !== text) num.replaceChildren(busy ? text : data ? String(left) : '', !busy && data ? el('i', {}, t('minShort')) : '');
  btn.classList.toggle('ld-late', !!data && !busy && left <= 5);
  btn.classList.toggle('ld-expired', !!data && !busy && left === 0);
  btn.setAttribute('aria-label', busy ? t('scanning') : t('restart') + (data ? `, ${t('minLeft', { n: left })}` : ''));
}

// ---------- ui/steps.js ----------
function stepLine(cur) {
  return el('div', { className: 'ld-steps' }, ['s1', 's2', 's3'].flatMap((k, i) => [
    i > 0 && el('span', { className: 'ld-dash' + (i <= cur ? ' ok' : '') }),
    el('span', { className: 'ld-sn' + (i < cur ? ' done' : i === cur ? ' now' : '') }, String(i + 1)),
    el(i === cur ? 'b' : 'span', {}, t(k)),
  ]));
}

function stepCard(cur, data) {
  const head = (title) => [el('span', { className: 'ld-meta' }, t('step', { n: cur + 1 })), el('b', { className: 'ld-step-title' }, title)];
  if (cur === 0) {
    const busy = state.progress != null;
    return el('div', { className: 'ld-step' }, head(busy ? t('scanning') : t('scanTitle')),
      busy ? el('div', { className: 'ld-bar' }, el('i', { style: `width:${Math.round(state.progress * 100)}%` }))
        : el('div', { className: 'ld-row' }, el('button', { className: 'ld-btn primary', onclick: () => refresh(true), disabled: !readAddress() || blockedUntil() > Date.now() }, t('scanBtn'))));
  }
  if (cur === 1) {
    return el('div', { className: 'ld-step' }, head(t('copyTitle')),
      el('span', { className: 'ld-meta' }, t('scanned', { d: data.deals.length, r: Object.keys(data.restaurants).length })),
      el('span', { className: 'ld-meta ld-fill-line' }, fillText(data)),
      el('div', { className: 'ld-row' }, el('button', { className: 'ld-btn primary', onclick: () => {
        // Another tab may have scanned since this card was drawn: then only show the new state.
        if (roundData()?.at === data.at) GM_setClipboard(claudeExport(data), 'text');
        state.message = '';
        render();
      } }, t('copyBtn'))));
  }
  const box = el('textarea', { className: 'ld-paste', placeholder: t('pastePh') });
  return el('div', { className: 'ld-step' }, head(t('pasteTitle')), box,
    el('div', { className: 'ld-row' },
      el('button', { className: 'ld-btn primary', onclick: () => {
        try { claudeImport(box.value); state.message = ''; resetView(); } catch (e) { state.message = t('badAnswer') + e.message; }
        render();
      } }, t('apply')),
      el('button', { className: 'ld-btn quiet', onclick: () => { if (roundData()?.at === data.at) GM_setClipboard(claudeExport(data), 'text'); else render(); } }, t('copyAgain'))));
}

// ---------- ui/filters.js ----------
const filterCount = () => ['pay', 'fee', 'mov'].filter((k) => state.f[k][0] > 0 || state.f[k][1] < FILTER_DEFAULT[k][1]).length
  + (state.f.kind !== 'meal') + (state.f.drink !== 'all') + (state.f.sort !== 'claude');

function passes(e, kinds, data) {
  const r = entryRest(e, data);
  const b = basket(entryItems(e), r);
  const inRange = (v, [lo, hi], max) => v >= lo && (hi >= max || v <= hi);
  const drinkOk = state.f.kind !== 'meal' || state.f.drink === 'all' || entryItems(e).some((d) => d.drink || d.withDrink) === (state.f.drink === 'with');
  return kinds.includes(state.f.kind) && drinkOk
    && inRange(b.total, state.f.pay, PAY_MAX) && inRange(b.fee, state.f.fee, FEE_MAX) && inRange(r.mov || 0, state.f.mov, MOV_MAX);
}

const SORTS = [['claude', 'sClaude'], ['total', 'sTotal'], ['pct', 'sPct'], ['fee', 'sFee'], ['mov', 'sMov'], ['km', 'sKm']];
// "claude" keeps the AI's order.
function sortEntries(list, data, key = state.f.sort) {
  if (key === 'claude') return list;
  const val = (e) => {
    const r = entryRest(e, data);
    const b = () => basket(entryItems(e), r);
    return key === 'total' ? b().total : key === 'pct' ? -Math.max(...entryItems(e).map((d) => d.pct || 0)) : key === 'fee' ? b().fee : key === 'mov' ? r.mov || 0 : r.km ?? Infinity;
  };
  return [...list].sort((a, b) => (val(a) - val(b)) * state.f.dir);
}

const fmtEur = (v, max) => (v >= max ? t('any') : euro(v).replace(',00', ''));

// Two thumbs on one track; quick chips set the upper end.
function rangeSection(title, key, max, step, quick) {
  const label = el('span', {});
  const a = el('input', { type: 'range', min: 0, max, step, value: state.f[key][0], ariaLabel: title });
  const b = el('input', { type: 'range', min: 0, max, step, value: state.f[key][1], ariaLabel: title });
  const fill = el('i', {});
  const chipsRow = el('div', { className: 'ld-qrow' });
  const sync = () => {
    let x = +a.value, y = +b.value;
    if (x > y) [x, y] = [y, x];
    state.f[key] = [x, y];
    label.textContent = x === 0 && y >= max ? t('any') : x === 0 ? t('upTo', { x: fmtEur(y, max) }) : `${fmtEur(x, max)} – ${fmtEur(y, max)}`;
    fill.style.left = (x / max) * 100 + '%';
    fill.style.width = ((y - x) / max) * 100 + '%';
    chipsRow.querySelectorAll('button').forEach((c) => c.classList.toggle('on', x === 0 && +c.dataset.v === y));
    saveFilters();
  };
  for (const [v, text] of quick) {
    const c = el('button', { className: 'ld-chip', onclick: () => { a.value = 0; b.value = v; sync(); } }, text);
    c.dataset.v = v;
    chipsRow.append(c);
  }
  a.oninput = b.oninput = sync;
  // The lists re-render once the thumb is let go, not on every step.
  a.onchange = b.onchange = () => renderBody();
  const sec = el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, title), label), chipsRow,
    el('div', { className: 'ld-dual' }, el('span', { className: 'ld-track' }, fill), a, b));
  sync();
  chipsRow.addEventListener('click', () => renderBody());
  return sec;
}

function seg(items, value, onpick, cls = '') {
  return el('div', { className: 'ld-seg ' + cls }, items.map(([v, text]) => el('button', { className: v === value ? 'on' : '', onclick: () => onpick(v) }, text)));
}

function drawer() {
  const close = () => { state.drawer = false; render(); };
  const q = (v) => '≤ ' + euro(v).replace(',00', '');
  return [
    el('div', { className: 'ld-back', onclick: close }),
    el('aside', { className: 'ld-drawer', ariaLabel: t('filterTitle') },
      el('div', { className: 'ld-dhead' }, el('b', {}, t('filterTitle')), el('button', { className: 'ld-btn quiet', onclick: close }, t('close'))),
      el('div', { className: 'ld-dbody' },
        el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('sort')),
          state.f.sort !== 'claude' && el('button', { className: 'ld-btn quiet', onclick: () => { state.f.dir *= -1; saveFilters(); render(); } }, state.f.dir > 0 ? t('asc') : t('desc'))),
          seg(SORTS.map(([v, k]) => [v, t(k)]), state.f.sort, (v) => { state.f.sort = v; saveFilters(); render(); }, 'ld-wrap')),
        el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('kind'))),
          seg([['meal', t('kMeal')], ['side', t('kSide')], ['drink', t('kDrink')]], state.f.kind, (v) => { state.f.kind = v; saveFilters(); render(); })),
        state.f.kind === 'meal' && el('div', { className: 'ld-fsec' }, el('div', { className: 'ld-fhead' }, el('b', {}, t('drink'))),
          seg([['all', t('dAll')], ['none', t('dNone')], ['with', t('dWith')]], state.f.drink, (v) => { state.f.drink = v; saveFilters(); render(); })),
        rangeSection(t('pay'), 'pay', PAY_MAX, 0.5, [[10, q(10)], [12.5, q(12.5)], [15, q(15)], [20, q(20)], [PAY_MAX, t('anyChip')]]),
        rangeSection(t('fee'), 'fee', FEE_MAX, 0.5, [[0, t('freeChip')], [1, q(1)], [2, q(2)], [3, q(3)], [FEE_MAX, t('anyChip')]]),
        rangeSection(t('mov'), 'mov', MOV_MAX, 1, [[10, q(10)], [15, q(15)], [20, q(20)], [MOV_MAX, t('anyChip')]])),
      el('div', { className: 'ld-dfoot' },
        el('button', { className: 'ld-btn ghost', onclick: () => { state.f = structuredClone(FILTER_DEFAULT); saveFilters(); render(); } }, t('reset')),
        el('span', { className: 'ld-grow' }),
        el('button', { className: 'ld-btn primary', onclick: close }, t('done')))),
  ];
}

// ---------- ui/tabs.js ----------
// Main tabs: all products and the discounted ones (made by code, each split into the AI's tiers), then the AI's themes.
// "All" is what the prompt contained, not every item the scan saw: nobody told dips from meals in the rest.
function buildEntries(data) {
  const ai = claudeResult();
  const items = exported().items;
  const tierOf = new Map(ai.tiers.flatMap((ids, n) => ids.map((id) => [id, n])));
  const pos = new Map(ai.tiers.flat().map((id, n) => [id, n]));
  const typed = new Map(Object.entries(ai.types).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));
  // A dropped chain branch disappears, except for what the AI used anyway and what was ordered there before.
  const skip = new Set(ai.skip);
  const used = new Set([...tierOf.keys(), ...ai.themes.flatMap((s) => s.ids), ...ai.combos.flatMap((c) => [c.add, ...c.meals.map((m) => m.id)])]);
  const byId = new Map(); // row number -> entry; a combination stands under its small item's number
  items.forEach((d, i) => {
    if (skip.has(d.rid) && !used.has(i) && !d.ordered) return;
    const menu = menuKind(d), kind = typed.get(i) || menu.kind;
    // The AI never overrules the restaurant silently: the item stays under both kinds and the card names its category.
    const both = menu.sure && kind !== menu.kind;
    byId.set(i, [{ e: { id: String(i), meals: [{ d, tier: tierOf.get(i) ?? null }], note: both ? t('inMenu', { x: d.cat }) : '' }, kinds: both ? [kind, menu.kind] : [kind] }]);
  });
  for (const c of ai.combos) {
    const meals = c.meals.map((m) => ({ d: items[m.id], tier: m.tier }));
    // The tier list is where the AI placed the whole card, so it decides for the meal shown first.
    if (tierOf.has(c.add)) meals[0].tier = tierOf.get(c.add);
    byId.get(c.add)[0].e.meals[0].tier = null;
    byId.get(c.add).push({ e: { id: 'c' + c.add, meals, add: items[c.add] }, kinds: ['meal'] });
  }
  const pick = (ids) => ids.flatMap((id) => byId.get(id) || []).filter((x) => passes(x.e, x.kinds, data)).map((x) => x.e);
  const order = [...byId.keys()].sort((a, b) => (pos.get(a) ?? Infinity) - (pos.get(b) ?? Infinity) || a - b);
  return { all: pick(order), themes: ai.themes.map((s) => ({ title: s.title, list: pick(s.ids) })) };
}

function tabsFor(data) {
  const { all, themes } = buildEntries(data);
  const onSale = (e) => [e.add, ...e.meals.map((m) => m.d)].some((d) => d?.pct > 0);
  return [
    { id: 'all', title: t('allTab'), list: all, tiers: true },
    { id: 'sale', title: t('saleTab'), list: all.filter(onSale), tiers: true },
    ...themes.map((s, i) => ({ id: 'theme' + i, title: s.title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, ''), list: s.list })),
  ].filter((x) => x.list.length);
}

function tabStrip(tabs, cur) {
  return el('div', { className: 'ld-tabs', role: 'tablist' }, tabs.map((x) => el('button', {
    className: x === cur ? 'act' : '', role: 'tab', ariaSelected: String(x === cur),
    onclick: () => { state.tab = x.id; state.sub = null; renderBody(); },
  }, x.title)));
}

// ---------- ui/pages.js ----------
const cols = () => { const w = section?.clientWidth || 1000; return w >= 1100 ? 4 : w >= 720 ? 3 : 2; };

// Swap two nodes inside a clipping viewport: the old one slides out while the new one slides in, and the
// viewport's height follows. Nothing fades, so there is never an empty frame.
function slide(viewport, oldNode, newNode, dir) {
  if (!oldNode || matchMedia('(prefers-reduced-motion: reduce)').matches) return viewport.replaceChildren(newNode);
  // A click during a running slide: drop the leaving node now, so at most two nodes are ever inside.
  for (const n of [...viewport.children]) if (n !== oldNode && n !== newNode) n.remove();
  viewport.getAnimations().forEach((a) => a.cancel());
  oldNode.getAnimations().forEach((a) => a.cancel());
  const h0 = viewport.offsetHeight;
  Object.assign(oldNode.style, { position: 'absolute', top: '0', left: '0', width: '100%' });
  viewport.append(newNode);
  const h1 = newNode.offsetHeight;
  const opts = { duration: 380, easing: 'cubic-bezier(.22,.8,.24,1)' };
  const move = (v) => `translateX(calc(${v} * (100% + 24px)))`;
  oldNode.animate([{ transform: 'none' }, { transform: move(-dir) }], opts);
  newNode.animate([{ transform: move(dir) }, { transform: 'none' }], opts);
  viewport.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], opts).onfinish = () => oldNode.remove();
}

// One list as pages of cols × 2 cards; arrows page sideways, the counter shows "page / pages".
// A short last page is padded with hidden cards so the grid, and the arrows on it, keep their place.
function cardList(key, list, data, mark) {
  const per = cols() * 2;
  const pages = Math.max(1, Math.ceil(list.length / per));
  let p = Math.min(state.page[key] || 0, pages - 1);
  const viewport = el('div', { className: 'ld-viewport' });
  const counter = el('div', { className: 'ld-count' });
  const gridFor = (n) => {
    const cards = list.slice(n * per, n * per + per).map((e) => card(e, data, mark));
    while (pages > 1 && cards.length < per) {
      cards.push(el('div', { className: 'ld-card ld-ghost', ariaHidden: 'true' }));
    }
    return el('div', { className: 'ld-grid' }, cards);
  };
  const arrow = (dir) => el('button', { className: 'ld-arrow ' + (dir < 0 ? 'ld-prev' : 'ld-next'), ariaLabel: t(dir < 0 ? 'prev' : 'next'), onclick: () => show(p + dir, dir) }, dir < 0 ? '‹' : '›');
  const prev = arrow(-1), next = arrow(1);
  const show = (n, dir = 0) => {
    if (n < 0 || n >= pages) return;
    const old = viewport.firstChild;
    p = n;
    state.page[key] = n;
    slide(viewport, dir ? old : null, gridFor(n), dir);
    prev.disabled = n === 0;
    next.disabled = n >= pages - 1;
    counter.textContent = t('page', { p: n + 1, n: pages });
  };
  show(p);
  return el('div', { className: 'ld-cat' },
    el('div', { className: 'ld-stage' }, viewport, pages > 1 && prev, pages > 1 && next),
    pages > 1 && counter);
}

// ---------- ui/section.js ----------
function categories(data) {
  const tabs = tabsFor(data);
  if (!tabs.length) return [el('div', { className: 'ld-empty' }, t('empty'))];
  const tab = tabs.find((x) => x.id === state.tab) || tabs[0];
  const inTier = (n) => tab.list.filter((e) => e.meals[0].tier === n);
  // A tier with nothing today has no sub tab; the best one that has something opens first.
  const tiers = tab.tiers ? [0, 1, 2].filter((n) => inTier(n).length) : [];
  const sub = !tab.tiers ? null : state.sub === -1 || tiers.includes(state.sub) ? state.sub : tiers[0] ?? -1;
  const all = sub === -1;
  const list = sortEntries(all || sub == null ? tab.list : inTier(sub), data, all && state.f.sort === 'claude' ? 'total' : state.f.sort);
  return [
    tabStrip(tabs, tab),
    tiers.length > 0 && el('div', { className: 'ld-subs' }, [-1, ...tiers].map((n) => el('button', {
      className: n === sub ? 'on' : '', ariaPressed: String(n === sub), onclick: () => { state.sub = n; renderBody(); },
    }, n < 0 ? t('tierAll') : t('tier' + n)))),
    // Inside a tier the mark would say the same on every card.
    cardList(`${tab.id}:${sub}`, list, data, all || sub == null),
  ].filter(Boolean);
}

const blockedUntil = () => GM_getValue('ld.blockedUntil', 0);
function blockedLine() {
  const until = blockedUntil();
  if (until <= Date.now()) return null;
  return el('div', { className: 'ld-warn' }, t('blocked', { t: new Date(until).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }));
}

// Re-renders only the tabs and lists (filters, tab moves), so an open drawer stays put.
function renderBody() {
  const body = section?.querySelector('.ld-body-wrap');
  const data = roundData();
  if (!body || stage(data) !== 3) return render();
  body.replaceChildren(...categories(data));
  const btn = section.querySelector('.ld-filter-btn');
  if (btn) btn.textContent = filterCount() ? `${t('filter')} (${filterCount()})` : t('filter');
}

function render() {
  if (!section) return;
  const addr = readAddress();
  const data = roundData();
  const cur = stage(data);
  const expired = isExpired(data);
  section.style.setProperty('--ld-cols', cols());
  const kids = [
    el('div', { className: 'ld-head' }, ring(data),
      el('h2', { className: 'u-font-heading-s u-margin--none' }, t('title')),
      el('span', { className: 'ld-grow' }),
      cur === 3 && !expired && el('button', { className: 'ld-btn ghost ld-filter-btn', onclick: () => { state.drawer = true; render(); } },
        filterCount() ? `${t('filter')} (${filterCount()})` : t('filter')),
      seg(LANGS.map((l) => [l, l.toUpperCase()]), lang(), (l) => { GM_setValue('ld.lang', l); render(); }, 'ld-lang')),
    !addr && el('div', { className: 'ld-meta' }, t('noAddr')),
    state.message && el('div', { className: 'ld-meta' }, state.message),
    blockedLine(),
    healthProblems().length > 0 && el('div', { className: 'ld-warn' }, t('health') + healthProblems().join(', ')),
    ordersPanelText() && el('div', { className: 'ld-meta ld-orders-line' }, ordersPanelText()),
  ];
  if (expired) {
    kids.push(el('div', { className: 'ld-expired-box' },
      el('b', {}, t('expiredT')),
      el('span', {}, t('expiredB')),
      el('div', {}, el('button', { className: 'ld-btn quiet', onclick: () => { state.anywayFor = data.at; render(); } }, t('showAnyway')))));
  } else if (cur < 3) {
    kids.push(el('div', { className: 'ld-flow' }, stepLine(cur), stepCard(cur, data)));
  } else {
    kids.push(el('div', { className: 'ld-body-wrap' }, categories(data)));
    if (state.drawer) kids.push(...drawer());
  }
  section.classList.toggle('ld-has-drawer', !!state.drawer && cur === 3 && !expired);
  // Optional rows come back as null/false; DOM methods would print them as text.
  section.replaceChildren(...kids.filter(Boolean));
}

// ---------- ui/mount.js ----------
let scanning = false;

// Without force, a scan runs only when there is no round for this address yet. An old round is never rescanned
// by itself: it expires in the UI and the user restarts it from the ring.
async function refresh(force) {
  const addr = readAddress();
  const data = GM_getValue('ld.data', null);
  if (!addr || scanning || GM_getValue('ld.blockedUntil', 0) > Date.now()) return;
  const stale = !data || data.v !== DATA_VERSION || data.addr !== addr.id;
  if (!force && !stale) return;
  scanning = true;
  state.progress = 0;
  state.message = '';
  render();
  try {
    await scan(addr, (p) => {
      state.progress = p;
      const bar = section?.querySelector('.ld-bar i');
      if (bar) bar.style.width = Math.round(p * 100) + '%';
      updateRing();
    });
  } catch (e) {
    if (isRateLimit(e)) GM_setValue('ld.blockedUntil', Date.now() + BLOCK_MIN * 60e3);
    else state.message = 'Hata: ' + e.message;
    console.warn('[ld]', e);
  }
  scanning = false;
  state.progress = null;
  render();
}

function anchorPoint() {
  const h = [...document.querySelectorAll('main h2')].find((x) => /noch einmal bestellen/i.test(x.textContent));
  const block = h?.closest('[class*="u-margin-blockEnd"]');
  if (block) return check('anchor', true) && ((n) => block.after(n));
  // Logged out or the reorder row renamed: top of the list instead.
  const main = document.querySelector('main[class*="main-content"]');
  check('anchor', main, 'neither "Noch einmal bestellen" nor main[class*="main-content"] found');
  return main ? (n) => main.prepend(n) : null;
}

// React re-renders the list and can drop our nodes, so the section and the ads bar are re-placed on DOM changes.
let started = false;
function mount() {
  if (!isListPage()) return;
  captureOrderList();
  decorateOrderCards();
  updateOrdersBox();
  markPromos();
  placeAdsToggle();
  if (section?.isConnected) return;
  const place = anchorPoint();
  if (!place) return;
  section ||= el('section', { id: 'ld-deals', className: 'u-margin-blockEnd--e' });
  place(section);
  render();
  if (started) return;
  started = true;
  // Requests start only after the page has settled; the skeleton is visible meanwhile.
  const go = () => { refresh(false); orderTick(); };
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : go()), START_DELAY);
}

document.head.append(el('style', {}, CSS));
cleanStorage();
readOrderPage();
let queued = false;
new MutationObserver(() => {
  if (queued) return;
  queued = true;
  setTimeout(() => { queued = false; mount(); }, 250);
}).observe(document.body, { childList: true, subtree: true });
mount();
// Column count follows the width; a re-render only when it changes.
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (section?.isConnected && section.style.getPropertyValue('--ld-cols') !== String(cols())) render();
  }, 150);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.drawer) { state.drawer = false; render(); } });
// Order queue: picks up new orders and the countdown text, without re-rendering the cards.
setInterval(() => {
  if (!isListPage() || !started) return;
  testOrdersHook();
  orderTick();
  updateOrdersBox();
  updateRing();
  const data = roundData();
  fillTick(data);
  const fillLine = section?.querySelector('.ld-fill-line');
  if (fillLine && fillLine.textContent !== fillText(data)) fillLine.textContent = fillText(data);
  // The round expiring swaps the whole body and the end of a 429 pause frees the buttons, so these re-render.
  if (section?.isConnected) {
    const exp = `${isExpired(data)} ${blockedUntil() > Date.now()}`;
    if (section.dataset.exp !== exp) { section.dataset.exp = exp; render(); }
  }
  const line = section?.querySelector('.ld-orders-line');
  const text = line && ordersPanelText();
  if (line && line.textContent !== text) line.textContent = text;
}, 1000);
})();
