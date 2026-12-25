'use strict';

// Every TOON view eventline-axi prints is TOON a decoder reads: lists, tables and objects in TOON's shapes,
// and every string quoted and escaped when TOON would misread it. Checked on real output, with no TOON dependency.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { scalar } = require('../lib/output');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'bin', 'eventline-axi');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8' });

test('scalar quotes a string TOON would misread, escapes it the TOON way, and leaves the rest alone', () => {
  for (const s of ['', ' lead', 'trail ', 'true', 'False', 'null', '42', '-1.5', '1e3', '-x', 'a,b', 'k: v', 'a:b', 'say "hi"', 'back\\slash', '[x]', '{id}', 'a\nb', 'a\tb']) {
    assert.match(scalar(s), /^".*"$/s, s);
  }
  assert.equal(scalar('say "hi"'), '"say \\"hi\\""');
  assert.equal(scalar('a\\b\nc\rd\te'), '"a\\\\b\\nc\\rd\\te"');
  for (const s of ['Customer', 'every 1 hours', 'POST /carts', 'openInvoice()', 'v2', 'a-b']) assert.equal(scalar(s), s);
  assert.equal(scalar(3), '3');
  assert.equal(scalar(true), 'true');
  assert.equal(scalar(null), 'null');
});

// A bare token TOON reads as itself: no delimiter, colon, quote, backslash, bracket, brace, edge space or leading -, unless a number.
const BARE_OK = (t) => /^-?\d+(\.\d+)?$/.test(t) || !/^\s|\s$|^-|[,:"\\[\]{}]/.test(t);
const QUOTED_OK = (t) => /^"(?:[^"\\]|\\[\\"nrt])*"$/.test(t);
const tokenOk = (t) => (t.startsWith('"') ? QUOTED_OK(t) : BARE_OK(t));

// Split a row on the commas outside quotes.
function cells(row) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (q && c === '\\') { cur += c + row[++i]; continue; }
    if (c === '"') q = !q;
    if (c === ',' && !q) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  return [...out, cur];
}

const KEY = /^([A-Za-z_][\w.-]*)(?:\[(\d+)\](?:\{([^}]*)\})?)?:(?: (.*))?$/;

// The faults in one TOON text, as "line n: what"; an empty list means it reads as TOON.
function faults(text) {
  const found = [];
  const lines = text.split('\n');
  const keys = new Map(); // indent -> keys seen under the current parent
  const at = (n, what) => found.push(`line ${n + 1}: ${what}: ${lines[n]}`);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    const m = KEY.exec(line.trimStart());
    if (!m) { at(i, 'not a key, list item or row where one is expected'); continue; }
    for (const d of [...keys.keys()]) if (d > indent) keys.delete(d);
    const seen = keys.get(indent) || new Set();
    if (seen.has(m[1])) at(i, `repeated key ${m[1]}`);
    keys.set(indent, seen.add(m[1]));
    const [, , n, cols, value] = m;
    if (n === undefined) {
      if (value !== undefined && (value === '' || !tokenOk(value))) at(i, 'value TOON would misread');
      continue;
    }
    if (value !== undefined) { // key[N]: a,b
      const items = value === '' ? [] : cells(value);
      if (items.length !== Number(n)) at(i, `inline list of ${items.length}, header says ${n}`);
      if (!items.every((t) => t !== '' && tokenOk(t))) at(i, 'inline list item TOON would misread');
      continue;
    }
    const pad = ' '.repeat(indent + 2);
    for (let k = 0; k < Number(n); k++) {
      const j = ++i;
      const child = lines[j];
      if (child === undefined || !child.startsWith(pad) || child[pad.length] === ' ') { at(j - 1, `${k} of ${n} items`); break; }
      const body = child.slice(pad.length);
      if (cols !== undefined) { // a table row
        const cs = cells(body);
        if (cs.length !== cols.split(',').length) at(j, `${cs.length} cells for ${cols.split(',').length} columns`);
        if (!cs.every((t) => t === '' || tokenOk(t))) at(j, 'cell TOON would misread');
      } else if (!body.startsWith('- ') || !tokenOk(body.slice(2))) at(j, 'not a list item TOON reads');
    }
  }
  return found;
}

test('the checker itself refuses each fault eventline-axi used to print', () => {
  assert.deepEqual(faults('counts:\n  actors: 2\n\nhelp[1]:\n  - Run `x <file>` to look\n'), []);
  assert.equal(faults('counts[1]:\n  actors: 2\n').length, 1, '[N] header over key lines');
  assert.equal(faults('t[1]{a,b}:\n  "say ""hi""",1\n').length, 1, 'CSV quoting');
  assert.equal(faults('t[1]{a,b}:\n  region: eu,1\n').length, 1, 'unquoted colon');
  assert.equal(faults('s:\n  c: x\n  c: y\n').length, 1, 'repeated key');
  assert.deepEqual(faults('d:\n  x[2]: "event:a",b\n  y[0]:\n'), []);
});

