'use strict';

// eventline's eventmodeling and slicerm rule sets as extensions (#161, specs/050-rulesets-as-extensions).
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
const { run } = require('../lib/rules/extensions');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'bin', 'eventline-axi');
const cli = (args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: root });
const EXAMPLES = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(root, 'examples', f), 'utf8')]);
const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];
const plain = (x) => JSON.parse(JSON.stringify(x));
const PROFILE_OF = new Map(RULES.map((r) => [r.id, r.profile]));

/* Runs f with the eventmodeling set's check throwing, restoring it after. */
function withFailingCheck(f) {
  const rule = HOST.rules.find((r) => r.id === 'hotspot-open');
  const saved = rule.check;
  rule.check = () => { throw new Error('boom'); };
  try { return f(); } finally { rule.check = saved; }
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
  withFailingCheck(() => {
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

