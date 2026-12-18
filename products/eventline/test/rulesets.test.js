'use strict';

// eventline's eventmodeling and slicerm rule sets as extensions, and deprecation notes (#161, specs/050-rulesets-as-extensions).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { conformance } = require('@productline/kernel/conformance');
const { createRegistry, resolveProfiles } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const { parse, check, RULES } = require('../lib');
const { enrich, statements } = require('../lib/rules');
const { HOST, runSets } = require('../lib/rules/host');
const { DEPRECATED } = require('../lib/rules/deprecations');
const { run } = require('../lib/rules/extensions');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'bin', 'eventline-axi');
const cli = (args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: root });
const EXAMPLES = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(root, 'examples', f), 'utf8')]);
const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];
const plain = (x) => JSON.parse(JSON.stringify(x));
const PROFILE_OF = new Map(RULES.map((r) => [r.id, r.profile]));

/* Runs f with one DEPRECATED entry changed, restoring it after. */
function withEntry(i, change, f) {
  const saved = { ...DEPRECATED[i] };
  Object.assign(DEPRECATED[i], change);
  try { return f(); } finally { Object.assign(DEPRECATED[i], saved); }
}
/* Runs f with each set check counted, restoring them after. */
function counting(f) {
  const counts = {};
  const sets = HOST.rules.filter((r) => r.check);
  const saved = sets.map((r) => r.check);
  for (const r of sets) { const c = r.check; counts[r.id] = 0; r.check = (view) => { counts[r.id]++; return c(view); }; }
  try { f(); return counts; } finally { sets.forEach((r, i) => { r.check = saved[i]; }); }
}

// ---- User Story 1: the contract on eventline's own rules ----

test('eventline\'s host definition passes the conformance suite on every example', () => {
  for (const [name, text] of EXAMPLES) {
    assert.doesNotThrow(() => conformance({ file: path.join(__dirname, 'fixtures', 'eventline-host.js'), host: true, samples: { model: parse(text), elements: [] } }), name);
  }
});

test('the two rule sets are checks on their first rules, and core rules have none', () => {
  assert.deepEqual(HOST.rules.filter((r) => r.check).map((r) => r.id), ['hotspot-open', 'rejection-uncovered']);
  assert.equal(HOST.namespace, 'eventline');
  assert.deepEqual(HOST.rules.map((r) => r.id), RULES.map((r) => r.id));
  assert.ok(HOST.rules.every((r) => r.tier === 'core'));
});

test('each set check reports only rules of its host rule\'s profile', () => {
  for (const [name, text] of EXAMPLES) {
    const model = parse(text);
    for (const r of HOST.rules.filter((x) => x.check)) {
      for (const f of r.check({ namespace: 'eventline', model })) assert.equal(PROFILE_OF.get(f.rule), r.profile, `${name}: ${r.id} reported ${f.rule}`);
    }
  }
});

test('check names no rule set', () => {
  const src = fs.readFileSync(path.join(root, 'lib', 'rules', 'index.js'), 'utf8');
  for (const s of ['eventmodelingIssues', 'slicermIssues', 'hotspotOpen', 'eventline:slicerm']) assert.ok(!src.includes(s), s);
});

test('a second eventline definition fails to load, in check and on the command line', () => {
  const model = parse(EXAMPLES[0][1]);
  assert.throws(() => check(model, { extensions: [{ namespace: 'eventline', version: '1.0.0' }] }), { name: 'KernelError', message: 'Namespace eventline is defined twice' });
  const r = cli(['validate', 'examples/billing.dsl', '--extension', './test/fixtures/eventline-twice.js']);
  assert.equal(r.stderr.trim(), 'error: Namespace eventline is defined twice');
  assert.equal(r.status, 1);
});

// ---- User Story 2: as on 1.23 ----

test('the own loop and the kernel give the same set findings, after enrich, for every example and profile', () => {
  const registry = createRegistry([example], { host: { ...HOST, version: '1.23.0' } });
  for (const [name, text] of EXAMPLES) {
    const model = parse(text);
    const list = statements(model);
    for (const names of [...PROFILES.map((p) => [p]), ['example:strict']]) {
      const profiles = resolveProfiles(registry, names);
      const own = runSets(model, profiles);
      const kernel = run(model, [example], names).sets;
      assert.deepEqual(kernel.failed, []);
      assert.deepEqual(plain(kernel.found.map((f) => enrich(f, list, profiles))), plain(own.found.map((f) => enrich(f, list, profiles))), `${name} ${names}`);
    }
  }
});

const eventlineOnly = (findings) => findings.filter((f) => f.namespace === 'eventline' || (f.namespace === 'kernel' && f.message.startsWith('Rule eventline.')));

test('check gives the same eventline findings with and without an extension, for every example and profile', () => {
  for (const [name, text] of EXAMPLES) {
    const model = parse(text);
    for (const p of PROFILES) assert.deepEqual(plain(eventlineOnly(check(model, { profile: p, extensions: [example] }))), plain(check(model, { profile: p })), `${name} ${p}`);
  }
});

test('a set check that throws is the same rule-failed on both paths, after every eventline finding', () => {
  const model = parse(EXAMPLES[0][1]);
  withEntry(0, { replacement: 'arch', uses: () => { throw new Error('boom'); } }, () => {
    const own = check(model, { profile: 'eventmodeling' });
    const kernel = eventlineOnly(check(model, { profile: 'eventmodeling', extensions: [example] }));
    assert.deepEqual(plain(kernel), plain(own));
    assert.deepEqual(own[own.length - 1], { severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message: 'Rule eventline.hotspot-open failed: boom', line: null, endLine: null, subject: null, category: null, cause: 'thrown' });
    assert.ok(!own.some((f) => PROFILE_OF.get(f.rule) === 'eventmodeling'), 'the failed set reports nothing else');
    assert.deepEqual(plain(own.slice(0, -1)), plain(check(model, { profile: 'core' })), 'core findings unchanged');
  });
  assert.ok(!check(model, { profile: 'eventmodeling' }).some((f) => f.rule === 'rule-failed'), 'restored');
});

