// A declared service or worker is a component inside the system, not a person (contract 1.1 rules 10 and 12, 1.2 rule 2): every place that reads a command's actor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontline, countsOf, screenRows, FRONT } from '../src/index.js';
import { parse, check } from './helpers.js';

const run = (body, more = '') => {
  const text = `system S { event-naming: kebab }\nactor Ann { auth: session }\nservice Bot { kind: worker }\n${more}context C {\n  boundary Job(id)\n${body}}\n`;
  return frontline(text, { parse, check, file: 'm.dsl' });
};
const command = (actor, name, line = '') => `  ${actor} -> ${name}(id: id) in Job(id)\n${line}    --[late]--> reject TOO_LATE\n    --[default]--> [job-${name} { id }]\n`;
const UI = '    @trigger(type=ui, name="Page")\n';
const reported = (r) => r.coverage[0].entries.map((e) => e.name);

test('a service\'s command is not reported, suggested or counted, and is listed as having no screen', () => {
  const r = run(command('Bot', 'sweep'));
  assert.deepEqual(reported(r), []);
  assert.ok(!r.report.includes('reported under item 1'), 'its refusals are not promised to a screen either');
  assert.deepEqual(r.screens, []);
  assert.deepEqual(screenRows(r).noScreen, [{ name: 'sweep', by: 'Bot', line: 6 }]);
  assert.deepEqual([countsOf(r).coverage, countsOf(r).suggested_screens], [0, 0]);
  assert.match(r.report, /^frontline m\.dsl: 0 stated screens, 0 suggested\n/);
  assert.match(r.report, /1\. A command a person starts that no screen offers: none\./);
  assert.match(r.html, /<b>No screen<\/b><br>sweep \(Bot, /);
  assert.ok(!r.html.includes('SweepScreen'));
});

test('the rule check() runs skips a service\'s command and reports a person\'s', () => {
  const lines = (actor) => check(parse(`system S { event-naming: kebab }\nactor Ann { auth: session }\nservice Bot { kind: worker }\n${command(actor, 'sweep')}`), { extensions: [FRONT] }).filter((f) => f.rule.endsWith('unoffered-command')).map((f) => f.line);
  assert.deepEqual([lines('Ann'), lines('Bot')], [[4], []]);
});

test('eventline matches the names without regard to case, and so does this', () => {
  assert.deepEqual(reported(run(command('bot', 'sweep'))), []);
});

test('a person, an undeclared name, and a name declared as both are still reported', () => {
  for (const actor of ['Ann', 'Someone']) {
    const r = run(command(actor, 'sweep'));
    assert.deepEqual(reported(r), ['sweep'], actor);
    assert.deepEqual(r.screens.map((s) => [s.name, s.actors.map((a) => a.name)]), [['SweepScreen', [actor]]]);
    assert.deepEqual(r.noScreen, []);
  }
  assert.deepEqual(reported(run(command('Bot', 'sweep'), 'actor Bot { auth: session }\n')), ['sweep']);
});

test('a suggested read model screen gets the person\'s command and not the service\'s', () => {
  const view = '  readmodel Jobs(id: id) = [job-sweep(id)] => { id: id } @query(returns=one)\n';
  const r = run(command('Bot', 'sweep') + command('Ann', 'start') + view);
  assert.deepEqual(r.screens.map((s) => [s.name, s.parts.map((p) => p.name), s.actors.map((a) => a.name)]), [['JobsScreen', ['Jobs', 'start'], ['Ann']]]);
  assert.deepEqual(r.screens[0].copy.length, 2);
});

test('a ui trigger still makes the screen it names, and a service is not who uses it', () => {
  const r = run(command('Bot', 'sweep', UI));
  assert.deepEqual(r.screens.map((s) => [s.name, s.stated, s.actors, s.parts.map((p) => p.name)]), [['Page', true, [], ['sweep']]]);
  assert.deepEqual(r.noScreen, []);
  assert.ok(!r.html.includes('actor Bot'));
  // Beside a read model, nothing says which person reads it.
  const read = run(`${command('Bot', 'sweep', UI)}  readmodel Jobs(id: id) = [job-sweep(id)] => { id: id } @query(returns=one)\n${UI}`);
  assert.deepEqual(read.screens.map((x) => [x.name, x.actors, x.gaps.map((g) => g.text)]), [['Page', [], ['who reads it not stated']]]);
  const both = run(command('Bot', 'sweep', UI) + command('Ann', 'start', UI));
  assert.deepEqual(screenRows(both).screens.map((s) => [s.used_by, s.parts]), [['Ann', 2]]);
});

test('a service\'s command that a policy also runs is listed once', () => {
  const r = run(`${command('Ann', 'start', UI)}${command('Bot', 'sweep')}  job-start { id } -> bot -> sweep(id)\n`);
  assert.deepEqual(r.noScreen.map((n) => [n.name, n.by]), [['sweep', 'bot']]);
});

test('a declared worker is not a person either, in any case, unless it is also declared as an actor', () => {
  const worker = 'worker mailer { concurrency: 4 }\n';
  const r = run(command('mailer', 'sweep') + command('Mailer', 'sort'), worker);
  assert.deepEqual([reported(r), r.screens, screenRows(r).noScreen.map((n) => [n.name, n.by])], [[], [], [['sweep', 'mailer'], ['sort', 'Mailer']]]);
  const ui = run(command('mailer', 'sweep', UI), worker);
  assert.deepEqual(ui.screens.map((s) => [s.name, s.actors]), [['Page', []]]);
  assert.deepEqual(reported(run(command('mailer', 'sweep'), `${worker}actor Mailer { auth: session }\n`)), ['sweep']);
});

test('a component\'s command is listed beside another block of the same name that an endpoint reaches', () => {
  const r = run(command('Ann', 'sweep', '    @trigger(type=endpoint, name="POST /sweep")\n') + command('Bot', 'sweep'));
  assert.deepEqual(r.noScreen.map((n) => n.by), ['endpoint', 'Bot']);
});
