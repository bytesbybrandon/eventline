// Spec 081 FR-018 to FR-022: which element a line belongs to, its mark, the lines the actions wrote, and the counts on the tabs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFrontline } from '../src/lib/frontline.ts';
import { idOf, statesOf } from '../src/lib/frontline-view.ts';
import { openGaps } from '../src/lib/frontline-gaps.ts';
import { gapCount, gapsByScreen, settle } from '../src/lib/frontline-fix.ts';
import { elementAt, marksOf, placeAt, runsOf, sameElement, wroteLines } from '../src/lib/frontline-lines.ts';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'examples', 'frontline');
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
const text = read('tool-library.dsl');
const base = runFrontline(text);
const lineOf = (words, of = text) => of.split('\n').findIndex((l) => l.includes(words)) + 1;

test('a line is blue on a stated screen, red for a gap, and plain otherwise (FR-018)', () => {
  const marks = marksOf(base);
  const at = (words) => marks[lineOf(words)];
  assert.equal(at('readmodel ToolCatalogue('), 'ok');
  assert.equal(at('reject DATES_INVALID'), 'ok');
  assert.equal(at('reject LOAN_LIMIT'), 'gap');
  assert.equal(at('readmodel RepairQueue('), 'gap');
  assert.equal(marks[lineOf('readmodel RepairQueue(') + 1], 'ok');
  assert.equal(at('TOOL_BOOKED='), 'gap');
  const report = elementAt(base.drawn, lineOf('reportDamage('));
  for (let n = report.line; n <= report.endLine; n++) assert.equal(marks[n], 'gap', `line ${n}`);
  assert.equal(marks[1], undefined);
  const runs = runsOf(marks, (i) => i + 1, text.split('\n').length);
  assert.ok(runs.every((r, i) => r.from <= r.to && (!i || runs[i - 1].to < r.from)));
  assert.equal(runs.reduce((n, r) => n + r.to - r.from + 1, 0), marks.filter(Boolean).length);
});

test('marks keep to their lines while the text is ahead of the engine (FR-023)', () => {
  const runs = runsOf(['', 'ok', undefined, 'gap'], (i) => (i ? i : 1), 4); // a new first line
  assert.deepEqual(runs, [{ from: 1, to: 2, mark: 'ok' }, { from: 4, to: 4, mark: 'gap' }]);
});

test('a line opens the stated screen of its element, in the state of its refusal (FR-022)', () => {
  assert.deepEqual(placeAt(base, lineOf('reserveTool(')), { screen: 'ToolPage', name: 'ToolPage', state: 'normal' });
  assert.deepEqual(placeAt(base, lineOf('reject LOAN_LIMIT')), { screen: 'ToolPage', name: 'ToolPage', state: 'reject:LOAN_LIMIT' });
  assert.deepEqual(placeAt(base, lineOf('reportDamage(')), { screen: 'ReportDamageScreen', name: 'ReportDamageScreen', state: 'normal' });
  assert.equal(placeAt(base, 1), null);
});

test('an element is found again after its lines move, the nearest of two with one name', () => {
  const was = elementAt(base.drawn, lineOf('reportDamage('));
  const now = runFrontline(`// a note\n${text}`);
  assert.equal(sameElement(now.drawn, was).line, was.line + 1);
  assert.equal(sameElement(now.drawn, { ...was, name: 'gone' }), undefined);
});

test('the lines the actions wrote are followed through more actions (FR-019)', () => {
  assert.deepEqual(wroteLines(['a', 'b'], ['a', 'x', 'b'], []), [2]);
  assert.deepEqual(wroteLines(['a', 'x', 'b'], ['y', 'a', 'x', 'b'], [2]), [1, 3]);
  assert.deepEqual(wroteLines(['a', 'b', 'c'], ['a', 'B', 'c'], []), [2]);
  assert.deepEqual(wroteLines(['a', 'b', 'c', 'd'], ['a', 'c', 'd'], [4]), [3]);
  assert.deepEqual(wroteLines(['a', 'x'], ['a', 'x', 'z'], [2]), [2, 3]);
  let [now, seen, wrote, want] = [text, base, [], []];
  for (let g; (g = openGaps(seen)[0]);) {
    const r = settle(now, seen, g, /^un(off|sh)/.test(g.rule) ? { put: '' } : g.rule === 'stale-front-fact' ? { remove: true } : { words: 'Some words.' });
    wrote = wroteLines(now.split('\n'), r.text.split('\n'), wrote);
    [now, seen] = [r.text, runFrontline(r.text)];
    want = wrote.map((n) => now.split('\n')[n - 1]);
  }
  const had = new Set(text.split('\n'));
  assert.deepEqual(want, now.split('\n').filter((l) => !had.has(l)));
});

