import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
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

for (const name of fs.readdirSync(new URL('./fixtures/', import.meta.url))) {
  test(`vendored eventline parses ${name} as the pinned package does`, () => {
    const text = fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
    assert.equal(plain(vendor.parse(text)), plain(parse(text)));
  });
}
