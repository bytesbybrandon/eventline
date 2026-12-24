'use strict';

/* Assembles what GitHub Pages serves at `site` from pages.json: the products page on top,
 * products/eventline/site/ in the folder `root` names below `site`, the built docs site under its docs/,
 * and archline's built app in the folder `archline` names below `site`.
 * Usage: node scripts/build-pages.js <out>, after `npm run build` in docs-site/ and products/archline/app/.
 * pages.yml deploys the tree and ci.yml stages the same tree for the disclosure and accessibility checks.
 * It fails when <out> already exists or when two sources would write the same file, so nothing is silently replaced.
 * It uses only Node built-ins, because pages.yml does not install the root dependencies.
 */
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');

// [source, path under <out>], copied in order. Throws when `root` or `archline` is not a folder below `site`.
function layout({ site, root, archline }) {
  const folder = (key, p) => {
    if (!site.endsWith('/') || !p.endsWith('/') || !p.startsWith(site) || p === site) {
      throw new Error(`pages.json ${key} ${p} must be a folder below site ${site}`);
    }
    return p.slice(site.length, -1);
  };
  const dir = folder('root', root);
  const app = folder('archline', archline);
  if (app === dir) throw new Error(`pages.json archline ${archline} must not be the same folder as root`);
  return [
    ['pages', '.'],
    ['products/eventline/site', dir],
    ['docs-site/dist', `${dir}/docs`],
    ['products/archline/app/dist', app],
  ];
}

// Copies each source to its path under out, refusing to replace a file.
function copy(sources, out, from = repo) {
  for (const [src, to] of sources) {
    fs.cpSync(path.join(from, src), path.join(out, to), { recursive: true, force: false, errorOnExist: true });
  }
}

function main() {
  let sources;
  try {
    sources = layout(require('../pages.json'));
  } catch (err) {
    console.error(`build-pages: ${err.message}`);
    process.exit(1);
  }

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

  for (const [from] of sources) {
    if (!fs.existsSync(path.join(repo, from))) {
      console.error(`build-pages: ${from} is missing. Run npm ci && npm run build in docs-site/, and npm run build in products/archline/app/, first.`);
      process.exit(1);
    }
  }

  try {
    copy(sources, out);
  } catch (err) {
    console.error(`build-pages: ${err.code === 'ERR_FS_CP_EEXIST' ? 'two sources write the same file' : 'copy failed'}: ${err.message}`);
    process.exit(1);
  }
  console.log(`build-pages: wrote ${arg}`);
}

if (require.main === module) main();
module.exports = { layout, copy };