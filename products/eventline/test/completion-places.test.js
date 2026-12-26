'use strict';

// Completion against the real parser (spec 079 SC-001, SC-002): every suggestion, at every word of every example, parses and brings no wrong-kind finding.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { parse, check, KEYWORDS } = require('../lib');
const filled = require('./fixtures/annotation-forms.js');
const { statementAt, placeAt, suggest, namesFrom, namesAt, SNIPPETS } = require('../site/app/complete.js');

const examples = path.join(__dirname, '..', 'examples');
const EVERY = fs.readFileSync(path.join(__dirname, 'fixtures', 'every-place.dsl'), 'utf8');
const MODELS = [...fs.readdirSync(examples).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(examples, f), 'utf8')]), ['every-place.dsl', EVERY]];

// The kinds data-model.md lists for each place, as each option says its own.
const NAME = (...kinds) => new RegExp(`^(?:${kinds.join('|')})(?:, line \\d+)?$`);
const KINDS = {
  start: NAME('actor', 'service', 'event', 'snippet'), arrow: NAME('worker', 'service'), trigger: NAME('event'), event: NAME('event'), published: NAME('event'),
  'read model': NAME('read model'), boundary: NAME('boundary'), command: NAME('command'), worker: NAME('worker', 'service'),
  step: NAME('command', 'read model', 'policy'), parameter: /^parameter$/, field: /^(?:field of [\w-]+|parameter)$/, tag: /^tag of [\w-]+$/,
  guard: /^(?:alias of [\w-]+|read here|parameter|guard)$/, refusal: /^refusal$/, annotation: /^(?:annotation|used in this model)$/, 'annotation key': /^(?:(?:key|value) of @[\w.-]+|command with @position(?:, line \d+)?|tag read here|alias of [\w-]+|read here|boundary|recorded here)$/, 'annotation value': /^value of \w+$/, 'annotation name': /^(?:screen|slice)$/, type: /^type$/, 'service kind': /^service kind$/,
};
const WRONG_KIND = new Set(['on-facts', 'from-facts', 'view-from-view', 'unknown-boundary', 'unknown-context', 'flow-step', 'unknown-await', 'scenario-unknown-event', 'ambiguous-name']);
const wrongKind = (model) => check(model).filter((f) => WRONG_KIND.has(f.rule)).map((f) => f.message).sort();

/* Each word of a text: [start, end]. */
const words = (text) => [...text.matchAll(/[A-Za-z_][\w-]*/g)].map((m) => [m.index, m.index + m[0].length]);

/* The text with one option taken; an annotation's form is filled, in place of brackets that belonged to another. */
function inserted(cut, p, r, it, command) {
  if (p.place === 'annotation key' && it.kind.startsWith('key') && !/^\s*=/.test(cut.slice(r.to))) return `${cut.slice(0, r.from)}${it.insert}x${cut.slice(r.to)}`;
  if (p.place !== 'annotation' || it.kind !== 'annotation') return cut.slice(0, r.from) + it.insert + cut.slice(r.to);
  return cut.slice(0, r.from) + filled(it.label).replace('(go)', `(${command})`) + cut.slice(r.to).replace(/^(?:\((?:"[^"]*"|\([^()]*\)|[^()"])*\)|<[^>]*>)/, '');
}

for (const [name, text] of MODELS) {
  test(`every suggestion at every word of ${name} parses, fits its place and names the right kind of thing`, () => {
    const names = namesFrom(parse(text));
    const before = wrongKind(parse(text));
    const command = (parse(text).commands.find((c) => c.position) || { name: 'go' }).name; // the one @awaits can name
    let tried = 0;
    for (const [a, b] of words(text)) {
      const cut = text.slice(0, a) + text.slice(b);
      const p = placeAt(cut, a);
      const r = suggest({ text: cut, caret: a, names, forced: true });
      // Taking away @position is a finding of its own, so another annotation there is compared with a plain note.
      const base = p.place === 'annotation' && r ? wrongKind(parse(inserted(cut, p, r, { label: 'note', kind: 'annotation' }))) : before;
      for (const it of r ? r.items : []) {
        const next = inserted(cut, p, r, it, command);
        const what = `${p.place} "${it.insert}" for "${text.slice(a, b)}" at line ${text.slice(0, a).split('\n').length}`;
        assert.match(it.kind, KINDS[p.place], what);
        let model;
        assert.doesNotThrow(() => { model = parse(next); }, what);
        assert.deepEqual(wrongKind(model).filter((m) => !base.includes(m)), [], what);
        if (p.place === 'annotation key') assert.deepEqual(check(model).filter((f) => /^unknown-(?:append-item|return)$/.test(f.rule)), [], what);
        tried++;
      }
    }
    assert.ok(tried > 20, `${tried} suggestions tried`);
  });
}

