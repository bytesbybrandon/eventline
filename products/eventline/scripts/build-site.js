'use strict';

/* Rebuilds the parts of site/ that come from the model, so the page never drifts from the DSL:
 *   site/twitter-pure.dsl          the file the page tells visitors to download
 *   site/assets/eventmodel.svg     the Event Modeling board, derived by eventline itself
 *   site/examples/*.dsl            the models the playground starts from
 *   site/eventline.js              lib/index.js bundled for the browser and minified with terser, so the playground runs the real parser;
 *                                  its rule catalogue leaves out each rule's why, fix and example, which only docs/RULES.md and the CLI show (#213)
 *   site/format.js                 lib/format.js alone, for the modeling app, using the parser in site/eventline.js (#30)
 *   site/diagrams.js               every diagram but the board, loaded by the page when first needed, using the modules site/eventline.js shares (#196)
 *   site/playground.js             only its HEAD line, the keyword pattern, so keywords color before the bundle loads
 */
const fs = require('fs');
const path = require('path');

const { parse } = require('../lib/parser');
const { render } = require('../lib/diagram');
const { declarationPattern } = require('../lib/keywords');

const root = path.join(__dirname, '..');
const BANNER = '/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */';
const FORMAT_BANNER = '/* eventline format, bundled from lib/format.js by scripts/build-site.js; needs eventline.js loaded first. Do not edit. */';
const DIAGRAMS_BANNER = '/* eventline diagrams, bundled from lib/diagram/ by scripts/build-site.js; needs eventline.js loaded first. Do not edit. */';
// quote_style 3 keeps each string's own quotes and keep_classnames keeps ParseError's name, so the bundle reads like lib/.
const MINIFY = { compress: true, mangle: true, keep_classnames: true, format: { preamble: BANNER, quote_style: 3, comments: false } };


/* Modules the browser gets as a stub: check() reaches lib/rules/extensions.js only when extensions are given,
 * and the kernel's registry and carrier behind it stay out of the bundle (#157). */
const STUBS = new Map([[path.join(root, 'lib', 'rules', 'extensions.js'), "module.exports = { run() { throw new Error('Extensions are not loaded in the browser'); } };"]]);

const lib = (p) => path.join(root, 'lib', ...p.split('/'));

/* Every file main() writes in site/, relative to site/: main() writes only through out(), and the dev server's
 * live reload plugin reads OUTPUTS to tell the build's own writes from a contributor's edits (spec 066). */
const EXAMPLES = ['rate-limiter', 'payment-webhook', 'billing', 'twitter-pure'];
const OUT = { dsl: 'twitter-pure.dsl', board: 'assets/eventmodel.svg', main: 'eventline.js', format: 'format.js', diagrams: 'diagrams.js', playground: 'playground.js' };
const example = (name) => `examples/${name}.dsl`;
const OUTPUTS = [OUT.dsl, OUT.board, ...EXAMPLES.map(example), OUT.main, OUT.format, OUT.diagrams, OUT.playground];
const out = (p) => path.join(root, 'site', ...p.split('/'));
const rel = (file) => path.relative(root, file).split(path.sep).join('/');

/* The diagrams site/diagrams.js holds (#196). site/eventline.js gets a stub for each module that forwards to
 * window.eventlineDiagrams once that has loaded and, before, throws NOT_LOADED; the page loads the file and draws again. */
const SPLIT = new Map([
  [lib('diagram/system.js'), ['BUILDERS', 'context', 'contextMap', 'short', 'subtitle']],
  [lib('diagram/graph.js'), ['renderGraph']],
  [lib('diagram/export.js'), ['toMermaid', 'toDot']],
]);
const KIND_NAMES = ['context', 'contextmap', 'flow'];
/* The modules both files need, bundled once in site/eventline.js and published on window.eventline.modules. */
const SHARED = ['summary.js', 'keywords.js', 'flows.js', 'diagram/svg.js', 'diagram/geometry.js'].map(lib);
const LOADED = "function loaded() { var d = window.eventlineDiagrams; if (d) return d; var e = new Error('The diagram file has not loaded yet.'); e.code = 'NOT_LOADED'; throw e; }";
const forward = (name) => `function () { return loaded().${name}.apply(null, arguments); }`;
function splitStub(names) {
  const out = names.filter((n) => n !== 'BUILDERS').map((n) => `${n}: ${forward(n)}`);
  // BUILDERS is a table of kinds, so each kind gets its own forwarder.
  if (names.includes('BUILDERS')) out.unshift(`BUILDERS: { ${KIND_NAMES.map((k) => `${k}: function (model) { return loaded().BUILDERS.${k}(model); }`).join(', ')} }`);
  return `${LOADED}\nmodule.exports = { ${out.join(', ')} };`;
}

/* A dependency-free CommonJS bundler. lib/ is pure (no I/O), so a module table and a require shim are enough.
 * It follows relative requires and @productline/kernel subpaths, the only package lib/ may reach.
 * `externals` replaces whole modules for this bundle only, unlike STUBS, which every bundle gets.
 * `share` publishes modules of this bundle on window.<global>.modules by path, for another bundle's externals (#196).
 * Returns the code with the paths it bundled from disk and the paths a stub or an external replaced. */
