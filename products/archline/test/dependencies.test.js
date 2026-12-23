// Constitution III and spec 003: every import follows the layer rules, and there are no cycles between files or folders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.relative(root, p).split(path.sep).join('/');
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return rel(p) === 'site/vendor' ? [] : walk(p);
  return /\.m?js$/.test(e.name) ? [p] : [];
});
const files = ['src', 'bin', 'site'].flatMap((d) => walk(path.join(root, d)));

// Layer of a file by folder (spec 003, Layer rules).
function layerOf(file) {
  const r = rel(file);
  if (r === 'src/index.js') return 'entry';
  const prefixes = [['src/domain/', 'domain'], ['src/features/', 'features'], ['src/adapters/', 'adapters'], ['bin/', 'bin'], ['site/', 'site']];
  return prefixes.find(([p]) => r.startsWith(p))?.[1] ?? null;
}
const ALLOWED = {
  domain: ['domain'], features: ['features', 'domain'], adapters: ['adapters', 'features', 'domain'],
  entry: ['entry', 'domain', 'features', 'adapters'], bin: ['entry'], site: ['entry'],
};
// The kernel package is pure (its own purity test), so the domain may use it (spec 009, ADR for the kernel in the domain).
const PACKAGES = { domain: [/^@productline\/kernel$/], bin: [/^node:/, /^eventline-axi$/] };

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