test('each set check runs at most once, and only when a rule of its set is on', () => {
  const model = parse(EXAMPLES[0][1]);
  for (const extensions of [undefined, [example]]) {
    assert.deepEqual(counting(() => check(model, { profile: 'core', extensions })), { 'hotspot-open': 0, 'rejection-uncovered': 0 });
    assert.deepEqual(counting(() => check(model, { profile: 'eventmodeling', extensions })), { 'hotspot-open': 1, 'rejection-uncovered': 0 });
    assert.deepEqual(counting(() => check(model, { profile: 'workshop', extensions })), { 'hotspot-open': 1, 'rejection-uncovered': 0 });
    assert.deepEqual(counting(() => check(model, { profile: 'slicerm', extensions })), { 'hotspot-open': 1, 'rejection-uncovered': 1 });
  }
});

test('open hotspots are reported after the core findings (Q3)', () => {
  const model = parse('user -> go(id) @hotspot("Open one?") @hotspot("") @accept(rule="nope", reason="x")\n  --[default]--> [x-done { id }]\nuser -> other(id) @hotspot("Q2")\n  --[default]--> [y-done { id }]\n');
  const rules = check(model, { profile: 'eventmodeling' }).map((f) => f.rule).filter((r) => r.startsWith('hotspot') || r === 'accept-invalid');
  assert.deepEqual(rules, ['hotspot-invalid', 'accept-invalid', 'hotspot-open', 'hotspot-open']);
});

// ---- User Story 3: deprecation notes ----

const USES = `system Shop {
  slo: p99 < 200ms
  region: eu, us
  data-classification: pii
}
actor user
user -> place(id) @trigger(type=ui, name="Cart", part="Buy") @trigger(type=ui, name="Cart2") @trigger(route="POST /orders")
  --[default]--> [order-placed { id }]
view Orders(id) = [order-placed(id)] => { id } @trigger(type=ui, route="GET /orders")
`;
const deprecations = (findings) => findings.filter((f) => f.rule === 'deprecated-construct');

test('the list holds the five constructs, with no replacement yet, and nothing is reported', () => {
  assert.deepEqual(DEPRECATED.map((d) => [d.construct, d.replacement]), [['system slo', null], ['system region', null], ['system data-classification', null], ['@trigger(type=ui)', null], ['@trigger(route)', null]]);
  assert.ok(!('DEPRECATED' in require('../lib')));
  for (const p of PROFILES) assert.deepEqual(deprecations(check(parse(USES), { profile: p })), [], p);
});

test('a system construct with a replacement is an info note on the system block under the eventmodeling profiles, and none under core', () => {
  const model = parse(USES);
  const system = { kind: 'system', name: 'Shop', line: 1, endLine: 1 };
  ['system slo', 'system region', 'system data-classification'].forEach((construct, i) => withEntry(i, { replacement: 'arch' }, () => {
    for (const p of ['eventmodeling', 'workshop', 'slicerm']) {
      assert.deepEqual(deprecations(check(model, { profile: p })), [{
        severity: 'info', rule: 'deprecated-construct', category: 'hints', profile: 'eventmodeling',
        message: `${construct} moves to arch; see the migration notes. It is removed in 2.0`,
        line: 1, endLine: 1, subject: system, slice: null, docs: 'https://bytesbybrandon.github.io/eventline/docs/rules/#deprecated-construct', namespace: 'eventline', tier: 'core',
      }], `${construct} ${p}`);
    }
    assert.deepEqual(deprecations(check(model, { profile: 'core' })), []);
  }));
});

test('a trigger construct with a replacement is noted once per command or read model', () => {
  const model = parse(USES);
  [[3, '@trigger(type=ui)'], [4, '@trigger(route)']].forEach(([i, construct]) => withEntry(i, { replacement: 'ui' }, () => {
    const found = deprecations(check(model, { profile: 'eventmodeling' }));
    assert.deepEqual(found.map((f) => [f.message, f.line, f.subject.kind, f.subject.name]), [
      [`${construct} moves to ui; see the migration notes. It is removed in 2.0`, 7, 'command', 'place'],
      [`${construct} moves to ui; see the migration notes. It is removed in 2.0`, 9, 'view', 'Orders'],
    ]);
    assert.deepEqual(deprecations(check(model, { profile: 'core' })), []);
  }));
});

test('a model with no system block and no triggers gives no note, even with every replacement recorded', () => {
  const saved = DEPRECATED.map((d) => d.replacement);
  DEPRECATED.forEach((d) => { d.replacement = 'x'; });
  try {
    assert.deepEqual(deprecations(check(parse('user -> go(id)\n  --[default]--> [x-done { id }]\n'), { profile: 'eventmodeling' })), []);
    assert.equal(deprecations(check(parse(USES), { profile: 'eventmodeling' })).length, 7);
  } finally { DEPRECATED.forEach((d, i) => { d.replacement = saved[i]; }); }
});

test('the constructs keep parsing and their findings elsewhere are unchanged', () => {
  const model = parse(USES);
  assert.deepEqual(model.system.slo, ['p99 < 200ms']);
  assert.deepEqual(model.system.regions, ['eu', 'us']);
  assert.deepEqual(model.commands[0].triggers.map((t) => t.type), ['ui', 'ui', null]);
});