test('the model with every place reaches every place', () => {
  const seen = new Set(words(EVERY).map(([a, b]) => placeAt(EVERY.slice(0, a) + EVERY.slice(b), a).place));
  seen.add(placeAt(`${EVERY}\ntool-reserved -> `, EVERY.length + 18).place);
  assert.deepEqual([...Object.keys(KINDS)].filter((k) => !seen.has(k)), []);
});

test('every template offered on an empty line parses there with its placeholder filled', () => {
  const sample = (s) => (KEYWORDS.find((k) => s.insert === `${k.word} `) || {}).sample || s.insert.slice(0, s.caretOffset) + 'zz' + s.insert.slice(s.caretOffset);
  let tried = 0;
  for (const [name, text] of MODELS) {
    for (const m of text.matchAll(/\n(?=\n|$)/g)) {
      const at = m.index + 1;
      const all = SNIPPETS.map((s) => suggest({ text: text.slice(0, at) + s.label.slice(0, 2) + text.slice(at), caret: at + 2, names: [], forced: true }));
      for (const it of new Set(all.flatMap((r) => (r ? r.items : [])))) {
        const next = `${text.slice(0, at)}${sample(it)}\n${text.slice(at)}`;
        assert.doesNotThrow(() => parse(next), `${name} line ${text.slice(0, at).split('\n').length}: ${it.label}`);
        tried++;
      }
    }
  }
  assert.ok(tried > 100, `${tried} templates tried`);
});

test('with a statement cut short at any word or bracket, the other statements keep their names (SC-002)', () => {
  let all = 0, kept = 0;
  for (const [, text] of MODELS) {
    let at = 0;
    for (const line of text.split('\n')) {
      for (const m of /^\s*\/\//.test(line) ? [] : line.matchAll(/[\w)\]}]\b|[[{(@]|, /g)) {
        const caret = at + m.index + m[0].length;
        const cut = text.slice(0, caret) + text.slice(at + line.length);
        all++;
        if (namesAt({ text: cut, caret, parse, last: null }).length) kept++;
      }
      at += line.length + 1;
    }
  }
  assert.ok(kept / all >= 0.98, `${kept} of ${all}`);
});

/* What the caret, written |, is offered after the model with every place. */
function at(tail, { forced = false, model = EVERY, last = null } = {}) {
  const i = tail.indexOf('|');
  const text = model + tail.slice(0, i) + tail.slice(i + 1);
  const caret = model.length + i;
  const r = suggest({ text, caret, forced, names: () => namesAt({ text, caret, parse, last }) });
  return r && r.items.map((it) => it.label);
}

test('each place offers what belongs there, on a line that is not finished (spec 079 rows 1 to 5 and 9)', () => {
  assert.deepEqual(at('Member -> swap(toolId) in L|'), ['Loan(toolId)']);
  assert.equal(at('Member -> swap(toolId)\n  from [to|'), null);
  assert.deepEqual(at('Member -> swap(toolId)\n  from [My|'), ['MyLoans']);
  assert.deepEqual(at('Member -> swap(toolId)\n  --[default]--> [tool-reserved { me|'), ['memberId']);
  assert.deepEqual(at('tool-reserved { toolId } -> Mailer -> re|'), ['reserveTool(toolId, memberId, note)', 'returnTool(toolId, memberId)']);
  assert.deepEqual(at('Member -> swap(toolId)\n  on [tool-reserved*(toolId) as held]\n  --[co|'), ['count(held)']);
  assert.deepEqual(at('Member -> swap(toolId: te|'), ['text']);
  assert.deepEqual(at('tool-reserved -> M|'), ['Mailer']);
  assert.equal(at('Member -> M|'), null, 'after an actor the name is a new command');
});

test('an option says what it is and where it is declared', () => {
  const kinds = (tail) => { const text = EVERY + tail; return suggest({ text, caret: text.length, names: namesFrom(parse(EVERY)), forced: true }).items.map((i) => i.kind); };
  assert.deepEqual(kinds('Member -> swap(toolId) in L'), ['boundary, line 10']);
  assert.deepEqual(kinds('Member -> swap(a)\n  --[x]--> [tool-returned { '), ['field of tool-returned', 'field of tool-returned', 'parameter']);
  assert.deepEqual(kinds('Member -> swap(a)\n  on [tool-returned*(a) as back]\n  --['), ['alias of tool-returned', 'parameter', 'guard']);
});

