// Joins src/ into the single installable lieferando-deals.user.js, then syntax-checks it.
// Usage: node tools/build.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, 'src', p), 'utf8').trimEnd();
const OUT = join(root, 'lieferando-deals.user.js');

// Order matters: every file may use what the files above it define.
const PARTS = [
  'core/config.js', 'core/i18n.js', 'core/util.js', 'core/health.js',
  'data/address.js', 'data/menu-cache.js', 'data/offers.js', 'data/scan.js', 'data/menu-fill.js',
  'data/orders/parse.js', 'data/orders/store.js', 'data/orders/modal.js', 'data/orders/page.js', 'data/orders/queue.js',
  'logic/basket.js', 'logic/rows.js', 'logic/prompt.js', 'logic/answer.js',
  'ui/ads.js', 'ui/orders-ui.js', 'ui/state.js', 'ui/photo.js', 'ui/card.js', 'ui/ring.js', 'ui/steps.js', 'ui/filters.js', 'ui/tabs.js', 'ui/pages.js',
  'ui/section.js', 'ui/mount.js',
];
const STYLES = ['base', 'ring', 'steps', 'tabs', 'card', 'filters', 'pages', 'orders'];

// A file missing from the lists would silently be left out of the script.
const listed = new Set(['header.js', ...PARTS, ...STYLES.map((s) => `ui/styles/${s}.css`)]);
const forgotten = readdirSync(join(root, 'src'), { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(js|css)$/.test(f) && !listed.has(f));
if (forgotten.length) throw new Error(`not in PARTS or STYLES: ${forgotten.join(', ')}`);

const css = STYLES.map((s) => src(`ui/styles/${s}.css`)).join('\n\n').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const body = [
  `const CSS = \`\n${css}\n\`;`,
  ...PARTS.map((p) => `// ---------- ${p} ----------\n${src(p)}`),
].join('\n\n');

writeFileSync(OUT, `${src('header.js')}\n\n// Built from src/ by tools/build.mjs — edit src/, not this file.\n(() => {\n  'use strict';\n\n${body}\n})();\n`);
execFileSync(process.execPath, ['--check', OUT], { stdio: 'inherit' });
console.log('built', OUT);
