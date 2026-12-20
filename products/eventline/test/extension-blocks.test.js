'use strict';

// Extension blocks `extension ns { ... }` (#158): the parse output, the keyword rule, the parse errors, unchecked-namespace and extensions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, check } = require('../lib/index.js');
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const { run } = require('../lib/rules/extensions.js');

const CMD = 'user -> go() --[default]--> [x-done { id }]';
const blocks = (src) => parse(src).extensionBlocks;
const err = (src) => { try { parse(src); } catch (e) { return e.message; } assert.fail('expected a parse error'); };
const NOT_NS = (ns) => `"${ns}" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`;

/* ------------------------------------------------------------------ the parse output -- */

test('a block keeps the text between its braces as written, with its namespace and lines', () => {
  const src = `${CMD}\n\nextension arch {\n  // one deployable unit\n  unit Social { services: TweetFeed, UserTimeline }\n}\n`;
  assert.deepEqual(blocks(src), [{ namespace: 'arch', text: '\n  // one deployable unit\n  unit Social { services: TweetFeed, UserTimeline }\n', line: 3, endLine: 6 }]);
});

test('block comments, strings holding }, a // comment holding } and blank lines stay in the text and do not close the block', () => {
  const text = '\n  /* a } b\n  c */ note "x } y"\n\n  note z // }\n';
  assert.deepEqual(blocks(`extension arch {${text}}`), [{ namespace: 'arch', text, line: 1, endLine: 6 }]);
});

test('several blocks are listed in written order across namespaces', () => {
  const m = parse(`extension arch { a }\n${CMD}\nextension example { b }\nextension arch { c }`);
  assert.deepEqual(m.extensionBlocks.map((b) => [b.namespace, b.text, b.line]), [['arch', ' a ', 1], ['example', ' b ', 3], ['arch', ' c ', 4]]);
});

test('an empty block has empty text and ends on its own line', () => {
  assert.deepEqual(blocks('extension arch {}'), [{ namespace: 'arch', text: '', line: 1, endLine: 1 }]);
});

test('Windows line endings become \\n in the text', () => {
  assert.deepEqual(blocks('extension arch {\r\n  a\r\n}\r\n'), [{ namespace: 'arch', text: '\n  a\n', line: 1, endLine: 3 }]);
});

test('a namespace with hyphens is read whole', () => {
  assert.deepEqual(blocks('extension a--b {}\nextension arch- {}').map((b) => b.namespace), ['a--b', 'arch-']);
});

test('only braces end a block: a stray ), ] or ( stays in the text', () => {
  assert.equal(blocks('extension arch {\n  note see 1) here ] and (\n}')[0].text, '\n  note see 1) here ] and (\n');
});

test('// after a non-space is not a comment, so the } in http://x/} closes the block', () => {
  assert.equal(err('extension arch {\n  link http://x/}\n  more\n}'), 'Unexpected "more". A statement starts with system, context, actor, service, worker, boundary, view or readmodel, "actor -> command(...)", "event { ... }", "from [ReadModel] -> worker -> command()", "every 5 minutes", "policy Name = ...", "event name { fields }", or "flow Name { step, step }" (line 3)');
});

test('an odd quote runs on, so the block is unclosed', () => {
  assert.equal(err('\nextension arch {\n  note it is "odd\n}\n'), 'Unclosed "{", found "{" (line 2)');
});

test('a { on the next line is not a block and stays today\'s error', () => {
  assert.match(err('extension arch\n{\n}'), /^Unexpected "extension"\. /);
});

test('a scenario right after a block has nothing to check', () => {
  assert.equal(err('extension arch {}\nscenario "x" {\n}\n'), 'A scenario goes right after the command or read model it checks (line 2)');
});

test('parse -f json shows extensionBlocks only when a block is written, after workers', () => {
  assert.ok(!('extensionBlocks' in JSON.parse(JSON.stringify(parse(CMD)))));
  const keys = Object.keys(JSON.parse(JSON.stringify(parse(`worker w\n${CMD}\nextension arch { a }`))));
  assert.equal(keys[keys.indexOf('workers') + 1], 'extensionBlocks');
  assert.deepEqual(parse(CMD).extensionBlocks, []);
});

test('the diagrams ignore blocks', () => {
  const { render } = require('../lib/index.js');
  assert.equal(render(parse(`${CMD}\nextension arch { unit X }`), 'eventmodel', 'svg'), render(parse(CMD), 'eventmodel', 'svg'));
});

/* ------------------------------------------------------------------ the keyword rule -- */

const VIEW = 'view View(id) = [x-done*(id)] => { n: count(x-done*(id)) }';
for (const [src, setup] of [
  ['extension -> w -> go()', ''],
  ['extension { id } -> w -> go()', ''],
  ['extension @planned -> w -> go()', ''],
  ['extension from [View] -> w -> go()', VIEW],
]) {
  test(`"${src}" is a policy on an event called extension, as today`, () => {
    const m = parse(`${setup}\n${src}`);
    assert.equal(m.policies.length, 1);
    assert.equal(m.policies[0].trigger.event, 'extension');
    assert.deepEqual(m.extensionBlocks, []);
  });
}

