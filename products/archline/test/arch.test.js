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

test('header and uses: syntax and unknown-module', () => {
  assert.deepEqual(rules('uses style\narch 1\n'), ['arch.syntax@2:error']);
  assert.deepEqual(rules('arch 2\n'), ['arch.syntax@1:error']);
  assert.deepEqual(rules('arch 1\nuses style, ops\n'), ['arch.unknown-module@2:error']);
  assert.deepEqual(rules('arch 1\nuses style, magic\n'), ['arch.unknown-module@2:error']);
  assert.deepEqual(rules('arch 1\nuses deploy\n'), ['arch.unknown-module@2:error']);
});

test('statements: unknown-statement, inactive module, duplicate style, bad values', () => {
  assert.deepEqual(rules(`${head}cluster X { readmodels: A }\n`), ['arch.unknown-statement@3:error']);
  assert.deepEqual(rules('arch 1\nuses style\nscale A fixed 2\n'), ['arch.unknown-statement@3:error']);
  assert.deepEqual(rules(`${head}style eda\nstyle state\n`), ['arch.duplicate-statement@4:error']);
  assert.deepEqual(rules(`${head}style mesh\n`), ['arch.invalid-value@3:error']);
  assert.deepEqual(rules(`${head}style eda request-response\n`), ['arch.invalid-value@3:error']);
  assert.deepEqual(rules(`${head}scale A auto 2\n`), ['arch.invalid-value@3:error']);
  assert.deepEqual(rules(`${head}scale A fixed 21\n`), ['arch.invalid-value@3:error']);
  assert.deepEqual(rules(`${head}group G { services: A }\n`), ['arch.invalid-value@3:error']);
  assert.deepEqual(rules(`${head}group G { services: A, B; kind: x }\n`), ['arch.invalid-value@3:error']);
});

test('module rules: grouping conflicts, duplicate scale, unknown references', () => {
  assert.deepEqual(rules(`${head}group G { services: Orders, Payments }\nunit U { services: Payments, Shipping }\n`), ['arch.grouping-conflict@4:error']);
  assert.deepEqual(rules(`${head}group G { services: Orders, Payments }\ngroup g { services: Shipping, Other }\n`), ['arch.grouping-conflict@4:error']);
  assert.deepEqual(rules(`${head}scale Orders fixed 2\nscale orders fixed 3\n`), ['arch.duplicate-statement@4:error']);
  assert.deepEqual(rules(`${head}group G { services: Orders, Nowhere }\nscale Ghost fixed 2\n`, { services }), ['arch.unknown-reference@3:warn', 'arch.unknown-reference@4:warn']);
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
  assert.deepEqual(r.fields.scaling, { 'og:ship-it': 4, 'el:microservice:orders': 2, 'el:microservice:shipping': 4, 'el:microservice:returns': 4 });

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
