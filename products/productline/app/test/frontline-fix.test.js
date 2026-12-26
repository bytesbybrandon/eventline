// Spec 081 FR-002 to FR-010: every corrective action on the real engine, on each fixture and example, on awkward shapes and on text edited by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runFrontline } from '../src/lib/frontline.ts';
import { openGaps } from '../src/lib/frontline-gaps.ts';
import { changeBetween, placeOf, settle, suggestionFor, wordsAfter } from '../src/lib/frontline-fix.ts';

const at = (p) => new URL(p, import.meta.url);
const folders = ['../../../frontline/test/fixtures/', '../../../eventline/examples/', '../src/examples/frontline/'];
const files = folders.flatMap((d) => fs.readdirSync(at(d)).filter((f) => f.endsWith('.dsl')).map((f) => [d.split('/').at(-2) + '/' + f, fs.readFileSync(at(d + f), 'utf8')]));
const BASE = 'system A { event-naming: kebab }\nactor P { auth: session }\nservice B { kind: worker }\ncontext C {\n  boundary J(id)\n';
const UI = '    @trigger(type=ui, name="S")\n';
const REST = '    --[a]--> reject NO\n    --[b]--> reject BAD\n    --[default]--> [went { x }]\n';
const WORDS = 'Say "no", then \\ stop. (Really) // yes';

const asksFor = (gap, seen) => ({
  'unoffered-command': [{ put: '' }, ...seen.drawn.filter((s) => s.stated).map((s) => ({ put: s.name }))],
  'unshown-read-model': [{ put: '' }, { projection: true }],
  'unmessaged-refusal': [{ words: WORDS }],
  'list-without-empty': [{ words: WORDS }],
  'stale-front-fact': [{ remove: true }],
})[gap.rule];
const messages = (r) => r.drawn.flatMap((s) => s.parts).flatMap((p) => (p.refusals ?? []).filter((x) => x.message !== null).map((x) => `${p.name} ${x.code} ${x.message}`));

/** Does every action on every gap; gives back the ones that had no safe place. FR-003 and FR-004 are checked here, apart from the code's own judge. */
function every(name, text) {
  const seen = runFrontline(text);
  assert.ok(seen.ok, `${name}: ${seen.message}`);
  const refused = [];
  for (const gap of openGaps(seen)) {
    for (const ask of asksFor(gap, seen)) {
      const what = `${name} ${gap.key} line ${gap.line} ${JSON.stringify(ask)}`;
      const r = settle(text, seen, gap, ask);
      if (!r.ok) {
        assert.ok(r.copy.length && r.copy.every((c) => c.line), what);
        refused.push(`${gap.rule} ${gap.name}`);
        continue;
      }
      const now = runFrontline(r.text);
      assert.ok(now.ok, what);
      const same = (x) => openGaps(x).filter((g) => g.rule === gap.rule && g.name === gap.name && g.element === gap.element).length;
      assert.ok(same(now) < same(seen), `${what}: the gap is gone`);
      assert.ok(now.counts.errors <= seen.counts.errors, what);
      const [was, is] = [text.split('\n'), r.text.split('\n')];
      if (gap.rule === 'stale-front-fact') {
        assert.ok(was.length - is.length <= 1 && was.filter((l) => !is.includes(l)).length <= 1, what);
      } else {
        const added = is.filter((l) => !was.includes(l));
        const changed = was.filter((l) => !is.includes(l));
        assert.ok(changed.length <= 1 && changed.every((l) => l.includes('@front.message(')), `${what}: ${changed}`);
        if (!changed.length) {
          const left = [...is];
          for (const l of added) left.splice(left.indexOf(l), 1);
          const lost = left.length - was.length; // a new line can read as one that was there
          assert.ok(lost >= 0 && left.length + added.length === is.length, what);
          if (!lost) assert.deepEqual(left, was, `${what}: every other line as it was`);
        }
      }
      for (const m of messages(seen)) assert.ok(messages(now).includes(m), `${what}: lost "${m}"`);
      if (ask.words) assert.ok(r.text.includes('Say \\"no\\", then \\\\ stop. (Really) // yes'), what);
      const c = changeBetween(text, r.text);
      assert.equal(text.slice(0, c.from) + c.insert + text.slice(c.to), r.text);
      const back = changeBetween(r.text, text);
      assert.equal(r.text.slice(0, back.from) + back.insert + r.text.slice(back.to), text);
    }
  }
  return refused;
}

