'use strict';

/* #51: names scoped to their context. specs/056-context-names. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, check, render } = require('../lib');
const Model = require('../lib/model');
const { buildBoard, needsImpliedReadModel, originalId } = require('../lib/diagram/board');
const { readonly } = require(path.join(path.dirname(require.resolve('@productline/kernel')), 'lib', 'readonly.js'));

const root = path.join(__dirname, '..');
const BIN = path.join(root, 'bin', 'eventline-axi');
const cli = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });
const tmp = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-names-'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
};

/* The issue's model: two contexts each define ShortUrls; navigateTo reads ShortUrls as written. */
const SHORT = (read = 'ShortUrls', at = 'Navigation') => `actor ShortUrlUser
actor Admin
context Management {
  readmodel ShortUrls(slug) = [url-created*(slug)] => { slug, target }
  Admin -> createUrl(slug, target)
    --[default]--> [url-created { slug, target }]
}
context Navigation {
  readmodel ShortUrls(slug) = [url-visited*(slug)] => { slug, target }
}
${at ? `context ${at} {\n` : ''}  ShortUrlUser -> navigateTo(slug) from [${read}(slug)]
    --[default]--> [url-visited { slug }]
${at ? '}\n' : ''}`;
const findings = (text, rule, profile) => check(parse(text), profile ? { profile } : {}).filter((f) => f.rule === rule).map((f) => f.message);
const board = (text) => buildBoard(parse(text));
const ids = (b) => b.nodes.map((n) => n.id);
const reads = (b) => [...new Set(b.edges.filter((e) => e.kind === 'reads').map((e) => `${originalId(e.from)}>${originalId(e.to)}`))];

test('US1: two read models of one name in two contexts are two boxes with qualified ids and labels, and a bare read means its own context', () => {
  const m = parse(SHORT());
  assert.equal(m.views.length, 2);
  assert.equal(m.commands.find((c) => c.name === 'navigateTo').from[0].target.context, 'Navigation');
  const b = board(SHORT());
  assert.ok(ids(b).includes('view:Management.ShortUrls') && ids(b).includes('view:Navigation.ShortUrls'));
  assert.deepEqual(b.nodes.filter((n) => n.kind === 'view' && !n.repeatOf).map((n) => n.label).sort(), ['Management.ShortUrls(slug)', 'Navigation.ShortUrls(slug)']);
  assert.deepEqual(reads(b), ['view:Navigation.ShortUrls>cmd:navigateTo']);
  assert.deepEqual(check(m).filter((f) => f.severity === 'error'), []);
});

test('US1: a model whose names are unique draws exactly as before, with bare ids', () => {
  const text = 'context Shop {\n  readmodel Orders(id) = [placed*(id)] => { id }\n  user -> place(id) from [Orders(id)]\n    --[default]--> [placed { id }]\n}\n';
  const b = board(text);
  assert.ok(ids(b).includes('view:Orders') && ids(b).includes('cmd:place'));
  assert.deepEqual(reads(b), ['view:Orders>cmd:place']);
});

test('US1: the system diagrams label a repeated read model with its context', () => {
  const text = `system S { region: eu }\n${SHORT()}`;
  for (const kind of ['containers', 'dataflow']) {
    const svg = render(parse(text), kind, 'svg', 'dark');
    assert.match(svg, /Management\.ShortUrls/, kind);
    assert.match(svg, /Navigation\.ShortUrls/, kind);
  }
});

test('US2: Context.Name reaches another context, and cross-context-read notes it under eventmodeling only', () => {
  const text = SHORT('Management.ShortUrls');
  assert.deepEqual(reads(board(text)), ['view:Management.ShortUrls>cmd:navigateTo']);
  const msg = 'Command "ShortUrlUser -> navigateTo" in Navigation reads read model "Management.ShortUrls" of Management; contexts usually share published events, not read models';
  assert.deepEqual(findings(text, 'cross-context-read', 'eventmodeling'), [msg]);
  assert.deepEqual(findings(text, 'cross-context-read', 'core'), []);
  assert.deepEqual(findings(SHORT(), 'cross-context-read', 'eventmodeling'), []);
});

test('US2: a bare name resolves in its own scope, then the top level, then the one other context that defines it', () => {
  const top = 'readmodel V(id) = [e*(id)] => { id }\ncontext A {\n  readmodel V(id) = [e*(id)] => { id }\n}\ncontext B {\n  u -> go(id) from [V(id)]\n    --[default]--> [e { id }]\n}\n';
  assert.equal(parse(top).commands[0].from[0].target.context, null);
  const own = top.replace('context B {', 'context A {');
  assert.equal(parse(own).commands[0].from[0].target.context, 'A');
  const other = top.replace('readmodel V(id) = [e*(id)] => { id }\ncontext A', 'context A');
  assert.equal(parse(other).commands[0].from[0].target.context, 'A');
  assert.deepEqual(findings(other, 'ambiguous-name'), []);
});

test('US3: a bare name two other contexts define is ambiguous: an error, and no arrow', () => {
  const text = SHORT('ShortUrls', null);
  assert.deepEqual(findings(text, 'ambiguous-name'), ['Command "ShortUrlUser -> navigateTo" reads read model "ShortUrls", which Management and Navigation define; write "Management.ShortUrls" or "Navigation.ShortUrls"']);
  assert.deepEqual(reads(board(text)), []);
  assert.deepEqual(findings(text, 'unknown-view'), [], 'one finding, not a second one for the same read');
});

test('US3: a context the model lacks is unknown-context; a name no scope defines keeps the not declared box', () => {
  const text = SHORT('Mgmt.ShortUrls');
  assert.deepEqual(findings(text, 'unknown-context'), ['Command "ShortUrlUser -> navigateTo" reads read model "Mgmt.ShortUrls", but the model has no context "Mgmt"']);
  const missing = board(SHORT('Nothing'));
  const box = missing.nodes.find((n) => n.id === 'view:Nothing');
  assert.equal(box.sub, 'not declared');
  assert.deepEqual(reads(missing), ['view:Nothing>cmd:navigateTo']);
});

test('US3: a policy names itself by policyWho in the reference findings', () => {
  const text = 'context A {\n  readmodel V(id) = [e*(id)] => { id }\n}\ncontext B {\n  readmodel V(id) = [e*(id)] => { id }\n}\npolicy Charge = e { id } from [V(id)] -> billing -> charge(id)\n';
  assert.deepEqual(findings(text, 'ambiguous-name'), ['Policy Charge reads read model "V", which A and B define; write "A.V" or "B.V"']);
});

test('FR-002: a read model, boundary or named policy defined twice in one scope is a parse error naming the first line', () => {
  assert.throws(() => parse('context Navigation {\n  readmodel ShortUrls(s) = [a*(s)] => { s }\n  readmodel ShortUrls(s) = [a*(s)] => { s }\n}\n'), { message: 'read model ShortUrls is defined twice in Navigation (first on line 2); a read model is defined once in its context (line 3)' });
  assert.throws(() => parse('boundary Slice(a)\nboundary Slice(a, b)\n'), { message: 'boundary Slice is defined twice at the top level (first on line 1); a boundary is defined once outside any context (line 2)' });
  assert.throws(() => parse('context Billing {\n  policy Notify = a { id } -> w -> go(id)\n  policy Notify = b { id } -> w -> go(id)\n}\n'), { message: 'policy Notify is named twice in Billing (first on line 2); a policy name is unique in its context (line 3)' });
  // one per context is fine, and a command still takes several blocks
  assert.doesNotThrow(() => parse('context A {\n  boundary Cart(id)\n}\ncontext B {\n  boundary Cart(id)\n}\nu -> go(id)\n  --[x]--> [a { id }]\nu -> go(id)\n  --[default]--> [b { id }]\n'));
});

test('FR-002: a repeat across two files of a folder names both files and lines; format passes it through', () => {
  const dir = tmp({ 'a-orders.dsl': 'context Navigation {\n  readmodel ShortUrls(s) = [a*(s)] => { s }\n}\n', 'billing.dsl': 'event a { s }\n\ncontext Navigation {\n  readmodel ShortUrls(s) = [a*(s)] => { s }\n}\n' });
  const want = 'billing.dsl: read model ShortUrls is defined twice in Navigation (first in a-orders.dsl on line 2); a read model is defined once in its context (line 4)';
  const folder = require('../lib/folder');
  assert.throws(() => folder.load(dir), (err) => err.message === want && err.file === 'billing.dsl' && err.line === 4);
  const r = cli('format', dir, '--check');
  assert.deepEqual([r.status, r.stderr], [1, `error: parse failed: ${want}\n`]);
});

test('FR-004: JSON keeps names as written, with no resolver fields, on every repository model', () => {
  const m = parse(SHORT('Management.ShortUrls'));
  const json = JSON.stringify(m);
  assert.match(json, /"name":"Management\.ShortUrls"/);
  const LEAK = /"(matches|lost|scopes|repeated|nameIssues|awaitTargets)"|"target":[{n]/;
  assert.doesNotMatch(json, LEAK);
  for (const dir of ['examples', 'test/fixtures']) {
    for (const f of fs.readdirSync(path.join(root, dir)).filter((x) => x.endsWith('.dsl'))) {
      let model;
      try { model = parse(fs.readFileSync(path.join(root, dir, f), 'utf8')); } catch { continue; }
      assert.doesNotMatch(JSON.stringify(model), LEAK, `${dir}/${f}`);
    }
  }
});

test('FR-005: targets are non-enumerable, survive the board spread copy and read through the kernel read-only view', () => {
  const text = 'context A {\n  readmodel V(id) = [e*(id)] => { id }\n  policy P = e { id } from [V(id)] -> w -> go(id)\n}\n';
  const m = parse(text);
  const pol = m.policies[0];
  assert.ok(!Object.keys(pol.from[0]).includes('target'));
  assert.equal(needsImpliedReadModel(m, { ...pol, from: [pol.from[0]] }), false);
  const ro = readonly(m);
  assert.equal(ro.policies[0].from[0].target.context, 'A');
  assert.equal(Model.needsImpliedReadModel(ro, ro.policies[0]), false);
});

test('FR-007: two Cart boundaries never share events, also through the read-only view; @append takes both forms', () => {
  const text = 'context Shop {\n  boundary Cart(id)\n  u -> add(id) in Cart(id) @append(Cart)\n    --[default]--> [added { id }]\n}\ncontext Admin {\n  boundary Cart(id)\n  u -> drop(id) in Shop.Cart(id) @append(Shop.Cart)\n    --[default]--> [dropped { id }]\n  u -> fix(id) in Cart(id)\n    --[default]--> [fixed { id }]\n}\n';
  const m = parse(text);
  for (const view of [m, readonly(m)]) {
    const ev = Model.boundaryEvents(view);
    const of = (name) => [...ev.get(Model.boundaryKey(view.commands.find((c) => c.name === name).boundary))].sort();
    assert.deepEqual(of('add'), ['added', 'dropped']);
    assert.deepEqual(of('fix'), ['fixed']);
  }
  assert.deepEqual(check(m).filter((f) => f.severity === 'error' || /append/.test(f.rule)).map((f) => f.rule), []);
});

test('FR-009: from [Shop.Orders] gives no false from-facts, and missing-default does not merge blocks across contexts', () => {
  const qualified = 'context Shop {\n  readmodel Orders(id) = [placed*(id)] => { id }\n}\ncontext Pay {\n  u -> pay(id) from [Shop.Orders(id)]\n    --[default]--> [paid { id }]\n}\nu -> place(id)\n  --[default]--> [placed { id }]\n';
  assert.deepEqual(findings(qualified, 'from-facts'), []);
  const split = 'context A {\n  u -> go(id)\n    --[x > 1]--> [a { id }]\n}\ncontext B {\n  u -> go(id)\n    --[default]--> [b { id }]\n}\n';
  assert.equal(findings(split, 'missing-default').length, 1);
});

test('FR-013: a flow step resolves as a top-level reference and takes Context.Name', () => {
  const text = 'context Shop {\n  u -> checkout(id)\n    --[default]--> [a { id }]\n}\ncontext Admin {\n  u -> checkout(id)\n    --[default]--> [b { id }]\n}\nflow PlaceOrder { Shop.checkout }\n';
  const m = parse(text);
  assert.equal(m.flows[0].steps[0].target.context, 'Shop');
  assert.deepEqual(findings(text, 'flow-step'), []);
  assert.deepEqual(findings(text.replace('{ Shop.checkout }', '{ checkout }'), 'flow-step'), ['flow PlaceOrder: step checkout is ambiguous: command Shop.checkout, command Admin.checkout; write the step with its context']);
  assert.deepEqual(findings(text.replace('{ Shop.checkout }', '{ Shp.checkout }'), 'flow-step'), ['flow PlaceOrder: step Shp.checkout names context Shp, which the model does not have']);
});

test('FR-014: ids with a dot survive Mermaid, DOT and board links', () => {
  const m = parse(SHORT());
  for (const format of ['mermaid', 'dot']) {
    const out = render(m, 'eventmodel', format);
    assert.match(out, /Management\.ShortUrls/, format);
    assert.match(out, /Navigation\.ShortUrls/, format);
  }
  const svg = render(m, 'eventmodel', 'svg', 'dark');
  assert.match(svg, / data-id="view:Navigation\.ShortUrls"/);
});

test('FR-017: deps takes Context.Name, refuses an ambiguous bare name with the qualified list, and labels with box names', () => {
  const file = path.join(tmp({ 'short.dsl': SHORT() }), 'short.dsl');
  const r = cli('deps', file, 'ShortUrls');
  assert.deepEqual([r.status, r.stderr], [1, 'error: ShortUrls names read model Management.ShortUrls, read model Navigation.ShortUrls; write it with its context\n']);
  const nav = JSON.parse(cli('deps', file, 'Navigation.ShortUrls', '-f', 'json').stdout);
  assert.deepEqual([nav.kind, nav.dependsOn, nav.dependedBy], ['view', ['event:url-visited'], ['command:navigateTo']]);
  const cmd = JSON.parse(cli('deps', file, 'navigateTo', '-f', 'json').stdout);
  assert.deepEqual(cmd.dependsOn, ['view:Navigation.ShortUrls']);
  assert.equal(cli('deps', file, 'Mgmt.ShortUrls').stderr, 'error: Mgmt.ShortUrls names context Mgmt, which the model does not have\n');
});

test('FR-017: deps takes a boundary, bare or Context.Name: the events its commands record and those commands', () => {
  const file = path.join(tmp({ 'cart.dsl': 'context Shop {\n  boundary Cart(id)\n  u -> add(id) in Cart(id)\n    --[default]--> [added { id }]\n}\ncontext Admin {\n  boundary Cart(id)\n  u -> drop(id) in Shop.Cart(id)\n    --[default]--> [dropped { id }]\n}\n' }), 'cart.dsl');
  const shop = JSON.parse(cli('deps', file, 'Shop.Cart', '-f', 'json').stdout);
  assert.deepEqual([shop.kind, shop.dependsOn, shop.dependedBy], ['boundary', ['event:added', 'event:dropped'], ['command:add', 'command:drop']]);
  assert.deepEqual(JSON.parse(cli('deps', file, 'Admin.Cart', '-f', 'json').stdout).dependedBy, []);
  assert.equal(cli('deps', file, 'Cart').stderr, 'error: Cart names boundary Shop.Cart, boundary Admin.Cart; write it with its context\n');
});

test('FR-018: listings print box names; JSON keeps the name as written', () => {
  const file = path.join(tmp({ 'short.dsl': SHORT() }), 'short.dsl');
  assert.match(cli('views', file).stdout, /Management\.ShortUrls,.*\n\s*Navigation\.ShortUrls,/);
  assert.match(cli('commands', file).stdout, /navigateTo,slug,Navigation\.ShortUrls,url-visited/);
  assert.deepEqual(JSON.parse(cli('views', file, '-f', 'json').stdout).map((v) => v.name), ['ShortUrls', 'ShortUrls']);
});

test('no require cycle: lib/index.js loads in a fresh process and draws the board, and so does the built bundle', () => {
  const r = spawnSync(process.execPath, ['-e', `const e = require(${JSON.stringify(path.join(root, 'lib'))}); process.stdout.write(String(e.render(e.parse(${JSON.stringify(SHORT())}), 'eventmodel', 'svg', 'dark').includes('Navigation.ShortUrls')))`], { encoding: 'utf8' });
  assert.deepEqual([r.status, r.stdout], [0, 'true']);
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'site', 'eventline.js'), 'utf8'), sandbox);
  const b = sandbox.window.eventline;
  assert.equal(b.render(b.parse(SHORT()), 'eventmodel', 'svg', 'dark'), render(parse(SHORT()), 'eventmodel', 'svg', 'dark'));
});

