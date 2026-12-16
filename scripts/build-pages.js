'use strict';

/* Assembles what GitHub Pages serves: products/eventline/site/ at the root and the built docs site under docs/.
 * Usage: node scripts/build-pages.js <out>, after `npm run build` in docs-site/.
 * pages.yml deploys the tree and ci.yml stages the same tree for the disclosure and accessibility checks.
 * It fails when <out> already exists or when two sources would write the same file, so nothing is silently replaced.
 * It uses only Node built-ins, because pages.yml does not install the root dependencies.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
// [source, path under <out>], copied in order.
const SOURCES = [
  ['products/eventline/site', '.'],
  ['docs-site/dist', 'docs'],
];

const arg = process.argv[2];
if (!arg) {
  console.error('usage: node scripts/build-pages.js <out>');
  process.exit(2);
}
const out = path.resolve(arg);
if (fs.existsSync(out)) {
  console.error(`build-pages: ${arg} already exists. Remove it or pick a new directory.`);
  process.exit(1);
}

for (const [from] of SOURCES) {
  if (!fs.existsSync(path.join(root, from))) {
    console.error(`build-pages: ${from} is missing. Run npm ci && npm run build in docs-site/ first.`);
    process.exit(1);
  }
}

try {
  for (const [from, to] of SOURCES) {
    fs.cpSync(path.join(root, from), path.join(out, to), { recursive: true, force: false, errorOnExist: true });
  }
} catch (err) {
  console.error(`build-pages: ${err.code === 'ERR_FS_CP_EEXIST' ? 'two sources write the same file' : 'copy failed'}: ${err.message}`);
  process.exit(1);
}
console.log(`build-pages: wrote ${arg}`);