for (const [name, text] of files) {
  test(`${name}: every action settles its gap and changes nothing else (FR-003, FR-004)`, () => {
    // Two commands of one name share the engine's facts, so the leftover it reports is on the other one's line.
    assert.deepEqual(every(name, text), name === 'fixtures/dup.dsl' ? ['stale-front-fact AMOUNT_INVALID'] : []);
  });
}

const SHAPES = {
  'parameters over lines': [`  P -> go(\n    x: text,\n    y: text\n  )\n    in J(x)\n${UI}${REST}`, []],
  'boundary on its own line': [`  P -> go(x: text)\n    in J(x)\n${REST}`, []],
  'block comment after the name': [`  /* P -> go(x)\n */ P -> go(x: text) /* a\n b */\n${UI}${REST}`, []],
  'a comment that looks like the message': [`  P -> go(x: text) // @front.message(OLD="c")\n${UI}    // @front.message(OLD="c")\n    @front.message(OLD="o") // keep me\n${REST}`, []],
  'the same code in a comment on the line': [`  P -> go(x: text)\n${UI}    /* @front.message(OLD="c") */ @front.message(OLD="o")\n${REST}`, ['unmessaged-refusal BAD', 'unmessaged-refusal NO', 'stale-front-fact OLD']],
  'two messages': [`  P -> go(x: text)\n${UI}    @front.message(NO="n")\n    @front.message(BAD="b")\n${REST}`, []],
  'message over lines': [`  P -> go(x: text)\n${UI}    @front.message(NO="n",\n      OLD="o")\n${REST}`, ['unmessaged-refusal BAD', 'stale-front-fact OLD']],
  'a whole command on one line': ['  P -> go(x: text) @trigger(type=ui, name="S") --[a]--> reject NO --[default]--> [went { x }]\n', ['unmessaged-refusal NO']],
  'two read models on one line': [`  P -> go(x: text)\n${UI}    --[default]--> [went { x }]\n  readmodel V(x: text) = [went(x)] => { x: text } readmodel W(x: text) = [went(x)] => { x: text }\n`, ['unshown-read-model V', 'unshown-read-model V']],
  'a read model over lines with comments': [`  P -> go(x: text)\n${UI}    --[default]--> [went { x }]\n  readmodel V(x: text) = [went(x)] => {\n    x: text // c }\n  } @query(returns=list) // tail\n${UI}    // note\n  readmodel W(x: text) = [went(x)] => {\n    x: text\n  }\n`, []],
  'a leftover on a service, which no screen draws': [`  B -> go(x: text)\n    @front.message(OLD="o")\n${REST}`, []],
  'tabs and no space': [`\tP->go(x:text)\n\t\t@trigger(type=ui,name="S")\n\t\t--[a]-->reject NO\n\t\t--[default]-->[went{x}]\n`, []],
};
for (const [name, [body, refused]] of Object.entries(SHAPES)) {
  test(`${name}: settled, or the text stays and the line is shown (FR-003, FR-005)`, () => {
    assert.deepEqual(every(name, `${BASE}${body}}\n`).sort(), refused.sort());
  });
}

test('the same code or name twice: each action settles its own (edge cases)', () => {
  const text = `${BASE}  P -> go(x: text)\n${UI}${REST}  P -> run(x: text)\n${UI}${REST}}\n`;
  const seen = runFrontline(text);
  const [, second] = openGaps(seen).filter((g) => g.name === 'NO');
  const now = settle(text, seen, second, { words: 'w' });
  assert.match(now.text, /-> run\(x: text\)\n {4}@front\.message\(NO="w"\)/);
  assert.deepEqual(openGaps(runFrontline(now.text)).filter((g) => g.name === 'NO').map((g) => g.element), ['go']);
});

test('text edited by hand between actions settles down to nothing the actions can close', () => {
  let text = files.find(([n]) => n === 'frontline/billing.dsl')[1].replace('actor Customer', '// mine\n\n\nactor Customer');
  for (let i = 0; i < 20; i++) {
    const seen = runFrontline(text);
    const [gap] = openGaps(seen);
    if (!gap) break;
    const r = settle(text, seen, gap, asksFor(gap, seen)[0]);
    assert.ok(r.ok, gap.key);
    text = i % 2 ? r.text : `${r.text}\n// line ${i}`;
  }
  assert.deepEqual(openGaps(runFrontline(text)), []);
});

