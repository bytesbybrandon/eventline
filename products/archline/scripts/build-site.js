// Bundles @productline/kernel for the site (spec 009 FR-023), the way products/eventline/scripts/build-site.js bundles
// lib/: a module table and a require shim, following relative requires and kernel subpaths. The kernel is pure CommonJS,
// so that is enough. The bundle is not minified, so archline needs no dev dependency, and it is built from archline's
// installed registry copy of the kernel; test/vendor.test.js checks that a fresh build equals the committed file.
// Run: node scripts/build-site.js
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const KERNEL_BUNDLE = path.join(ROOT, 'site', 'vendor', 'kernel.js');

/**
 * The kernel bundle as an ES module whose default export is the package's module.exports.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (a build step, < 1 s)
 * - Complexity: O(kernel source size)
 * - Cyclomatic Complexity (CC): 6 counted by hand; target <= 15
 * - Branch Coverage: measured by `npm run measure`; target >= 70%
 * - CRAP Score: measured by `npm run measure`; threshold <= 25
 * - Caching: none
 */
export function kernelBundle(req = createRequire(path.join(ROOT, 'package.json'))) {
  const entry = fs.realpathSync(req.resolve('@productline/kernel'));
  const { version } = req('@productline/kernel/package.json');
  const pkg = path.dirname(entry);
  const ids = new Map();
  const bodies = [];
  const resolve = (from, spec) => {
    if (!spec.startsWith('.')) return fs.realpathSync(req.resolve(spec));
    const base = path.resolve(path.dirname(from), spec);
    const file = [base, `${base}.js`, path.join(base, 'index.js')].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (!file) throw new Error(`cannot resolve ${spec} from ${from}`);
    return file;
  };
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = ids.size;
    ids.set(file, id);
    const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/require\((['"])(\.[^'"]+|@productline\/kernel(?:\/[^'"]+)?)\1\)/g, (_, _q, spec) => `__r(${visit(resolve(file, spec))})`);
    bodies[id] = `// ${path.relative(pkg, file).split(path.sep).join('/')}\nfunction (module, exports, __r) {\n${src}\n}`;
    return id;
  };
  visit(entry);
  return `/* @productline/kernel ${version}, bundled by scripts/build-site.js from the installed registry release. Do not edit. */\nvar defs = [\n${bodies.join(',\n')}\n];\nvar cache = [];\nfunction __r(i) {\n  if (cache[i]) return cache[i].exports;\n  var m = cache[i] = { exports: {} };\n  defs[i].call(m.exports, m, m.exports, __r);\n  return m.exports;\n}\nexport default __r(0);\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(KERNEL_BUNDLE, kernelBundle());
  console.log(`wrote ${path.relative(ROOT, KERNEL_BUNDLE)}`);
}
