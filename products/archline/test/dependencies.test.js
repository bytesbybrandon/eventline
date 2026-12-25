// Constitution III and spec 003: every import follows the layer rules, and there are no cycles between files or folders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.relative(root, p).split(path.sep).join('/');
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return walk(p);
  return /\.m?js$/.test(e.name) ? [p] : [];
});
const files = ['src', 'bin'].flatMap((d) => walk(path.join(root, d)));

// Layer of a file by folder (spec 003, Layer rules).
function layerOf(file) {
  const r = rel(file);
  if (r === 'src/index.js') return 'entry';
  const prefixes = [['src/domain/', 'domain'], ['src/features/', 'features'], ['src/adapters/', 'adapters'], ['bin/', 'bin']];
  return prefixes.find(([p]) => r.startsWith(p))?.[1] ?? null;
}
const ALLOWED = {
  domain: ['domain'], features: ['features', 'domain'], adapters: ['adapters', 'features', 'domain'],
  entry: ['entry', 'domain', 'features', 'adapters'], bin: ['entry', 'bin'],
};
// The kernel package is pure (its own purity test), so the domain may use it (spec 009, ADR for the kernel in the domain).
const PACKAGES = { domain: [/^@productline\/kernel$/], bin: [/^node:/, /^eventline-axi\/parser$/, /^eventline-axi\/node$/] };

const specsOf = (text) => [
  ...text.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/createRequire\([^)]*\)\(['"]([^'"]+)['"]\)/g),
].map((m) => m[1]);
const imports = new Map(files.map((f) => [f, specsOf(fs.readFileSync(f, 'utf8'))]));
const resolved = (f, s) => path.resolve(path.dirname(f), s);

test('every file is in a known layer', () => {
  assert.deepEqual(files.filter((f) => !layerOf(f)).map(rel), []);
});

test('every import follows the layer rules', () => {
  const problems = [];
  for (const [f, specs] of imports) {
    const from = layerOf(f);
    if (!from) continue; // reported by the layer test
    for (const s of specs) {
      if (!s.startsWith('.')) {
        if (!(PACKAGES[from] || []).some((re) => re.test(s))) problems.push(`${rel(f)} imports ${s}: the ${from} layer may not import packages`);
        continue;
      }
      const to = layerOf(resolved(f, s));
      if (!ALLOWED[from]?.includes(to)) problems.push(`${rel(f)} imports ${rel(resolved(f, s))}: the ${from} layer may import only ${ALLOWED[from]?.join(', ') || 'nothing in src/'}`);
    }
  }
  assert.deepEqual(problems, []);
});

function cycles(nodes, next) {
  const found = [];
  const state = new Map();
  const stack = [];
  const visit = (n) => {
    state.set(n, 'open'); stack.push(n);
    for (const m of next(n)) {
      if (state.get(m) === 'open') found.push([...stack.slice(stack.indexOf(m)), m]);
      else if (!state.has(m)) visit(m);
    }
    stack.pop(); state.set(n, 'done');
  };
  for (const n of nodes) if (!state.has(n)) visit(n);
  return found;
}
const edges = new Map(files.map((f) => [f, imports.get(f).filter((s) => s.startsWith('.')).map((s) => resolved(f, s))]));

test('no import cycle between files', () => {
  assert.deepEqual(cycles(files, (f) => edges.get(f) || []).map((c) => c.map(rel).join(' -> ')), []);
});

// Folders directly under src/ (so src/domain/arch counts as src/domain) must not import each other in a loop.
const folderOf = (f) => { const parts = rel(f).split('/'); return parts[0] === 'src' && parts.length > 2 ? `src/${parts[1]}` : null; };
test('no import cycle between folders', () => {
  const graph = new Map();
  for (const [f, targets] of edges) {
    const a = folderOf(f);
    if (!a) continue;
    for (const t of targets) { const b = folderOf(t); if (b && b !== a) graph.set(a, new Set([...(graph.get(a) || []), b])); }
  }
  assert.deepEqual(cycles([...graph.keys()], (n) => [...(graph.get(n) || [])]).map((c) => c.join(' -> ')), []);
});