test('an event\'s braces offer its fields, then the parameters, without those written on either side', () => {
  assert.deepEqual(at('Member -> swap(toolId, why)\n  --[x]--> [tool-reserved { toolId, |, at }]', { forced: true }), ['memberId', 'why']);
  assert.equal(at('Member -> swap(a)\n  on [MyLoans(a)]\n  --[x]--> [audited]\nMember -> other(a)\n  on [MyL|', { forced: true }), null, 'a read model listed in on by mistake is not offered as an event');
  assert.deepEqual(at('Member -> swap(toolId)\n  --[x]--> [never-seen { |', { forced: true }), ['toolId']);
  assert.deepEqual(at('tool-reserved { | } -> Mailer -> sendNotice(toolId)', { forced: true }), ['toolId', 'memberId', 'at']);
  assert.equal(at('Member -> swap(toolId)\n  --[x]--> [tool-reserved { at: |', { forced: true }), null, 'a value is free text');
});

test('tags, tag values and types have their places', () => {
  assert.deepEqual(at('Member -> swap(a, b)\n  on [tool-reserved*(#|)]', { forced: true }), ['tool', 'member']);
  assert.deepEqual(at('Member -> swap(a, b)\n  on [tool-reserved*(#tool: |)]', { forced: true }), ['a', 'b']);
  assert.deepEqual(at('Member -> swap(a, b)\n  on [tool-reserved*(#tool: sorted(a, |))]', { forced: true }), ['a', 'b']);
  assert.equal(at('readmodel R(a) = [tool-reserved*(#|)]', { forced: true }), null, 'a read model has no tag query');
  assert.deepEqual(at('Member -> swap(a: list[te|'), ['text']);
});

test('default and always are offered alone in a guard, once, and always only where the parser takes it', () => {
  const guard = (tail) => (at(tail, { forced: true }) || []).filter((l) => l === 'default' || l === 'always');
  assert.deepEqual(guard('Member -> swap(a)\n  --[x]--> reject NO\n  --[|]--> [tool-returned]'), ['default', 'always']);
  assert.deepEqual(guard('Member -> swap(a)\n  --[|]--> [tool-returned]'), ['default']);
  assert.deepEqual(guard('Member -> swap(a)\n  --[x]--> [tool-returned]\n  --[|]--> reject NO'), ['default']);
  assert.deepEqual(guard('Member -> swap(a)\n  --[default]--> [tool-returned]\n  --[|]--> [audited]'), ['always']);
  assert.deepEqual(guard('Member -> swap(a)\n  --[x]--> [tool-returned]\n  --[a > |]--> [audited]'), []);
  assert.deepEqual(guard('Member -> swap(a)\n  --[always]--> [tool-returned]\n  --[|]--> [audited]'), ['default']);
  assert.deepEqual(guard('tool-returned\n  --[x]--> [audited]\n  --[|]--> [audited]'), ['default']);
});

test('names of other contexts are written so they are reached', () => {
  const two = 'context A {\n  readmodel Cart(id) = [a-done*(id)] => { id }\n}\ncontext B {\n  readmodel Cart(id) = [b-done*(id)] => { id }\n  user -> see(id)\n    from [|]\n}\n';
  const there = (text) => at(text, { forced: true, model: '' });
  assert.deepEqual(there(two), ['Cart']);
  assert.deepEqual(there(two.replace('  user -> see(id)\n    from [|]\n}', '}\nuser -> see(id)\n  from [Ca|]')), ['A.Cart', 'B.Cart']);
  assert.deepEqual(there(two.replace('[|]', '[A.|]')), ['Cart']);
  assert.equal(there(two.replace('[|]', '[C.|]')), null);
  assert.equal(at('Member -> swap(a)\n  --[x.|', { forced: true }), null);
  assert.equal(at('Member -> swap(a) in N|.Notice(a)'), null, 'a context\'s name is not offered');
});

