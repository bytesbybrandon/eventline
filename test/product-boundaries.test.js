// Products and packages share code only through package names: no file reaches into another package by path,
// and the kernel imports no product (archline ADR-0011; the shared architecture guide's package boundary rule).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const packages = ['products', 'packages'].flatMap((d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(root, d, e.name)));
const names = new Map(packages.map((p) => [JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8')).name, p]));
// Built bundles and vendored copies are generated from another package's source, not imports.
const SKIP = new Set(['node_modules', 'vendor']);
const GENERATED = /site[\\/](eventline|diagrams)\.js$/;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(p);
  return /\.(m?js|cjs)$/.test(e.name) && !GENERATED.test(p) ? [p] : [];
});
const specsOf = (text) => [
  ...text.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g),
].map((m) => m[1]);

test('no package reaches into another package by path, and the kernel imports no product', () => {
  const problems = [];
  for (const pkg of packages) {
    for (const file of walk(pkg)) {
      for (const spec of specsOf(fs.readFileSync(file, 'utf8'))) {
        const rel = path.relative(root, file).split(path.sep).join('/');
        if (spec.startsWith('.')) {
          // Repository files (pages.json, scripts) are shared configuration; only another package's files are off limits.
          const target = path.resolve(path.dirname(file), spec);
          const owner = packages.find((p) => target === p || target.startsWith(p + path.sep));
          if (owner && owner !== pkg) problems.push(`${rel} imports ${spec}, inside ${path.relative(root, owner).split(path.sep).join('/')}`);
        } else if (path.basename(path.dirname(pkg)) === 'packages') {
          const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
          const other = names.get(name);
          if (other && path.basename(path.dirname(other)) === 'products') problems.push(`${rel} imports the product ${name}`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});