test('"extension -> go()" with a branch is a command by an actor called extension, as today', () => {
  const m = parse('extension -> go()\n  --[default]--> [x-done { id }]');
  assert.deepEqual(m.commands.map((c) => c.actor), ['extension']);
});

test('"extension arch { ... }" is a block', () => {
  assert.equal(blocks('extension arch { unit X }').length, 1);
});

/* ------------------------------------------------------------------ parse errors -- */

test('extension eventline is reserved', () => {
  assert.equal(err(`${CMD}\nextension eventline { x }`), "extension eventline is reserved; eventline's own statements need no block (line 2)");
});

test('a block inside a context is an error', () => {
  assert.equal(err('context Social {\n  extension arch {\n    unit X\n  }\n}'), 'An extension block goes at the top level, outside any context (line 2)');
});

test('a block inside a context with a stray ) and a /* reports the context error', () => {
  assert.equal(err('context C {\n  extension arch {\n    note 1) a/*b\n  }\n}'), 'An extension block goes at the top level, outside any context (line 2)');
});

test('a namespace not in the id form is an error, with the message namespaced annotations use', () => {
  assert.equal(err('extension Arch {}'), `${NOT_NS('Arch')} (line 1)`);
  assert.equal(err('\nextension 1arch {}'), `${NOT_NS('1arch')} (line 2)`);
});

test('an unclosed block is Unclosed "{" at the opening line', () => {
  assert.equal(err(`${CMD}\n\nextension arch {\n  unit X\n`), 'Unclosed "{", found "{" (line 3)');
});

/* ------------------------------------------------------------------ unchecked-namespace -- */

const unchecked = (src, extensions) => check(parse(src), { extensions }).filter((f) => f.rule === 'unchecked-namespace').map((f) => [f.message, f.line]);

test('a block of a namespace that is not loaded is counted', () => {
  assert.deepEqual(unchecked(`${CMD}\nextension arch { unit X }`), [['not checked: arch (1 block); load the arch extension to check them', 2]]);
  assert.deepEqual(unchecked('extension arch {}\nextension arch {}'), [['not checked: arch (2 blocks); load the arch extension to check them', 1]]);
});

test('annotations and blocks of one namespace share one note, at the earliest line', () => {
  const src = `extension arch { a }\nuser -> go() @arch.x @arch.y\n  --[default]--> [x-done { id }]`;
  assert.deepEqual(unchecked(src), [['not checked: arch (2 annotations, 1 block); load the arch extension to check them', 1]]);
});

test('annotations alone keep the message they had', () => {
  assert.deepEqual(unchecked('user -> go() @arch.x\n  --[default]--> [x-done { id }]'), [['not checked: arch (1 annotation); load the arch extension to check them', 1]]);
});

test('a loaded namespace is not reported', () => {
  assert.deepEqual(unchecked('user -> go()\n  --[default]--> [x-done { id }]\nextension example { note hi }\nextension arch {}', [example]), [['not checked: arch (1 block); load the arch extension to check them', 4]]);
});

/* ------------------------------------------------------------------ extensions -- */

const MODEL = `user -> postTweet(text)
  --[default]--> [tweet-posted { text }]
view Feed(id) = [tweet-posted*(id)] => { n: count(tweet-posted*(id)) }
`;
const extFindings = (src, extensions, profile) => check(parse(src), { extensions, profile }).filter((f) => f.tier === 'invariant').map((f) => ({ severity: f.severity, rule: f.rule, namespace: f.namespace, tier: f.tier, message: f.message, line: f.line }));

test('a block reaches the parser, and its statement and fact reach the overlay with sources inside the block', () => {
  const src = `${MODEL}\n\n\n\n\n\nextension example {\n  note hello\n  owner postTweet team-a\n}`;
  const model = parse(src);
  assert.deepEqual(extFindings(src, [example]), []);
  const r = run(model, [example]);
  assert.deepEqual(r.overlays.example.statements, [{ kind: 'note', text: 'hello', source: { file: undefined, line: 11, endLine: 11 } }]);
  assert.deepEqual(r.overlays.example.elements, { 'command:postTweet': { owner: { team: 'team-a' } } });
  assert.deepEqual(r.factSources.example['command:postTweet'].owner, { file: undefined, line: 12, endLine: 12 });
});

test('a line the extension cannot read is an error at that line', () => {
  assert.deepEqual(extFindings(`${MODEL}extension example {\n  own postTweet\n}`, [example]), [
    { severity: 'error', rule: 'parse', namespace: 'example', tier: 'invariant', message: 'Expected "owner <element> <team>" or "note <text>"', line: 5 },
  ]);
});

test('a reference that does not resolve is the kernel\'s error at that line', () => {
  const f = extFindings(`${MODEL}extension example {\n\n  owner nothere team-a\n}`, [example]);
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].namespace, f[0].tier, f[0].line], ['kernel', 'invariant', 6]);
});

