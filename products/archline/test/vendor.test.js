import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// The browser loads site/vendor/eventline.js; it must parse models exactly as the pinned eventline-axi does.
const { parse } = createRequire(import.meta.url)('eventline-axi');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('../site/vendor/eventline.js', import.meta.url), 'utf8'), sandbox);
const vendor = sandbox.window.eventline;
// Maps and Sets cross the vm realm, so compare a plain serialization of the whole model.
const plain = (model) => JSON.stringify(model, (k, v) => {
  const tag = Object.prototype.toString.call(v);
  return tag === '[object Map]' || tag === '[object Set]' ? [...v] : v;
});

// The eventline-axi 1.28.1 release bundle (tag eventline-axi@1.28.1, commit 2c7d0ae, products/eventline/site/eventline.js).
const RELEASE_SHA256 = '6a21faccedf91544bc85909b2c2eb47692ccd6ccfe4f9b9addad9d5302e3ffe5';
test('the vendored bundle is the pinned release build', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('../site/vendor/eventline.js', import.meta.url))).digest('hex'), RELEASE_SHA256);
});

// FR-020: archline runs the published releases, installed from their registry tarballs even inside this workspace,
// so changes to products/eventline or packages/kernel on main never reach archline's tests.
const PINS = { 'eventline-axi': '1.28.1', '@productline/kernel': '0.1.2' };
const { dependencies } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(fs.readFileSync(new URL('../../../package-lock.json', import.meta.url), 'utf8'));
const ownModules = fileURLToPath(new URL('../node_modules/', import.meta.url));
for (const [name, version] of Object.entries(PINS)) {
  test(`${name} is installed from the ${version} registry tarball`, () => {
    const tarball = `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${version}.tgz`;
    assert.equal(dependencies[name], tarball);
    const entry = lock.packages[`products/archline/node_modules/${name}`];
    assert.deepEqual([entry?.version, entry?.resolved, /^sha512-/.test(entry?.integrity)], [version, tarball, true]);
    const installed = fs.realpathSync(createRequire(import.meta.url).resolve(`${name}/package.json`));
    assert.equal(path.relative(ownModules, installed).startsWith('..'), false, `${installed} is not archline's own copy`);
    assert.equal(JSON.parse(fs.readFileSync(installed, 'utf8')).version, version);
  });
}

// FR-023: the site's kernel bundle is a fresh build of the installed release, and it exports what the package does.
test('the vendored kernel bundle is a fresh build of the installed release', async () => {
  const { kernelBundle, KERNEL_BUNDLE } = await import('../scripts/build-site.js');
  assert.equal(fs.readFileSync(KERNEL_BUNDLE, 'utf8'), kernelBundle());
  const bundled = (await import('../site/vendor/kernel.js')).default;
  const real = createRequire(import.meta.url)('@productline/kernel');
  assert.deepEqual(Object.keys(bundled), Object.keys(real));
  assert.equal(typeof bundled.defineExtension, 'function');
});

for (const name of fs.readdirSync(new URL('./fixtures/', import.meta.url))) {
  test(`vendored eventline parses ${name} as the pinned package does`, () => {
    const text = fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
    assert.equal(plain(vendor.parse(text)), plain(parse(text)));
  });
}
