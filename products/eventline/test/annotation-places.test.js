'use strict';

// Annotations and their values in completion (spec 079 rows 6 to 8, FR-022, FR-023), with the parser as the judge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check, KEYWORDS, ANNOTATION_TABLE, EXPLANATIONS } = require('../lib');
const { placeAt, statementAt, suggest, namesFrom, namesAt } = require('../site/app/complete.js');
const filled = require('./fixtures/annotation-forms.js');

const examples = path.join(__dirname, '..', 'examples');
const TEXTS = [...fs.readdirSync(examples).filter((f) => f.endsWith('.dsl')).map((f) => path.join(examples, f)), path.join(__dirname, 'fixtures', 'every-place.dsl')].map((f) => [path.basename(f), fs.readFileSync(f, 'utf8')]);
const MODEL = 'boundary B(id)\nevent went { id }\nreadmodel V(id) = [went*(id)] => {\n  n: count(went*(id))\n} @arch.op(x=1) @arch.flag\n';

/* The suggestion at | in a text after MODEL, or at ~ where the text itself holds a |. */
function at(tail, more = {}) {
  const mark = tail.includes('~') ? '~' : '|';
  const text = (MODEL + tail).replace(mark, ''), caret = MODEL.length + tail.indexOf(mark);
  return suggest({ text, caret, names: () => namesAt({ text, caret, parse, last: null }), ...more });
}
const labels = (tail, more) => { const r = at(tail, more); return r && r.items.map((i) => i.label); };
const item = (tail, label, more) => at(tail, more).items.find((i) => i.label === label);

for (const [name, text] of TEXTS) {
  test(`wherever ${name} opens a list after "@", each annotation parses there`, () => {
    const names = namesFrom(parse(text));
    let tried = 0;
    for (const m of text.matchAll(/(?<=[)}\]\w])(?=[ \n\],])/g)) {
      const next = `${text.slice(0, m.index)} @${text.slice(m.index)}`;
      const r = suggest({ text: next, caret: m.index + 2, names });
      for (const it of r ? r.items : []) {
        const done = next.slice(0, r.from) + (it.kind === 'annotation' ? filled(it.label) : it.insert) + next.slice(r.to);
        assert.doesNotThrow(() => parse(done), `${it.label} at line ${text.slice(0, m.index).split('\n').length}: ${done.slice(m.index - 30, m.index + 40)}`);
        assert.deepEqual(check(parse(done)).filter((f) => /^(unknown-annotation|confidence-placement|tags-on-recording|optional-on)$/.test(f.rule)), []);
        tried++;
      }
    }
    assert.ok(tried > 20, `${tried} tried`);
  });
}

test('after "@" stands what goes on the statement, without what may be written once and is', () => {
  const command = labels('u -> go(id) @planned @|');
  assert.ok(command.includes('position') && command.includes('split') && !command.includes('planned') && !command.includes('query'));
  assert.ok(!labels('u -> go(id) in B(id) @|').includes('split'), 'its boundary states the split');
  assert.ok(labels('u -> go(id) @note("x") @|').includes('note'), 'a note may be written twice');
  assert.deepEqual(labels('u -> go(id)\n  from [V(id) @strong @|]'), ['eventual', 'fresh', 'optional']);
  assert.deepEqual(labels('u -> go(id)\n  from [V(id) @strong, V(id) @|]'), ['eventual', 'fresh', 'optional', 'strong']);
  assert.deepEqual(labels('u -> go(id)\n  --[default]--> [went { id } @|]'), ['confidence']);
  assert.deepEqual(labels('context X @|'), ['id', 'note']);
  assert.ok(labels('event x { id } @|').includes('tags'));
  assert.ok(labels('policy P = went { id } @|\n  -> w -> go(id)').includes('slice'));
  assert.ok(labels('every 5 minutes @|\n  -> w -> go(id)').includes('slice'));
  assert.ok(labels('from [V(id)] @|\n  -> w -> go(id)').includes('slice'));
  assert.ok(labels('worker w { concurrency: 4 } @|').includes('accept'));
});

test('nothing is offered where the parser takes no annotation', () => {
  for (const tail of ['actor a @| { auth: s }', 'actor @|', 'u -> go(id)\n  on [went(id)] @|', 'u -> go(id)\n  on [went @|]', 'u -> go(id)\n  from [V @|(id)]', 'u -> go(id)\n  from [@|]', 'went { id } -> w -> x @|', 'from @|', 'readmodel W(id) = @|', 'scenario "x" {\n  given [went { id: 1 } @|]\n}', 'system S {\n} @|', 'actor a\na @|', 'u -> go(id) @| in B(id)', 'u -> go(id)\n  from [V(id) as v @|]', 'went @| { id }\n  -> w -> go(id)', 'went { id }\n  from [V(id)] @|\n  -> w -> go(id)', 'system @|', 'publishes @|', 'u -> go(id) @note("@|")', '// @|']) {
    assert.equal(labels(tail), null, tail);
  }
});