test('nothing is offered where a name is declared, in free text, comments and numbers, or outside every statement', () => {
  for (const tail of ['boundary L|', 'Member -> M|(a)', 'actor M|', 'flow X "M|', 'Member -> swap(a) // M|', 'Member -> swap(a) @note("M|', 'Member -> swap(a) @planned M|', 'Member -> swap(a) @trigger(M|',
    'Member -> swap(a)\n  on [tool-reserved*(toolId, window: 5m|', '/* M|', 'scenario "x" {\n  when M|\n}', 'scenario "x" {\n  Given a M|\n}', 'Member -> swap(a) in Loan(a) @id(x) M|', 'context Q {\n  description: M|\n}', '--[M|', 'policy P = M|',
    'readmodel R(a) = [tool-reserved(a)] -> M|', 'tool-reserved -> Mailer -> sendNotice(a) in L|', 'Member -> swap(a) @id(x) in L|', 'constructor|', 'Member -> constructor|', 'system S { M|', 'Member -> a(b(M|', 'Member -> a(b)\n  on [tool-reserved{M|', 'Member -> a(b)\n  from [MyLoans[M|', 'Member -> a(b)\n  --[x]--> [audited(M|', 'tool-reserved --[x]--> reject T|', 'Member -> a(b) reject T|', '  }|']) assert.equal(at(tail), null, tail);
  assert.equal(at('|actor X', { forced: true }), null, 'before a keyword that is there');
});

test('a bracket left open ends where a statement no deeper starts, also inside a context', () => {
  const names = namesFrom(parse(EVERY));
  const there = (tail) => { const i = tail.indexOf('|'); const r = suggest({ text: tail.replace('|', ''), caret: i, names }); return r && r.items.map((it) => it.label); };
  assert.deepEqual(there('Member -> a(\nMember -> b(x) in L|'), ['Loan(toolId)']);
  assert.deepEqual(there('context C {\n  Member -> a(x)\n    --[x]--> [e {\n  Member -> b(x) in L|\n}'), ['Loan(toolId)']);
  assert.deepEqual(there('actor A\n    Member -> b(x) in L|'), ['Loan(toolId)'], 'a deeper line that reads like a statement is one');
  assert.deepEqual(there('Member -> a(\n// see https://x.y ) {\n  b, c: "x) y") in L|'), ['Loan(toolId)'], 'comments and strings hold no brackets');
  assert.deepEqual(there('Member -> a(b)\n  --[x]--> [e]\nscenario "s" {\n  prose (\n}\n  Member -> b(x) in L|'), ['Loan(toolId)'], 'a closed scenario ends');
  assert.deepEqual(there('scenario "never closed" {\n  given [\nMember -> b(x) in L|'), ['Loan(toolId)']);
  assert.deepEqual(there('context C { Member -> a(x) --[default]--> [e] }\nLi|'), ['Librarian']);
  assert.equal(there('Member -> a(\nL|'), null, 'a bare word may still belong to the bracket');
});

test('a second broken statement leaves the names of the last model that parsed', () => {
  const last = parse(EVERY);
  assert.deepEqual(at('Member -> a(\nMember -> b(x) in L|', { model: '', last }), ['Loan(toolId)']);
  assert.equal(at('Member -> a(\nMember -> b(x) in L|', { model: '' }), null);
  assert.deepEqual(namesAt({ text: ')', caret: 0, parse, last: null }), []);
});

test('a flow step that would name two things is not offered', () => {
  const twice = 'user -> Buy(id)\n  --[default]--> [bought { id }]\nreadmodel Buy(id) = [bought*(id)] => { id }\nreadmodel Bag(id) = [bought*(id)] => { id }\n';
  assert.deepEqual(at('flow F { B|', { model: twice }), ['Bag']);
});

test('a refusal written in the statement itself is offered again, but not the one being typed', () => {
  assert.deepEqual(at('Member -> swap(a)\n  --[x]--> reject TOO_LATE\n  --[y]--> reject T|'), ['TAKEN', 'TOO_LATE']);
});

test('a name with its brackets already there is inserted without them', () => {
  assert.deepEqual(at('Member -> swap(toolId) in L|(toolId)'), ['Loan']);
});

test('a service kind opens at once, and an empty word elsewhere does not', () => {
  assert.equal(at('service S { kind: |').length, 4);
  assert.equal(at('Member -> swap(toolId) in |'), null);
});

test('the file works as a script tag, with the parser\'s package and the editing help as globals', () => {
  const root = { eventline: require('../lib'), EventlineEditing: require('../site/app/editing.js') };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'app', 'complete.js'), 'utf8'), root, { filename: pathToFileURL(path.join(__dirname, '..', 'site', 'app', 'complete.js')).href });
  const text = '/* a */ service S { kind: ';
  assert.deepEqual([...root.EventlineComplete.suggest({ text, caret: text.length, names: [] }).items].map((i) => i.label), ['api', 'gateway', 'scheduler', 'worker']);
});

