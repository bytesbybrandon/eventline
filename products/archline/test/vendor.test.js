import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { sourceHash } from './support/source-hash.js';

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

// FR-020: in this workspace the exact pins resolve to links to the source on main, so the installed files must equal
// the files at tag eventline-axi@1.28.1 (sourceHash of a git archive of that tag).
const TAG_SOURCE_SHA256 = '244315848ce96ad8e308fcf57e80619b60e8452cd23f03d6e55b0289df31c0f9';
test('the installed eventline-axi and @productline/kernel are the eventline-axi@1.28.1 source', () => {
  const dirOf = (name, from) => path.dirname(createRequire(from).resolve(`${name}/package.json`));
  const eventlineDir = dirOf('eventline-axi', import.meta.url);
  assert.equal(sourceHash(eventlineDir, dirOf('@productline/kernel', path.join(eventlineDir, 'package.json'))), TAG_SOURCE_SHA256);
});

for (const name of fs.readdirSync(new URL('./fixtures/', import.meta.url))) {
  test(`vendored eventline parses ${name} as the pinned package does`, () => {
    const text = fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
    assert.equal(plain(vendor.parse(text)), plain(parse(text)));
  });
}