test('an annotation is written with its form, unless a bracket is there', () => {
  assert.deepEqual([item('u -> go(id) @sp|', 'split').insert, item('u -> go(id) @sp|', 'split').caretOffset], ['split()', 6]);
  assert.equal(item('u -> go(id) @tr|', 'trigger').insert, 'trigger(type=, name="")');
  assert.equal(item('u -> go(id) @po|', 'position').insert, 'position');
  assert.equal(item('u -> go(id) @sp|(refuse)', 'split').insert, 'split');
  assert.equal(labels('u -> go(id) @po|(refuse)'), null, 'a name that takes no bracket does not go before one');
});

test('inside an annotation stand its words, its keys not yet written, and a key\'s words', () => {
  assert.deepEqual(labels('u -> go(id) @split(|)'), ['refuse', 'accept']);
  assert.deepEqual(labels('u -> go(id) @conflict(|=2)'), ['retry']);
  assert.deepEqual(labels('u -> go(id) @hotspot("Q", |)'), ['kind=', 'category=', 'status=']);
  assert.deepEqual(labels('u -> go(id) @hotspot("Q", kind=request, |)'), ['category=', 'status=']);
  assert.equal(item('u -> go(id) @hotspot("Q", k|=request)', 'kind=').insert, 'kind', 'the "=" is there');
  assert.deepEqual(labels('u -> go(id) @trigger(type=|)'), ANNOTATION_TABLE.trigger.values.type);
  assert.deepEqual(labels('u -> go(id) @trigger(type="|")'), ANNOTATION_TABLE.trigger.values.type);
  for (const free of ['@note(|)', '@note("|")', '@trigger(name=|)', '@nothing(|)', '@nothing(a=|)', '@constructor(|)']) assert.equal(labels(`u -> go(id) ${free}`, { forced: true }), null, free);
});

test('@awaits, @append and @returns offer the names that work there, and the checks accept each', () => {
  const back = 'u -> back(id) @position\n  --[default]--> [went { id }]\nu -> idle(id) @position\n  --[default]--> []\nu -> plain(id)\n  --[default]--> [went { id }]\n';
  const W = (a) => `${back}readmodel W(id) = [went*(id)] => {\n  n: count(went*(id))\n} ${a}`;
  assert.deepEqual(labels(W('@awaits(|)')), ['back']);
  assert.equal(item(W('@awaits(b|)'), 'back').kind, 'command with @position, line 6');
  assert.equal(labels(W('@awaits(back, |)')), null, 'the parser refuses a name twice');
  const own = (a) => `event left { id } @tags(who: id)\nu -> go(id) in B(id) ${a}\n  on [went*(id) as recent, went(id) as twice, left(id) as twice, left*(#who: id)]\n  from [V(id) as v]\n  --[count(recent) > 0]--> [left { id, at: max(id, 1) }, went { id } @confidence(level="low", by="x")]\n  --[id]--> reject NO\n  --[default]--> [done]`;
  assert.deepEqual(labels(own('@append(|)')), ['#who', 'recent', 'went', 'left', 'B']);
  assert.deepEqual(labels(own('@append(#|)')), ['who']);
  assert.deepEqual(at(own('@append(#who, w|)')).items.map((i) => i.insert), ['went']);
  assert.deepEqual(labels('context C {\n  description: x\n  boundary D(id)\n}\nu -> go(id) in C.D(id) @append(|)'), ['D']);
  assert.equal(labels('u -> go(id) @append(|)'), null, 'a command that reads nothing');
  assert.equal(labels('u -> go(id) @returns(|)'), null, 'a command with no branch yet');
  assert.deepEqual(labels('u -> go(id) @returns(|)\n  -[id]-> [went { id }]\n  -[default]-> [done]'), ['went', 'done'], 'the short arrow');
  assert.equal(labels('u -> go(id) @append(|)\n  on [went(id)] @note("open'), null, 'a statement whose end cannot be read');
  for (const place of ['~', 'left | ~', 'Gone { id } from ~']) assert.deepEqual(labels(own(`@returns(${place})`)), ['left', 'went', 'done'], place);
  assert.equal(labels(own('@returns(L~ { id } from left)')), null, 'the name of a shape is new');
  for (const [note, rule] of [['append', 'unknown-append-item'], ['returns', 'unknown-return']]) {
    for (const l of labels(own(`@${note}(|)`))) assert.deepEqual(check(parse(MODEL + own(`@${note}(${l})`))).filter((f) => f.rule === rule), [], l);
  }
});

