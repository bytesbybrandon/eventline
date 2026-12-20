'use strict';

/* Rebuilds the parts of site/ that come from the model, so the page never drifts from the DSL:
 *   site/twitter-pure.dsl          the file the page tells visitors to download
 *   site/assets/eventmodel.svg     the Event Modeling board, derived by eventline itself
 *   site/examples/*.dsl            the models the playground starts from
 *   site/eventline.js              lib/index.js bundled for the browser and minified with terser, so the playground runs the real parser
 *   site/format.js                 lib/format.js alone, for the modeling app, using the parser in site/eventline.js (#30)
 *   site/playground.js             only its HEAD line, the keyword pattern, so keywords color before the bundle loads
 */
const fs = require('fs');
const path = require('path');

let minify;
try {
  ({ minify } = require('terser'));
} catch {
  console.error('build-site: terser is not installed. It is a dev dependency of the site build: run npm ci.');
  process.exit(1);
}
const { parse } = require('../lib/parser');
const { render } = require('../lib/diagram');
const { declarationPattern } = require('../lib/keywords');

const root = path.join(__dirname, '..');
const BANNER = '/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */';
const FORMAT_BANNER = '/* eventline format, bundled from lib/format.js by scripts/build-site.js; needs eventline.js loaded first. Do not edit. */';
// quote_style 3 keeps each string's own quotes and keep_classnames keeps ParseError's name, so the bundle reads like lib/.
const MINIFY = { compress: true, mangle: true, keep_classnames: true, format: { preamble: BANNER, quote_style: 3, comments: false } };


/* Modules the browser gets as a stub: check() reaches lib/rules/extensions.js only when extensions are given,
 * and the kernel's registry and carrier behind it stay out of the bundle (#157). */
const STUBS = new Map([[path.join(root, 'lib', 'rules', 'extensions.js'), "module.exports = { run() { throw new Error('Extensions are not loaded in the browser'); } };"]]);

/* A dependency-free CommonJS bundler. lib/ is pure (no I/O), so a module table and a require shim are enough.
 * It follows relative requires and @productline/kernel subpaths, the only package lib/ may reach.
 * `externals` replaces whole modules for this bundle only, unlike STUBS, which every bundle gets. */
function bundle(entry, global = 'eventline', externals = new Map()) {
  const ids = new Map();
  const bodies = [];
  const resolve = (from, spec) => {
    // The kernel is a workspace package: Node's resolution follows its exports map, and realpath keeps one id per file.
    if (!spec.startsWith('.')) return fs.realpathSync(require.resolve(spec, { paths: [path.dirname(from)] }));
    const base = path.resolve(path.dirname(from), spec);
    for (const c of [base, `${base}.js`, path.join(base, 'index.js')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    throw new Error(`cannot resolve ${spec} from ${from}`);
  };
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = ids.size;
    ids.set(file, id);
    bodies[id] = null;
    const src = (externals.get(file) || STUBS.get(file) || fs.readFileSync(file, 'utf8')).replace(/require\((['"])(\.[^'"]+|@productline\/kernel(?:\/[^'"]+)?)\1\)/g, (_, _q, spec) => `__r(${visit(resolve(file, spec))})`);
    bodies[id] = `function (module, exports, __r) {\n${src}\n}`;
    return id;
  };
  visit(entry);
  return `(function () {\n'use strict';\nvar defs = [\n${bodies.join(',\n')}\n];\nvar cache = [];\nfunction __r(i) {\n  if (cache[i]) return cache[i].exports;\n  var m = cache[i] = { exports: {} };\n  defs[i].call(m.exports, m, m.exports, __r);\n  return m.exports;\n}\nwindow.${global} = __r(0);\n})();\n`;
}

async function main() {
  const src = path.join(root, 'examples', 'twitter-pure.dsl');
  const text = fs.readFileSync(src, 'utf8');
  const model = parse(text);

  fs.copyFileSync(src, path.join(root, 'site', 'twitter-pure.dsl'));
  fs.mkdirSync(path.join(root, 'site', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(root, 'site', 'assets', 'eventmodel.svg'), render(model, 'eventmodel', 'svg', 'dark'));
  fs.mkdirSync(path.join(root, 'site', 'examples'), { recursive: true });
  for (const f of ['rate-limiter', 'payment-webhook', 'billing', 'twitter-pure']) fs.copyFileSync(path.join(root, 'examples', `${f}.dsl`), path.join(root, 'site', 'examples', `${f}.dsl`));
  const { code } = await minify(bundle(path.join(root, 'lib', 'index.js')), MINIFY);
  fs.writeFileSync(path.join(root, 'site', 'eventline.js'), `${code}\n`);
  // The formatter alone (#30): the app loads it after eventline.js, whose parse and blockComments it uses instead of a second parser.
  const shared = 'module.exports = window.eventline;';
  const externals = new Map([[path.join(root, 'lib', 'parser.js'), shared], [path.join(root, 'lib', 'comments.js'), shared]]);
  const fmt = await minify(bundle(path.join(root, 'lib', 'format.js'), 'eventlineFormat', externals), { ...MINIFY, format: { ...MINIFY.format, preamble: FORMAT_BANNER } });
  fs.writeFileSync(path.join(root, 'site', 'format.js'), `${fmt.code}\n`);
  // RegExp's own source already escapes '/' and line terminators, so it is safe inside a regex literal.
  const pg = path.join(root, 'site', 'playground.js');
  const head = `const HEAD = /${new RegExp(declarationPattern()).source}/;`;
  fs.writeFileSync(pg, fs.readFileSync(pg, 'utf8').replace(/const HEAD = \/.*\/;/, () => head));
  console.log('site: twitter-pure.dsl, assets/eventmodel.svg, eventline.js and format.js rebuilt');
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