test('two blocks reach the parser in written order, each with its own start line', () => {
  const r = run(parse(`${MODEL}extension example {\n  note one\n}\nextension example { note two }`), [example]);
  assert.deepEqual(r.overlays.example.statements.map((s) => [s.text, s.source.line]), [['one', 5], ['two', 7]]);
});

test('inline facts come first in written order across elements, then block facts', () => {
  const src = `view Feed(id) = [tweet-posted*(id)] => { n: count(tweet-posted*(id)) } @example.owner(team-v)
user -> postTweet(text) @example.owner(team-c)
  --[default]--> [tweet-posted { text }]
extension example { owner Feed team-z }`;
  const r = run(parse(src), [example]);
  const where = r.factSources.example;
  assert.deepEqual([where['view:Feed'].owner.line, where['command:postTweet'].owner.line], [1, 2]);
  assert.deepEqual(r.overlays.example.elements['view:Feed'], { owner: { team: 'team-v' } }); // the inline fact came first
});

test('the inline entries are ordered by where the annotation is written, not by element kind', () => {
  const viewFirst = `view Feed(id) = [tweet-posted*(id)] => { n: count(tweet-posted*(id)) } @example.owner(team-v)
user -> postTweet(text) @example.owner(team-c)
  --[default]--> [tweet-posted { text }]`;
  const commandFirst = `user -> postTweet(text) @example.owner(team-c)
  --[default]--> [tweet-posted { text }]
view Feed(id) = [tweet-posted*(id)] => { n: count(tweet-posted*(id)) } @example.owner(team-v)`;
  assert.deepEqual(Object.keys(run(parse(viewFirst), [example]).overlays.example.elements), ['view:Feed', 'command:postTweet']);
  assert.deepEqual(Object.keys(run(parse(commandFirst), [example]).overlays.example.elements), ['command:postTweet', 'view:Feed']);
});

const quiet = (def) => defineExtension({ namespace: 'quiet', version: '1.0.0', ...def });

test('a loaded extension with no block parser is one error per block at the block\'s line, and check does not throw', () => {
  assert.deepEqual(extFindings(`${MODEL}extension quiet { a }\nextension quiet { b }`, [quiet({})]), [
    { severity: 'error', rule: 'carrier-unsupported', namespace: 'kernel', tier: 'invariant', message: 'Extension quiet has no block parser', line: 4 },
    { severity: 'error', rule: 'carrier-unsupported', namespace: 'kernel', tier: 'invariant', message: 'Extension quiet has no block parser', line: 5 },
  ]);
});

test('a block parser that returns something other than a list is one error at the block\'s line', () => {
  assert.deepEqual(extFindings(`${MODEL}extension quiet { a }`, [quiet({ block: { parse: () => 'nope' } })]), [
    { severity: 'error', rule: 'carrier-unsupported', namespace: 'kernel', tier: 'invariant', message: 'The block parser of quiet must return a list', line: 4 },
  ]);
});

test('a block parser that throws is one parse error at the block\'s line, and what it reported first is dropped', () => {
  const boom = quiet({ block: { parse: (text, ctx) => { ctx.report({ message: 'first', line: 1 }); throw new Error('bad block'); } } });
  assert.deepEqual(extFindings(`${MODEL}\nextension quiet {\n  a\n}\nextension example { note still read }`, [boom, example]), [
    { severity: 'error', rule: 'parse', namespace: 'quiet', tier: 'invariant', message: 'bad block', line: 5 },
  ]);
  assert.deepEqual(run(parse(`${MODEL}extension quiet { a }\nextension example { note still read }`), [boom, example]).overlays.example.statements.map((s) => s.text), ['still read']);
});

test('a block error stays an error under workshop', () => {
  assert.deepEqual(extFindings(`${MODEL}extension example { own x }`, [example], 'workshop').map((f) => f.severity), ['error']);
});

test('without blocks run returns empty overlays for each loaded namespace', () => {
  const r = run(parse(MODEL), [example]);
  assert.deepEqual(r.overlays, { example: { namespace: 'example', elements: {}, statements: [] } });
  assert.deepEqual(r.factSources, { example: {} });
});

test('extension kernel {} parses and counts as not checked, as @kernel.x does', () => {
  assert.equal(blocks('extension kernel {}')[0].namespace, 'kernel');
  assert.deepEqual(unchecked('extension kernel {}'), [['not checked: kernel (1 block); load the kernel extension to check them', 1]]);
});

test('a finding inside a block has no subject, and ends on its own line', () => {
  const f = check(parse(`${MODEL}extension example {\n  own postTweet\n}`), { extensions: [example] }).find((x) => x.namespace === 'example' && x.rule === 'parse');
  assert.deepEqual([f.line, f.endLine, f.subject], [5, 5, null]);
});

test('an ambiguous reference inside a block is the kernel\'s error at that line', () => {
  const src = `context A {\n  user -> save() --[default]--> [a-done { id }]\n}\ncontext B {\n  user -> save() --[default]--> [b-done { id }]\n}\nextension example {\n  owner save team-a\n}`;
  const f = extFindings(src, [example]);
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].namespace, f[0].tier, f[0].line], ['kernel', 'invariant', 8]);
  assert.match(f[0].message, /use an id/);
});