test('@accept offers the rules the app passes, and @trigger and @slice the names used elsewhere', () => {
  const rules = [{ id: 'own-rule', title: 'What it finds' }, { id: 'other', title: 'x' }];
  assert.deepEqual(at('u -> go(id) @accept(rule="ow|", reason="")', { rules }).items.map((i) => [i.insert, i.about]), [['own-rule', 'What it finds']]);
  assert.equal(at('u -> go(id) @accept(rule="|")'), null, 'an app without the rules');
  assert.equal(labels('u -> go(id) @slice(|"'), null);
  assert.equal(labels('u -> go(id) @slice("|'), null, 'a model with no slices');
  const used = 'u -> a(id) @slice("Lend a tool") @trigger(type=ui, name="Desk")\n  --[default]--> [went { id }]\nu -> go(id) ';
  assert.deepEqual(labels(`${used}@slice("|")`), ['Lend a tool']);
  assert.deepEqual(labels(`${used}@trigger(type=ui, name="|")`), ['Desk']);
  assert.equal(at(`${used}@slice("L|")`).fresh, true, 'a slice may be new, so Enter keeps what is typed');
  for (const none of ['@trigger(type=job, name="|")', '@trigger(type=ui, name=|)', '@slice("Lend a|")', '@story("|")']) assert.equal(labels(used + none, { forced: true }), null, none);
});

test('a namespaced annotation the model uses is offered on the same kind of statement (FR-023)', () => {
  const W = 'readmodel W(id) = [went*(id)] => {\n  n: count(went*(id))\n}';
  assert.deepEqual([item(`${W} @arch.o|`, 'arch.op').insert, item(`${W} @arch.o|`, 'arch.op').kind], ['arch.op()', 'used in this model']);
  assert.equal(item(`${W} @|`, 'arch.flag').insert, 'arch.flag');
  assert.ok(!labels('u -> go(id) @|').includes('arch.op'));
});

test('an app passes the annotations of an extension, and where their values come from (FR-022)', () => {
  const one = (name, values, form = '(|)') => ({ namespace: 'demo', name, on: ['command'], form, about: 'x', values });
  const extensions = [one('says', 'refusals'), one('shows', 'parameters'), one('opens', 'screens'), one('size', ['big', 'small']), one('free', 'text'), one('bare', [], '')];
  const own = (a) => `u -> go(id, n) @trigger(name="Home", type=ui) @trigger(type=cli, name="run") ${a}\n  --[id]--> reject NO\n  --[n]--> reject LATE\n  --[default]--> [went { id }]`;
  const inside = (a) => at(own(a), { extensions, forced: true });
  assert.deepEqual(labels(own('@demo.|'), { extensions }), ['demo.says', 'demo.shows', 'demo.opens', 'demo.size', 'demo.free', 'demo.bare']);
  assert.ok(!labels('readmodel W(id) = [went] => {\n} @|', { extensions }).includes('demo.says'));
  assert.deepEqual(inside('@demo.says(NO="x", |)').items.map((i) => i.insert), ['LATE=""']);
  assert.deepEqual(inside('@demo.shows(|)').items.map((i) => i.label), ['id', 'n']);
  assert.deepEqual(inside('@demo.opens("x", |)').items.map((i) => i.label), ['Home']);
  assert.deepEqual(labels(own('@demo.opens("|")'), { extensions }), ['Home'], 'between quotes, at once');
  assert.equal(inside('@demo.free("|")'), null, 'free text');
  assert.equal(inside('@other.opens("|")'), null, 'an annotation no extension brings');
  assert.deepEqual(inside('@demo.shows(id, |)').items.map((i) => i.label), ['n'], 'a parameter once');
  assert.deepEqual(inside('@demo.size(|)').items.map((i) => i.label), ['big', 'small']);
  assert.equal(inside('@demo.free(|)'), null);
  assert.equal(at('u -> go(id) @demo.opens(|)', { extensions, forced: true }), null, 'a model with no screens');
  assert.equal(at('u -> go(id) @demo.s|<5s>', { extensions }), null, 'not before a bracket it does not take');
  assert.equal(at('u -> go(id) @demo.says(|)', { extensions, forced: true }), null, 'a command that refuses nothing');
  assert.equal(at('u -> go(id) @trigger(type=ui) @demo.opens(|)', { extensions, forced: true }), null, 'a screen with no name');
  assert.equal(at(own('@demo.sa|'), { extensions }).items[0].about, 'x', 'its sentence comes with it');
});

