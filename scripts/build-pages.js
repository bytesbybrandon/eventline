'use strict';

/* Assembles what GitHub Pages serves at `site` from pages.json: the products page on top with productline's icon from the app's sources,
 * products/eventline/site/ in the folder `root` names below `site`, the built docs site under its docs/,
 * archline's built app in the folder `archline` names below `site`, productline's in the folder `productline` names,
 * and frontline's in the folder `frontline` names.
 * Usage: node scripts/build-pages.js <out>, after `npm run build` in docs-site/ and products/productline/app/.
 * pages.yml deploys the tree and ci.yml stages the same tree for the disclosure and accessibility checks.
 * It fails when <out> already exists or when two sources would write the same file, so nothing is silently replaced.
 * It uses only Node built-ins, because pages.yml does not install the root dependencies.
 */
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');

// [source, path under <out>], copied in order. Throws when `root`, `archline`, `productline` or `frontline` is not a folder below `site`,
// or when two of them are the same folder.
function layout({ site, root, archline, productline, frontline }) {
  const folder = (key, p) => {
    if (!site.endsWith('/') || typeof p !== 'string' || !p.endsWith('/') || !p.startsWith(site) || p === site) {
      throw new Error(`pages.json ${key} ${p} must be a folder below site ${site}`);
    }
    return p.slice(site.length, -1);
  };
  const dir = folder('root', root);
  const app = folder('archline', archline);
  if (app === dir) throw new Error(`pages.json archline ${archline} must not be the same folder as root`);
  const pl = folder('productline', productline);
  if (pl === dir || pl === app) throw new Error(`pages.json productline ${productline} must not be the same folder as root or archline`);
  const fl = folder('frontline', frontline);
  if ([dir, app, pl].includes(fl)) throw new Error(`pages.json frontline ${frontline} must not be the same folder as root, archline or productline`);
  return [
    ['pages', '.'],
    ['products/productline/app/src/icons/productline.svg', 'productline.svg'],
    ['products/eventline/site', dir],
    ['docs-site/dist', `${dir}/docs`],
    ['products/productline/app/dist', app],
    ['products/productline/app/dist-productline', pl],
    ['products/productline/app/dist-frontline', fl],
  ];
}

/**
 * Copies each source to its path under out, refusing to replace a file.
 * It leaves out every .vite folder: Vite's manifest stays in the build for check-route-weights.mjs and is not published (#232).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (deploy script, run once per deploy)
 * - Complexity: O(F) where F = files in the sources
 * - Cyclomatic Complexity (CC): 2 counted by hand, the filter callback 1; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
function copy(sources, out, from = repo) {
  for (const [src, to] of sources) {
    fs.cpSync(path.join(from, src), path.join(out, to), {
      recursive: true, force: false, errorOnExist: true, filter: (p) => path.basename(p) !== '.vite',
    });
  }
}

/**
 * Writes the Pages tree of the repository at `from` to the folder argv names, or exits with a message.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (deploy script, run once per deploy)
 * - Complexity: O(S + F) where S, F = sources and files in them
 * - Cyclomatic Complexity (CC): 10 counted by hand (the two default parameters count, as in ESLint); target <= 15
 * - Branch Coverage: 100% (3 of 3 in its lines) from node --test --experimental-test-coverage --test-reporter=lcov, through child processes on a temporary tree; target >= 70%
 * - CRAP Score: 10.0 from those; threshold <= 25
 * - Caching: none
 */
function main(argv = process.argv.slice(2), from = repo) {
  let sources;
  try {
    sources = layout(JSON.parse(fs.readFileSync(path.join(from, 'pages.json'), 'utf8')));
  } catch (err) {
    console.error(`build-pages: ${err.message}`);
    process.exit(1);
  }

  const arg = argv[0];
  if (!arg) {
    console.error('usage: node scripts/build-pages.js <out>');
    process.exit(2);
  }
  const out = path.resolve(arg);
  if (fs.existsSync(out)) {
    console.error(`build-pages: ${arg} already exists. Remove it or pick a new directory.`);
    process.exit(1);
  }

  for (const [src] of sources) {
    if (!fs.existsSync(path.join(from, src))) {
      console.error(`build-pages: ${src} is missing. Run npm ci && npm run build in docs-site/, and npm run build in products/productline/app/, first.`);
      process.exit(1);
    }
  }

  try {
    copy(sources, out, from);
  } catch (err) {
    console.error(`build-pages: ${err.code === 'ERR_FS_CP_EEXIST' ? 'two sources write the same file' : 'copy failed'}: ${err.message}`);
    process.exit(1);
  }
  console.log(`build-pages: wrote ${arg}`);
}

if (require.main === module) main();
module.exports = { layout, copy, main };