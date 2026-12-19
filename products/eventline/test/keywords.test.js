'use strict';

// One rule per statement keyword (lib/keywords.js); the parser and every editor feature must agree with it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse, KEYWORDS, declarationPattern } = require('../lib/index.js');
const { SNIPPETS } = require('../site/app/complete.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const firstLine = (s) => s.split('\n')[0];
const size = (v) => (v == null ? 0 : v.size !== undefined ? v.size : v.length !== undefined ? v.length : 1);
const at = (model, dotted) => dotted.split('.').reduce((v, k) => (v == null ? v : v[k]), model);

test('the keyword list names exactly the statement words the parser accepts', () => {
  const parserWords = new Set([...read('lib/parser.js').matchAll(/\bw === '([a-z]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...parserWords].sort(), KEYWORDS.map((k) => k.word).sort());
});

for (const k of KEYWORDS) {
  test(`parser: "${k.word}" declares when shaped, and is a name otherwise`, () => {
    const before = size(at(parse(k.setup), k.declares));
    const model = parse(k.setup ? `${k.setup}\n${k.sample}` : k.sample);
    assert.ok(size(at(model, k.declares)) > before, `parser: "${k.word}" sample did not add to ${k.declares}`);
    assert.deepEqual(parse(k.asName).commands.map((c) => c.actor), [k.word], `parser: "${k.word} -> go()" is not a command issued by ${k.word}`);
  });
}

const grammar = async () => (await import(pathToFileURL(path.join(root, '..', '..', 'docs-site', 'src', 'code', 'eventline-grammar.mjs')).href)).grammar.repository;
const playgroundHead = () => new Function(`return ${read('site/playground.js').match(/const HEAD = (\/.*\/);/)[1]}`)();

test('declarationPattern builds from an injected list, so a new keyword needs no hand edit', () => {
  const fake = { word: 'saga', after: String.raw`\s+[A-Za-z_]`, sample: 'saga Checkout', asName: 'saga -> go()' };
  const re = new RegExp(declarationPattern([...KEYWORDS, fake]));
  assert.equal(re.exec(fake.sample)[2], 'saga');
  assert.equal(re.exec(fake.asName), null);
  assert.equal(new RegExp(declarationPattern()).exec(fake.sample), null);
});

test('the committed playground HEAD line is the one the keyword list builds (run node scripts/build-site.js)', () => {
  assert.equal(playgroundHead().source, new RegExp(declarationPattern()).source);
});

test('a leading word before from [ is not a keyword, and from keeps its clause color', async () => {
  const g = await grammar();
  const clause = new RegExp(g.clause.match);
  const pgToken = new Function(`return ${read('site/playground.js').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  for (const line of ['readmodel { id } from [Cart] -> w -> go(id)', 'event from [Cart] -> w -> go()']) {
    assert.equal(playgroundHead().exec(line), null, `playground: ${line}`);
    assert.equal(new RegExp(g.declaration.match).exec(line), null, `docs grammar: ${line}`);
    assert.equal(new RegExp(g.eventDeclaration.match).exec(line), null, `docs grammar: ${line}`);
    assert.equal(clause.exec(line)[0], 'from', `docs grammar clause: ${line}`);
    assert.ok([...line.matchAll(pgToken)].some((m) => m[6] === 'from'), `playground clause: ${line}`);
  }
});

test('playground highlighter follows the keyword list', () => {
  const HEAD = playgroundHead();
  for (const k of KEYWORDS) {
    const m = HEAD.exec(firstLine(k.sample));
    assert.equal(m && m[2], k.word, `playground highlighter: "${firstLine(k.sample)}" should start with keyword ${k.word}`);
    assert.equal(HEAD.exec(firstLine(k.asName)), null, `playground highlighter: "${firstLine(k.asName)}" should not be keyword ${k.word}`);
  }
});

test('docs grammar follows the keyword list', async () => {
  const g = await grammar();
  const rules = [new RegExp(g.declaration.match), new RegExp(g.eventDeclaration.match)];
  const kw = (line) => rules.map((r) => r.exec(line)).find(Boolean);
  for (const k of KEYWORDS) {
    const m = kw(firstLine(k.sample));
    assert.equal(m && m[2], k.word, `docs grammar: "${firstLine(k.sample)}" should start with keyword ${k.word}`);
    assert.equal(kw(firstLine(k.asName)), undefined, `docs grammar: "${firstLine(k.asName)}" should not be keyword ${k.word}`);
  }
});

test('docs code recognizer follows the keyword list', async () => {
  const { DECLARATION } = await import(pathToFileURL(path.join(root, '..', '..', 'docs-site', 'src', 'code', 'eventline-source.mjs')).href);
  for (const k of KEYWORDS) {
    const m = DECLARATION.exec(firstLine(k.sample));
    assert.equal(m && m[2], k.word, `docs code recognizer: "${firstLine(k.sample)}" should start with keyword ${k.word}`);
    assert.equal(DECLARATION.exec(firstLine(k.asName)), null, `docs code recognizer: "${firstLine(k.asName)}" should not be keyword ${k.word}`);
  }
});

test('completion offers every keyword', () => {
  for (const k of KEYWORDS) assert.ok(SNIPPETS.some((s) => s.label === k.word), `completion: no snippet for ${k.word}`);
});
