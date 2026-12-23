import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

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

// The eventline-axi 1.22.0 release bundle (eventline commit 182f928, products/eventline/site/eventline.js).
const RELEASE_SHA256 = '7ce2323e91094f0de5dff1b0971cb5d81d89bb5e3e072f760350d73bcc5130e8';
test('the vendored bundle is the pinned release build', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('../site/vendor/eventline.js', import.meta.url))).digest('hex'), RELEASE_SHA256);
});

for (const name of fs.readdirSync(new URL('./fixtures/', import.meta.url))) {
  test(`vendored eventline parses ${name} as the pinned package does`, () => {
    const text = fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
    assert.equal(plain(vendor.parse(text)), plain(parse(text)));
  });
}