test('the tabs count what the panel lists, and only that', () => {
  const total = (shown) => [...gapsByScreen(shown).values()].reduce((a, b) => a + b, 0);
  const nowhere = (shown) => shown.findings.filter((f) => f.kind === 'gap' && f.rule !== 'typed-input').length;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.dsl'))) {
    const shown = runFrontline(read(f));
    assert.equal(total(shown) + nowhere(shown), gapCount(shown), f);
    const ids = shown.drawn.map((s) => idOf(shown.drawn, s));
    assert.ok([...gapsByScreen(shown).keys()].every((k) => ids.includes(k)), f);
  }
  // A typed id of a command on two stated screens is a gap on each.
  const two = runFrontline(text.replace('part="Extend form")', 'part="Extend form") @trigger(type=ui, name="FrontDeskPage", part="Extend") @trigger(type=ui, name="RepairsPage", part="Extend")'));
  assert.ok(two.counts.gaps >= 1);
  assert.equal(total(two) + nowhere(two), gapCount(two));
  // Every gap of the tool library closed with its suggestion: the panel still lists the typed id, on one screen.
  let [now, seen] = [text, base];
  for (let g; (g = openGaps(seen)[0]);) {
    now = settle(now, seen, g, /^un(off|sh)/.test(g.rule) ? { put: '' } : g.rule === 'stale-front-fact' ? { remove: true } : { words: 'Some words.' }).text;
    seen = runFrontline(now);
  }
  assert.equal(gapCount(seen), 1);
  assert.deepEqual([...gapsByScreen(seen)].filter(([, n]) => n), [['ReportDamageScreen', 1]]);
});

test('an element that two triggers put on one screen has each state and each gap once', () => {
  const twice = (a, b) => `    @trigger(type=ui, name="P", part="${a}")\n    @trigger(type=ui, name="P", part="${b}")\n`;
  const seen = runFrontline(`system S {\n}\nactor Ann { auth: session }\ncontext C {\n  boundary T(id)\n  Ann -> doIt(otherId: id, words: text) in T(otherId)\n${twice('Top', 'Bottom')}    --[bad]--> reject BAD\n    --[default]--> [done-it { otherId }]\n  readmodel L(id: id) = [done-it*(id)] => { otherId: id }\n    @query(returns=list)\n${twice('A', 'B')}}\n`);
  assert.equal(seen.ok, true, seen.message);
  assert.equal(new Set(seen.drawn[0].parts.map((p) => `${p.kind}:${p.name}:${p.label}`)).size, 4);
  assert.deepEqual(statesOf(seen.drawn[0]).map((s) => [s.id, s.gap]), [['normal', false], ['empty:L', true], ['reject:BAD', true]]);
  assert.deepEqual([...gapsByScreen(seen)], [['P', 3]]); // BAD, L's empty text and the typed otherId
});

test('a refusal code that two commands share is one state, and a gap while either has no message', () => {
  const go = (name, said) => `  Ann -> ${name}(id: id) in T(id)\n    @trigger(type=ui, name="P", part="${name}")\n${said}    --[bad]--> reject NO\n    --[default]--> [${name}-done { id }]\n`;
  const seen = runFrontline(`system S {\n}\nactor Ann { auth: session }\ncontext C {\n  boundary T(id)\n${go('one', '')}${go('two', '    @front.message(NO="No.")\n')}}\n`);
  assert.equal(seen.ok, true, seen.message);
  assert.deepEqual(statesOf(seen.drawn[0]).map((s) => [s.id, s.gap]), [['normal', false], ['reject:NO', true]]);
});