test('an extension the app passes takes the place of the same name used in the model', () => {
  const extensions = [{ namespace: 'arch', name: 'op', on: ['view'], form: '(x=|)', about: 'x', values: [] }];
  assert.deepEqual(at('readmodel W(id) = [went*(id)] => {\n  n: count(went*(id))\n} @arch.o|', { extensions }).items.map((i) => [i.insert, i.kind]), [['arch.op(x=)', 'annotation']]);
});

test('a keyword the table marks as outside is refused inside a context, and every other is taken', () => {
  for (const k of KEYWORDS) {
    const inside = `${k.setup ? `${k.setup}\n` : ''}context Around {\n  description: x\n  ${k.sample.replace(/\n/g, '\n  ')}\n}`;
    let taken = true;
    try { parse(inside); } catch { taken = false; }
    if (k.outside) assert.equal(taken, false, k.word);
    else if (!k.setup) assert.equal(taken, true, k.word);
  }
});

test('a name the top level and a context both define is offered both ways from another context', () => {
  const text = 'boundary Till(id)\ncontext C {\n  description: x\n  boundary Till(id, k)\n}\ncontext D {\n  description: y\n  u -> go(id) in T\n    --[default]--> [went { id }]\n}\n';
  const caret = text.indexOf('in T\n') + 4;
  const names = namesFrom(parse(text.replace(' in T\n', '\n')));
  assert.deepEqual(suggest({ text, caret, names }).items.map((i) => i.label), ['C.Till(id, k)', 'Till(id)']);
});

test('an event list with no indentation stays one statement', () => {
  const text = 'u -> go(id)\n--[default]--> [\nwent { id },\ndone { id }\n]\nwent { id }\n-> w -> go(id)\n';
  assert.equal(statementAt(text, text.indexOf('done')).start, 0);
  const broken = 'u -> go(id)\n  --[default]--> [\nwent { id }\n  -> w -> go(id)\n';
  assert.equal(statementAt(broken, broken.indexOf('went') + 2).start, broken.indexOf('went'), 'a policy still ends a broken list');
});

test('a dotted read model is written whole in a guard, and a "{" in a note does not open the context', () => {
  assert.deepEqual(labels('u -> go(id)\n  from [C.V(id)]\n  --[C|'), ['C.V']);
  const text = 'context C @note("a { b") {\n  description: x\n  u -> go(id)\n}\n';
  assert.equal(statementAt(text, text.indexOf('go(')).context, 'C');
  assert.equal(statementAt(text, text.indexOf('b")')).word, 'context');
  assert.equal(placeAt('context C // {\n', 14).place, null);
});

test('a keyword and an annotation come with their sentence once the app has them, and every one has one', () => {
  const about = EXPLANATIONS;
  assert.deepEqual(Object.keys(about.annotations), Object.keys(ANNOTATION_TABLE));
  assert.deepEqual(Object.keys(about.keywords).sort(), KEYWORDS.map((k) => k.word).sort());
  assert.equal(item('u -> go(id) @po|', 'position', { about }).about, about.annotations.position);
  assert.equal(item('\nflo|', 'flow', { about }).about, about.keywords.flow);
  assert.equal(item('\nflo|', 'flow').about, undefined);
  assert.equal(item('u -> go(id) in |', 'B(id)', { about, forced: true }).about, undefined);
  for (const text of [...Object.values(about.annotations), ...Object.values(about.keywords)]) assert.match(text, /^[A-Z][^.]*[^.\s]\.$/, text);
});

test('a word that stands elsewhere only in prose is not a whole name yet', () => {
  const text = 'event invoice-opened { id }\nu -> go(id) @slice("Refund an invoice")\n  --[the invoice is paid]--> reject PAID\n  --[default]--> [invoice]\n';
  const ask = (t) => suggest({ text: t, caret: t.indexOf('> [invoice') + 10, names: namesFrom(parse(t)) });
  assert.deepEqual(ask(text).items.map((i) => i.label), ['invoice-opened']);
  assert.equal(ask(`${text}readmodel V(id) = [invoice] => { id }\n`), null, 'and it is one once something else names it');
});
