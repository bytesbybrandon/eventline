// .arch text: diagnostics for each statement and module rule, and UI edits that round-trip and keep comments.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArch, DEFAULT_ARCH } from '../src/domain/arch/index.js';
import { setStyle, addGrouping, removeGrouping, setScale, removeScale, clearDeployment } from '../src/domain/arch/edit.js';

const head = 'arch 1\nuses style, deploy\n';
const services = ['Orders', 'Payments', 'Shipping'].map((label) => ({ key: `el:microservice:${label.toLowerCase()}`, label }));
const rules = (text, opts) => parseArch(text, opts).diagnostics.map((d) => `${d.rule}@${d.source.line}:${d.severity}`);

test('the default text parses clean to the default style', () => {
  const r = parseArch(DEFAULT_ARCH);
  assert.equal(r.ok, true);
  assert.deepEqual(r.diagnostics, []);
  assert.deepEqual([r.fields.mode, r.fields.persistence, r.fields.topology], ['eda', 'event-sourced', 'monolith']);
});

// Dyad's .arch reports every fault in the text itself as the parse rule, each with its own message (spec 009).
const PARSE_ERRORS = [
  ["uses style\narch 1\n", "arch 1 goes on the first line"],
  ["arch 2\n", "This archline text version isn't supported; write arch 1"],
  ["arch 1\nuses style, ops\n", "The ops module needs deploy; add it to uses"],
  ["arch 1\nuses style, magic\n", "There is no magic module. archline has: style, deploy, data, ops, flow"],
  ["arch 1\nuses deploy\n", "The deploy module needs style; add it to uses"],
  ["arch 1\nuses style, deploy\ncluster X { readmodels: A }\n", "\"cluster\" is not an archline statement. Statements: arch, uses, style, group, unit, target, zones, scale, run, store, primary, cache, cdn, tenancy, C, Q, S, default, workflow, undo, dead-letter"],
  ["arch 1\nuses style\nscale A fixed 2\n", "scale belongs to the deploy module; add deploy to uses"],
  ["arch 1\nuses style, deploy\nstyle eda\nstyle state\n", "style is already set on line 3; write one style line"],
  ["arch 1\nuses style, deploy\nstyle mesh\n", "\"mesh\" is not a style value. Use: eda, request-response, event-sourced, state, monolith, microservices, serverless"],
  ["arch 1\nuses style, deploy\nstyle eda request-response\n", "style sets the mode twice: eda and request-response"],
  ["arch 1\nuses style, deploy\nscale A auto 2\n", "\"auto\" scaling isn't available yet; write scale A fixed <count>"],
  ["arch 1\nuses style, deploy\nscale A fixed 1001\n", "scale A fixed takes a whole number from 1 to 1000"],
  ["arch 1\nuses style, deploy\ngroup G { services: A }\n", "group G needs at least two services"],
  ["arch 1\nuses style, deploy\ngroup G { services: A, B; kind: x }\n", "group takes services only; \"kind\" is not a key"],
  ["arch 1\nuses style, deploy\ngroup G { services: Orders, Payments }\nunit U { services: Payments, Shipping }\n", "Payments is already in G (line 3); a service belongs to one group or unit"],
  ["arch 1\nuses style, deploy\ngroup G { services: Orders, Payments }\ngroup g { services: Shipping, Other }\n", "The name g is already used on line 3"],
  ["arch 1\nuses style, deploy\nscale Orders fixed 2\nscale orders fixed 3\n", "orders is already scaled on line 3"],
];
test('header, uses and statements: each fault is one parse error on its line, with its message', () => {
  for (const [text, message] of PARSE_ERRORS) {
    const d = parseArch(text).diagnostics;
    const line = text.split('\n').length - 1;
    assert.deepEqual(d.map((x) => [`${x.rule}@${x.source.line}:${x.severity}`, x.message]), [[`parse@${line}:error`, message]], text);
  }
});

test('module rules: unknown references against the imported model are warnings, and none without one', () => {
  assert.deepEqual(rules(`${head}group G { services: Orders, Nowhere }\nscale Ghost fixed 2\n`, { services }), ['unknown-reference@3:warn', 'unknown-reference@4:warn']);
  assert.deepEqual(rules(`${head}group G { services: Orders, Nowhere }\n`), []);
});

test('UI edits round-trip through parseArch and keep comments', () => {
  let t = `${head}// keep me\nstyle eda event-sourced monolith\n`;
  t = setStyle(t, { mode: 'request-response', persistence: 'state', topology: 'microservices' });
  t = addGrouping(t, { label: 'Commerce', share: 'store', names: ['Orders', 'Payments'] });
  t = addGrouping(t, { label: 'Ship It', share: 'deployment', names: ['Shipping', 'Returns'] });
  t = setScale(t, 'og:ship-it', 'Ship It', 3);
  t = setScale(t, 'og:ship-it', 'Ship It', 4);
  t = setScale(t, 'el:microservice:orders', 'Orders', 2);
  let r = parseArch(t);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.match(t, /\/\/ keep me/);
  assert.deepEqual([r.fields.mode, r.fields.persistence, r.fields.topology], ['request-response', 'state', 'microservices']);
  assert.deepEqual(r.fields.groupings.map((g) => [g.id, g.share]), [['commerce', 'store'], ['ship-it', 'deployment']]);
  // Dyad scales a unit as one service; B3 applies the count to each member in phase 3.
  assert.deepEqual(r.fields.scaling, { 'og:ship-it': 4, 'el:microservice:orders': 2 });

  t = removeScale(t, 'el:microservice:orders');
  t = removeGrouping(t, 'ship-it');
  r = parseArch(t);
  assert.deepEqual(r.fields.scaling, {});
  assert.deepEqual(r.fields.groupings.map((g) => g.id), ['commerce']);

  t = clearDeployment(addGrouping(t, { label: 'Again', share: 'deployment', names: ['Shipping', 'Returns'] }));
  r = parseArch(t);
  assert.deepEqual(r.fields.groupings, []);
  assert.match(t, /\/\/ keep me/);
  assert.equal(r.fields.mode, 'request-response');
});

// Issue #251: the edit helpers take the parse evolve keeps, so each branch is pinned here.
test('Given text with no style line When the style is set Then it goes after uses, else after arch 1, else first', () => {
  const style = { mode: 'eda', persistence: 'state', topology: 'monolith' };
  assert.equal(setStyle('arch 1\nuses style, deploy\n', style), 'arch 1\nuses style, deploy\nstyle eda state monolith\n');
  assert.equal(setStyle('arch 1\n', style), 'arch 1\nstyle eda state monolith\n');
  assert.equal(setStyle('', style), 'style eda state monolith\n');
});

test('Given no grouping with the id When it is removed Then the text is unchanged', () => {
  assert.equal(removeGrouping(DEFAULT_ARCH, 'nope'), DEFAULT_ARCH);
});
