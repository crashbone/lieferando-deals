// Joins src/ into the single installable lieferando-deals.user.js, then syntax-checks it.
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, 'src', p), 'utf8').trimEnd();
const OUT = join(root, 'lieferando-deals.user.js');

// Order matters: every file may use what the files above it define.
const PARTS = [
  'core/config.js', 'core/i18n.js', 'core/util.js', 'core/health.js',
  'data/address.js', 'data/menu-cache.js', 'data/offers.js', 'data/scan.js', 'data/orders.js',
  'logic/basket.js', 'logic/claude.js',
  'ui/ads.js', 'ui/orders-ui.js', 'ui/section.js', 'ui/mount.js',
];

const css = src('ui/styles.css').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const body = [
  `const CSS = \`\n${css}\n\`;`,
  ...PARTS.map((p) => `// ---------- ${p} ----------\n${src(p)}`),
].join('\n\n');

writeFileSync(OUT, `${src('header.js')}\n\n// Built from src/ by tools/build.mjs — edit src/, not this file.\n(() => {\n  'use strict';\n\n${body}\n})();\n`);
execFileSync(process.execPath, ['--check', OUT], { stdio: 'inherit' });
console.log('built', OUT);