// A model with every shape the views print: system lines, services, workers, tags, flows, scenarios, and strings with : , " and [.
const MODEL = `system Shop {
  external: stripe (payments), mailer
  data-classification: pii, pci
  constraint: carts expire after 30 days
  constraint: prices are in cents
}

actor Customer { auth: session, tier: pro }
service Billing { team: payments, critical, region: eu }
worker shipper { queue: orders }

event item-added { cartId } @tags(cart: cartId)

readmodel CartSummary(cartId: id) = [item-added*(cartId)] => { total: number }
  @trigger(type=ui, name="CartScreen", part="Cart summary", route="GET /carts/{id}")

Customer -> addItem(cartId: id)
  @trigger(type=ui, name="CartScreen", part="Add button", route="POST /carts/{id}/items")
  --[default]--> [item-added { cartId }]
  scenario "adds an item, \\"fast\\"" {
    when addItem(cartId: 1)
    then [item-added { cartId: 1 }]
  }

Customer -> checkout(cartId: id)
  from [CartSummary(cartId)]
  --[default]--> [order-placed { cartId }]

policy ShipOrder = order-placed { cartId } -> shipper -> ship(cartId)

flow Buy "Add, then check out" { addItem, checkout }
`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventline-toon-'));
const shop = path.join(dir, 'shop.dsl');
fs.writeFileSync(shop, MODEL);
const folder = path.join(dir, 'folder');
fs.mkdirSync(folder);
fs.writeFileSync(path.join(folder, 'a.dsl'), 'user -> go(id)\n  --[default]--> [went]\n');
fs.writeFileSync(path.join(folder, 'b.dsl'), 'user -> stop(id)\n  --[default]--> [stopped { id }]\n');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const LISTS = ['parse', 'actors', 'commands', 'events', 'readmodels', 'boundaries', 'policies', 'triggers', 'scenarios', 'validate'];
function views() {
  const models = [...fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => path.join('examples', f)), shop, folder];
  const out = [[], ['rules'], ['rules', '-p', 'eventmodeling']];
  for (const m of models) {
    out.push([m], ...LISTS.map((c) => [c, m]), ['validate', m, '-p', 'eventmodeling']);
    const j = JSON.parse(run('parse', m, '-f', 'json').stdout);
    for (const e of [j.events[0], j.commands[0], j.views[0]]) if (e) out.push(['deps', m, e.name]);
  }
  return out;
}

test('every TOON view on every example, a model with every shape and a folder reads as TOON', () => {
  const failures = [];
  for (const args of views()) {
    const r = run(...args);
    if (!r.stdout.trim()) { failures.push(`${args.join(' ')}: no output (${r.stderr.trim()})`); continue; }
    for (const f of faults(r.stdout)) failures.push(`${args.join(' ') || '(no file)'}: ${f}`);
  }
  assert.deepEqual(failures, []);
});

test('the views print TOON objects and lists: counts, system, help, deps', () => {
  const home = run(shop).stdout;
  assert.match(home, /\ncounts:\n  actors: 1\n  contexts: 0\n  services: 1\n/);
  assert.match(home, /\nsystem:\n  name: Shop\n  external: "stripe \(payments\), mailer"\n  data-classification: "pii, pci"\n  constraints\[2\]:\n    - carts expire after 30 days\n    - prices are in cents\n/);
  assert.match(home, /\nhelp\[6\]:\n  - Run `eventline-axi parse <file>` to inspect structure\n/);
  assert.match(run('deps', shop, 'checkout').stdout, /^deps:\n  entity: checkout\n  kind: command\n  context: \"\"\n  dependsOn\[1\]: "view:CartSummary"\n  dependedBy\[1\]: "event:order-placed"\n/);
  assert.match(run('deps', shop, 'nothing').stdout, /dependsOn\[0\]:\n  dependedBy\[0\]:\n/);
  assert.ok(run('actors', shop).stdout.includes('service,Billing,,,,,payments,,"critical: true, region: eu"\n'));
  assert.match(run('validate', folder).stdout, /,"a\.dsl:\d+"\n/);
});

test('the contexts table is valid TOON: the outside row, a description with a comma and a quote, several uses and an empty cell (#072)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-contexts-'));
  const file = path.join(dir, 'm.dsl');
  fs.writeFileSync(file, `context Catalog {
  description: What the shop sells
  u -> add(x)
    --[default]--> [added { x }]
}
context Prices {
  description: Say "how much", per item
  u -> price(x)
    --[default]--> [priced { x }]
}
context Stock {
  readmodel R(x) = [added*(x), priced*(x)] => { x }
}
u -> audit(x)
  --[default]--> [audited { x }]
`);
  const r = run('contexts', file);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `contexts[4]{name,role,description,commands,readmodels,events,uses,usedBy}:
  Catalog,core,What the shop sells,1,0,1,,Stock
  Prices,core,"Say \\"how much\\", per item",1,0,1,,Stock
  Stock,core,,0,1,0,"Catalog, Prices",
  (outside any context),,,1,0,1,,

`);
  assert.deepEqual(faults(r.stdout), []);
});