function bundle(entry, global = 'eventline', externals = new Map(), share = []) {
  const ids = new Map();
  const bodies = [];
  const bundled = [];
  const external = [];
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
    const swapped = externals.get(file) || STUBS.get(file);
    (swapped ? external : bundled).push(rel(file));
    const src = (swapped || fs.readFileSync(file, 'utf8')).replace(/require\((['"])(\.[^'"]+|@productline\/kernel(?:\/[^'"]+)?)\1\)/g, (_, _q, spec) => `__r(${visit(resolve(file, spec))})`);
    bodies[id] = `function (module, exports, __r) {\n${src}\n}`;
    return id;
  };
  visit(entry);
  for (const f of share) if (!bundled.includes(rel(f))) throw new Error(`cannot share ${rel(f)}: ${rel(entry)} does not bundle it`);
  const modules = share.length ? `window.${global}.modules = { ${share.map((f) => `${JSON.stringify(rel(f))}: __r(${ids.get(f)})`).join(', ')} };\n` : '';
  const code = `(function () {\n'use strict';\nvar defs = [\n${bodies.join(',\n')}\n];\nvar cache = [];\nfunction __r(i) {\n  if (cache[i]) return cache[i].exports;\n  var m = cache[i] = { exports: {} };\n  defs[i].call(m.exports, m, m.exports, __r);\n  return m.exports;\n}\nwindow.${global} = __r(0);\n${modules}})();\n`;
  return { code, bundled, external };
}

/* The rule catalogue site/eventline.js holds (#213): every export of lib/rules/catalogue.js, with each rule's why, fix and example
 * left out, since only docs/RULES.md and the CLI show them; the playground's "why" links to the docs site. Generated from the real
 * catalogue on every build, so the text is still written in one place. */
const TEXT = ['why', 'fix', 'example'];
function browserCatalogue() {
  const { RULES, CATEGORIES, PROFILES, PROFILE_DEFS } = require('../lib/rules/catalogue');
  const rules = RULES.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !TEXT.includes(k))));
  return `var c = ${JSON.stringify({ RULES: rules, CATEGORIES, PROFILES, PROFILE_DEFS })};\nc.BY_ID = new Map(c.RULES.map(function (r) { return [r.id, r]; }));\nmodule.exports = c;`;
}

/* The three bundles: what each holds, and what it takes from site/eventline.js. */
function bundles() {
  const shared = (exportsOf) => new Map(SHARED.map((f) => [f, `module.exports = ${exportsOf(f)};`]));
  return {
    main: bundle(lib('index.js'), 'eventline', new Map([...[...SPLIT].map(([f, names]) => [f, splitStub(names)]), [lib('rules/catalogue.js'), browserCatalogue()]]), SHARED),
    // The formatter alone (#30): the app loads it after eventline.js, whose parse and blockComments it uses instead of a second parser.
    format: bundle(lib('format.js'), 'eventlineFormat', new Map([[lib('parser.js'), 'module.exports = window.eventline;'], [lib('comments.js'), 'module.exports = window.eventline;']])),
    diagrams: bundle(path.join(__dirname, 'diagrams-entry.js'), 'eventlineDiagrams', shared((f) => `window.eventline.modules[${JSON.stringify(rel(f))}]`)),
  };
}

async function main() {
  let minify;
  try {
    ({ minify } = require('terser'));
  } catch {
    console.error('build-site: terser is not installed. It is a dev dependency of the site build: run npm ci.');
    process.exit(1);
  }
  const src = path.join(root, 'examples', 'twitter-pure.dsl');
  const text = fs.readFileSync(src, 'utf8');
  const model = parse(text);

  fs.copyFileSync(src, out(OUT.dsl));
  fs.mkdirSync(path.dirname(out(OUT.board)), { recursive: true });
  fs.writeFileSync(out(OUT.board), render(model, 'eventmodel', 'svg', 'dark'));
  fs.mkdirSync(path.dirname(out(example(EXAMPLES[0]))), { recursive: true });
  for (const f of EXAMPLES) fs.copyFileSync(path.join(root, 'examples', `${f}.dsl`), out(example(f)));
  const b = bundles();
  const withBanner = (preamble) => ({ ...MINIFY, format: { ...MINIFY.format, preamble } });
  for (const [name, preamble] of [['main', BANNER], ['format', FORMAT_BANNER], ['diagrams', DIAGRAMS_BANNER]]) b[name].min = (await minify(b[name].code, withBanner(preamble))).code;
  fs.writeFileSync(out(OUT.main), `${b.main.min}\n`);
  fs.writeFileSync(out(OUT.format), `${b.format.min}\n`);
  fs.writeFileSync(out(OUT.diagrams), `${b.diagrams.min}\n`);
  // RegExp's own source already escapes '/' and line terminators, so it is safe inside a regex literal.
  const head = `const HEAD = /${new RegExp(declarationPattern()).source}/;`;
  fs.writeFileSync(out(OUT.playground), fs.readFileSync(out(OUT.playground), 'utf8').replace(/const HEAD = \/.*\/;/, () => head));
  console.log('site: twitter-pure.dsl, assets/eventmodel.svg, eventline.js, format.js and diagrams.js rebuilt');
}

module.exports = { bundles, SHARED, SPLIT, OUTPUTS };

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