test('no line of any example opens a list where it ends, so Enter always starts the next line', () => {
  for (const [name, text] of MODELS) {
    let end = -1;
    for (const line of text.split('\n')) {
      end += line.length + 1;
      const soFar = text.slice(0, end);
      if (line.trim()) assert.equal(suggest({ text: soFar, caret: end, names: () => namesAt({ text: soFar, caret: end, parse, last: null }) }), null, `${name}: ${line}`);
    }
  }
});

test('text that is half there never breaks the list', () => {
  const ask = (text, caret) => suggest({ text, caret, names: () => namesAt({ text, caret, parse, last: null }) });
  assert.equal(ask('on [* a', 7), null);
  assert.equal(ask('Member -> swap(a)\n  on [* as b', 30), null);
  // a context whose bracket is on the next line still holds its members
  const text = 'context Tools\n{\n  Member -> swap(a)\n}\n';
  assert.equal(statementAt(text, text.indexOf('swap')).context, 'Tools');
  assert.equal(ask('context\n{\n  Member -> swap(a)', 12), null);
  assert.equal(ask('Member -> swap(a: idx)', 20), null); // the caret inside a word
  for (const [name, model] of MODELS) {
    for (let i = 0; i < model.length; i += 7) {
      const cut = model.slice(0, i) + model.slice(i + 11);
      assert.doesNotThrow(() => ask(cut, i), `${name} without ${JSON.stringify(model.slice(i, i + 11))}`);
    }
  }
});

test('a name that is finished keeps no list open for a longer one, unless it is asked for', () => {
  const model = 'Member -> a(b)\n  --[x]--> reject TAKEN_BY_OTHER\nMember -> c(b)\n  --[x]--> reject TAKEN\nMember -> d(b)\n  --[x]--> reject ';
  const ask = (word, forced) => suggest({ text: model + word, caret: (model + word).length, forced, names: () => namesAt({ text: model + word, caret: (model + word).length, parse, last: null }) });
  assert.equal(ask('TAKEN'), null);
  assert.deepEqual(ask('TAKE').items.map((i) => i.label), ['TAKEN', 'TAKEN_BY_OTHER']);
  assert.deepEqual(ask('TAKEN', true).items.map((i) => i.label), ['TAKEN_BY_OTHER']);
  assert.deepEqual(ask('TAKEN_').items.map((i) => i.label), ['TAKEN_BY_OTHER']);
});

test('a rule after one that records events starts with a worker', () => {
  const place = (text) => placeAt(text, text.length).place;
  assert.equal(place('tool-reserved { a }\n  -> [audited { a }]\n  -> '), 'worker');
  assert.equal(place('tool-reserved { a }\n  -> mailer -> '), 'command');
});

test('words of a comment among the parameters are not offered', () => {
  assert.deepEqual(at('Member -> swap(\n  toolId, // the tool, the one that was lent (its barcode)\n  day /* the day */\n)\n  --[default]--> [tool-swapped { t|'), ['toolId']);
});

test('a name defined in two contexts comes with the keys and line of the one the caret sees', () => {
  const ask = (marked) => {
    const whole = 'context A {\n  boundary Cart(cartId)\n}\ncontext B {\n  boundary Cart(memberId, day)\n  ' + marked;
    const caret = whole.indexOf('|'), text = whole.replace('|', '');
    return suggest({ text, caret, names: () => namesAt({ text, caret, parse, last: null }) }).items.map((i) => `${i.insert} ${i.kind}`);
  };
  assert.deepEqual(ask('user -> open(memberId, day) in C|\n}'), ['Cart(memberId, day) boundary, line 5']);
  assert.deepEqual(ask('user -> open(cartId) in A.C|\n}'), ['Cart(cartId) boundary, line 2']);
  assert.deepEqual(ask('}\nuser -> open(memberId, day) in C|'), ['A.Cart(cartId) boundary, line 2', 'B.Cart(memberId, day) boundary, line 5']);
});

test('the list says where the word may be a new name', () => {
  const fresh = (tail) => { const text = `${EVERY}\n${tail}`; return suggest({ text, caret: text.length, names: namesFrom(parse(EVERY)) }).fresh; };
  for (const tail of ['tool', 'Member -> swap(a)\n  --[default]--> [tool', 'Member -> swap(a)\n  --[x]--> reject T', 'Member -> swap(a: da']) assert.equal(fresh(tail), true, tail);
  for (const tail of ['Member -> swap(a) in L', 'service S { kind: w']) assert.equal(fresh(tail), false, tail);
});