// Spec 010 FR-003 and SC-005: the app reaches the engine only through the package name, and no import leaves app/.
// The app moved to products/productline/app (spec 071), where it builds archline's app and productline's.
const appRoot = path.join(root, '..', 'productline', 'app');
const appSrc = path.join(appRoot, 'src');
const walkApp = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walkApp(p) : /\.tsx?$/.test(e.name) ? [p] : [];
});
// A specifier with its ?raw or other query dropped, resolved from the file it is in; null for a package.
function appTarget(file, spec) {
  const s = spec.replace(/\?.*$/, '');
  if (s.startsWith('@/')) return path.join(appSrc, s.slice(2));
  return s.startsWith('.') ? path.resolve(path.dirname(file), s) : null;
}
function appProblems(file, specs) {
  return specs.flatMap((spec) => {
    if (/^archline-axi\//.test(spec)) return [`${rel(file)} imports ${spec}: import the package name archline-axi only`];
    const target = appTarget(file, spec);
    return target && path.relative(appRoot, target).startsWith('..') ? [`${rel(file)} imports ${spec}, outside app/`] : [];
  });
}

test('spec 010 FR-003 and spec 013 FR-004: no app file imports an engine file by path or an archline-axi subpath', () => {
  const appFiles = walkApp(appSrc);
  assert.ok(appFiles.length > 0, 'no .ts or .tsx file under app/src');
  // The app also loads screens with import(), as React's lazy does.
  const appSpecs = (text) => [...specsOf(text), ...[...text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1])];
  assert.deepEqual(appFiles.flatMap((f) => appProblems(f, appSpecs(fs.readFileSync(f, 'utf8')))), []);
});

test('spec 010 SC-005: the app check catches a path out of app/, an archline-axi subpath and an alias out of src/', () => {
  const f = path.join(appSrc, 'lib', 'x.ts');
  assert.equal(appProblems(f, ['../../../src/index.js', 'archline-axi/src/index.js', '@/../../src/index.js']).length, 3);
  assert.deepEqual(appProblems(f, ['archline-axi', '@/lib/utils', './y', '@/examples/a.dsl?raw', 'react']), []);
});

test('spec 010 FR-006: the app pins eventline-axi exactly as archline does', () => {
  const pin = (p) => JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8')).dependencies?.['eventline-axi'];
  assert.ok(pin(root));
  assert.equal(pin(appRoot), pin(root));
});

// #282: eventline-axi exports its parser alone, so the app loads it without the rules and the diagram; the CLI also reads files through eventline-axi/node (spec 013).
test('#282: the app imports eventline only through eventline-axi/parser, the CLI through /parser and /node, and neither imports the bare package', () => {
  assert.equal(typeof createRequire(path.join(appRoot, 'package.json'))('eventline-axi/parser').parse, 'function');
  // frontline's adapter runs eventline's check, which only the bare package exports; archline's build refuses it (spec 075 FR-007).
  const frontline = path.join(appSrc, 'lib', 'frontline.ts');
  const bare = [...walkApp(appSrc).filter((f) => f !== frontline), ...files].filter((f) => specsOf(fs.readFileSync(f, 'utf8')).includes('eventline-axi'));
  assert.deepEqual(bare.map(rel), []);
});

test('spec 010 FR-018: the app job runs in the Playwright image of the lockfile', () => {
  const repo = path.resolve(root, '..', '..');
  const lock = JSON.parse(fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8'));
  const version = lock.packages['node_modules/@playwright/test'].version;
  const ci = fs.readFileSync(path.join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, new RegExp(`image: mcr\\.microsoft\\.com/playwright:v${version.replace(/\./g, '\\.')}-noble`));
});