test('a suggestion is written whole, in one step, and says what it uncovered (FR-002, FR-008)', () => {
  const text = files.find(([n]) => n === 'fixtures/billing.dsl')[1];
  const seen = runFrontline(text);
  const gap = openGaps(seen).find((g) => g.name === 'refundInvoice');
  assert.deepEqual(suggestionFor(seen.drawn, gap).parts.map((p) => p.name), ['InvoiceStatus', 'refundInvoice']);
  const r = settle(text, seen, gap, { put: '' });
  const drawn = runFrontline(r.text).drawn.filter((s) => s.name === 'InvoiceStatusScreen');
  assert.deepEqual(drawn.map((s) => [s.stated, s.parts.map((p) => p.name)]), [[true, ['refundInvoice', 'InvoiceStatus']]]);
  assert.match(wordsAfter(r, { put: '' }), /^Wrote 2 lines\. 7 gaps before, 5 now\. 1 new gap: ALREADY_REFUNDED on InvoiceStatusScreen has no message/);
});

test('a suggestion whose first places do not all hold is still written, one line at a time', () => {
  const text = `${BASE}  P -> go(\n    x: text\n  )\n    --[default]--> [went { x }]\n  readmodel V(x: text) = [went(x)] => {\n    x: text\n  }\n}\n`;
  const seen = runFrontline(text);
  const r = settle(text, seen, openGaps(seen).find((g) => g.element === 'V'), { put: '' });
  assert.equal(r.wrote, 2);
  assert.deepEqual(runFrontline(r.text).drawn.map((s) => [s.stated, s.parts.length]), [[true, 2]]);
});

test('when one part of a suggestion has no safe place, nothing is written and every line is shown', () => {
  const text = `${BASE}  P -> go(x: text) --[default]--> [went { x }]\n  readmodel V(x: text) = [went(x)] => {\n    x: text\n  }\n}\n`;
  const seen = runFrontline(text);
  const r = settle(text, seen, openGaps(seen).find((g) => g.element === 'V'), { put: '' });
  assert.deepEqual(r, { ok: false, copy: [{ where: 'Add under V', line: '@trigger(type=ui, name="VScreen", part="V")' }, { where: 'Add under go', line: '@trigger(type=ui, name="VScreen", part="go")' }] });
});

test('a leftover that empties its line takes the line with it (FR-004)', () => {
  const text = `${BASE}  P -> go(x: text)\n${UI}    @front.message(OLD="o")\n    --[default]--> [went { x }]\n}\n`;
  const seen = runFrontline(text);
  const r = settle(text, seen, openGaps(seen).find((g) => g.name === 'OLD'), { remove: true });
  assert.equal(r.text, text.replace('    @front.message(OLD="o")\n', ''));
  assert.match(wordsAfter(r, { remove: true }), /^Removed the message\. \d gaps? before, \d now\.$/);
});

test('a line to copy says where it goes, and a gap says which screen and state show it', () => {
  const copy = (body, name, ask) => { const text = `${BASE}${body}}\n`; const seen = runFrontline(text); return settle(text, seen, openGaps(seen).find((g) => g.name === name), ask).copy; };
  const [over] = SHAPES['message over lines'];
  assert.deepEqual(copy(over, 'BAD', { words: 'w' }), [{ where: 'Add inside the @front.message(...) of go', line: 'BAD="w"' }]);
  assert.deepEqual(copy(over, 'OLD', { remove: true }), [{ where: 'Take out of the @front.message(...) of go', line: 'OLD="..."' }]);
  assert.deepEqual(copy(SHAPES['a whole command on one line'][0], 'NO', { words: 'w' }), [{ where: 'Add under go', line: '@front.message(NO="w")' }]);
  const seen = runFrontline(files.find(([n]) => n === 'frontline/tool-library.dsl')[1]);
  assert.deepEqual(openGaps(seen).map((g) => placeOf(seen, g)), [
    { screen: 'ReportDamageScreen', state: 'normal' }, { screen: 'MemberStandingScreen', state: 'normal' }, { screen: 'ToolPage', state: 'reject:LOAN_LIMIT' },
    { screen: 'RepairsPage', state: 'empty:RepairQueue' }, { screen: 'LoanPage', state: 'normal' },
  ]);
});