/* #208: the index allocates less, and repeats come from it. specs/059-resolver-parse-time. */
test('#208: the index holds the entry of each scope that defines a name, and a resolved reference has no matches and no lost', () => {
  const m = parse(SHORT());
  assert.deepEqual(m.scopes.get('view').get('ShortUrls').map((e) => e.box), ['Management.ShortUrls', 'Navigation.ShortUrls']);
  assert.deepEqual(m.scopes.get('command').get('createUrl').map((e) => e.box), ['createUrl']);
  const fact = m.commands.find((c) => c.from.length).from[0];
  assert.ok(fact.target);
  assert.deepEqual(fact.matches, []);
  assert.equal(fact.lost, undefined);
  assert.ok(!Object.keys(m).includes('repeated'));
});

test('#208: a name defined twice in one scope and once in another is the repeat error of the first scope', () => {
  const text = 'context Shop {\n  readmodel Orders(id) = [a*(id)] => { id }\n  readmodel Orders(id) = [a*(id)] => { id }\n}\ncontext Admin {\n  readmodel Orders(id) = [a*(id)] => { id }\n}\n';
  assert.throws(() => parse(text), (err) => err.line === 3 && err.first === 2 && /read model Orders is defined twice in Shop \(first on line 2\)/.test(err.message));
  const later = 'context Admin {\n  readmodel Orders(id) = [a*(id)] => { id }\n}\ncontext Shop {\n  readmodel Orders(id) = [a*(id)] => { id }\n  readmodel Orders(id) = [a*(id)] => { id }\n}\n';
  assert.throws(() => parse(later), (err) => err.line === 6 && err.first === 5 && /in Shop/.test(err.message));
});
