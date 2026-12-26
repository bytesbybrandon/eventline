// Spec 080 FR-001 to FR-007: the stops of each flow, worked out from the screens frontline already has.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { frontline, flowsOf, flowRows } from '../src/index.js';
import { parse, check, fixture, here } from './helpers.js';

const run = (text) => frontline(text, { parse, check, file: 'm.dsl' });
const desk = flowsOf(run(fixture('flows.dsl')));
const stops = (name) => desk.find((f) => f.name === name).stops;
const texts = (stop) => stop.gaps.map((g) => g.text);

// One flow over a small model, for the cases that need elements defined more than once or worded oddly.
const small = (body, steps) => flowsOf(run(`system S { event-naming: none }\nactor Ann\nactor Ben\nservice Bot\n${body}\nflow F { ${steps} }\n`))[0].stops;
const ui = (...names) => names.map((n) => `  @trigger(type=ui, name="${n}", part="p")\n`).join('');

test('US1.1: the tool library\'s flow has two stops, on ToolPage and MyLoansPage', () => {
  const text = fs.readFileSync(path.join(here, '../../productline/app/src/examples/frontline/tool-library.dsl'), 'utf8');
  const [flow, ...more] = flowsOf(run(text));
  assert.deepEqual(more, []);
  assert.deepEqual([flow.name, flow.screens, flow.people], ['BorrowTool', ['ToolPage', 'MyLoansPage'], ['Member']]);
  assert.deepEqual(flow.steps, ['ToolDetails', 'reserveTool', 'MyLoans']);
  assert.deepEqual(flow.stops, [
    { screen: 'ToolPage', stated: true, who: ['Member'], sees: ['ToolDetails'], press: 'reserveTool', records: ['tool-reserved'], steps: ['ToolDetails', 'reserveTool'], gaps: [] },
    { screen: 'MyLoansPage', stated: true, who: ['Member'], sees: ['MyLoans'], press: null, records: [], steps: ['MyLoans'], gaps: [] },
  ]);
});

test('US1.2: PostATweet opens TweetScreen with no tweetId given before it (contract 1.4)', () => {
  const r = run(fixture('twitter-ui.dsl'));
  const [{ stops: [first, second], line }] = flowsOf(r);
  assert.deepEqual([first.screen, first.press, second.screen, second.press], ['HomeScreen', 'postTweet', 'TweetScreen', null]);
  assert.deepEqual(second.gaps, [{ text: 'which TweetDetails to open is not stated: nothing before it gives tweetId', line }]);
});

test('US1.3: a model with no flow gives none', () => {
  assert.deepEqual(flowsOf(run(fixture('billing.dsl'))), []);
});

test('FR-002 and FR-003: steps join while one screen holds them and nothing is pressed; a tie stays on the screen the flow is on', () => {
  const [inbox, ticket, ...more] = stops('Handle');
  assert.deepEqual(more, []);
  assert.deepEqual([inbox.screen, inbox.sees, inbox.press], ['InboxPage', ['Inbox'], 'openTicket']);
  assert.deepEqual([ticket.screen, ticket.sees, ticket.press, ticket.gaps], ['TicketPage', ['TicketDetails'], 'closeTicket', []]);
  // A command after a command is a new stop, and a tie with no screen before it takes the first one named.
  const [close, lock] = stops('Either');
  assert.deepEqual([close.screen, texts(close)], ['InboxPage', ['it could also be on TicketPage: the model does not say which screen']]);
  assert.equal(lock.screen, 'TicketPage');
  const back = run(fixture('flows.dsl').replace('{ closeTicket, lockTicket }', '{ lockTicket, closeTicket }'));
  assert.deepEqual(flowsOf(back).find((f) => f.name === 'Either').stops.map((s) => [s.screen, texts(s)]), [['TicketPage', []], ['TicketPage', []]]);
});

test('FR-004: a stop with no screen says why, and holds no person and no press', () => {
  const none = [...stops('Unattended'), ...stops('Unclear').slice(0, 2)];
  assert.deepEqual(none.map((s) => [s.steps[0], ...texts(s)]), [
    ['sweepTickets', 'no screen: the service Bot runs sweepTickets'],
    ['importTickets', 'no screen: importTickets has a trigger of type cli, none of type ui'],
    ['Draft', 'no screen: Draft is a policy, which no person runs'],
    ['sendMail', 'no screen: a policy runs sendMail'],
    ['OpenCount', 'no screen: OpenCount is marked @projection'],
    ['nosuch', 'no screen: nosuch does not lead to one element of the model'],
    ['Shared', 'no screen: Shared does not lead to one element of the model'],
  ]);
  for (const s of none) assert.deepEqual([s.screen, s.stated, s.who, s.press], [null, false, [], null], s.steps[0]);
  assert.deepEqual(none.map((s) => s.records), [['tickets-swept'], ['tickets-imported'], ['reply-drafted'], [], [], [], []]);
});

test('FR-004: a step is named as the flow writes it', () => {
  const [stop] = small(`Ann -> act(x: id)\n${ui('Desk')}  --[default]--> [done]`, 'nowhere.act');
  assert.deepEqual(texts(stop), ['no screen: nowhere.act does not lead to one element of the model']);
});

test('FR-004: a declared worker\'s step has no screen and names the worker, in any case', () => {
  const [stop] = small('worker Mailer { concurrency: 4 }\nMAILER -> remind(x: id)\n  --[default]--> [reminded { x }]', 'remind');
  assert.deepEqual([stop.screen, texts(stop)], [null, ['no screen: the worker MAILER runs remind']]);
});

test('US1.5: a stop only a suggested screen offers names it as suggested, and a name written with its context is found', () => {
  const shared = stops('Unclear')[2];
  assert.deepEqual([shared.screen, shared.stated, shared.sees, shared.steps], ['SharedScreen', false, ['Shared'], ['Tickets.Shared']]);
  assert.deepEqual(stops('Logged')[2].screen, 'QueueLoadScreen');
});

test('FR-005: a command records its success branch and its always events, and a refusal records nothing', () => {
  assert.deepEqual(stops('Handle')[0].records, ['ticket-opened', 'attempt-logged']);
  assert.deepEqual([stops('Either')[1].press, stops('Either')[1].records], ['lockTicket', []]);
});

test('FR-006: a key is missing only when it is an id or untyped and nothing earlier gives it', () => {
  // Audit's key has no type; Inbox gives ticketId and subject, not attemptId.
  assert.deepEqual(stops('Keys').map(texts), [[], ['which Audit to open is not stated: nothing before it gives attemptId']]);
  // openTicket records attemptId always and queueId on success; policies give their events' fields and their command's arguments.
  assert.deepEqual(stops('Logged').map(texts), [[], [], []]);
  assert.deepEqual(stops('Passed').filter((s) => s.screen).map(texts), [[], [], []]);
  // A filter with a type other than id is never missing: Inbox(status: text) after another stop.
  const filter = run(fixture('flows.dsl').replace('{ Inbox, Audit }', '{ lockTicket, Inbox }'));
  assert.deepEqual(flowsOf(filter).find((f) => f.name === 'Keys').stops.map(texts), [[], []]);
  // Nor is a key the model marks optional.
  const optional = run(fixture('flows.dsl').replace('Audit(attemptId)', 'Audit(attemptId?: id)'));
  assert.deepEqual(flowsOf(optional).find((f) => f.name === 'Keys').stops.map(texts), [[], []]);
});

test('FR-003: a step with no screen does not leave the screen the flow is on', () => {
  const stops = small(`Ann -> act(x: id)\n${ui('Two')}  --[default]--> [done { x }]
readmodel V(x: id) = [done(x)] => { n: text } @query(returns=one)\n${ui('One', 'Two')}policy P = done { x } -> w -> [noted { x }]`, 'act, P, V');
  assert.deepEqual(stops.map((s) => [s.screen, s.gaps.length]), [['Two', 0], [null, 1], ['Two', 0]]);
});

test('a command two people have is pressed by the one whose block the screen shows, and records what that block does', () => {
  const both = (a, b) => `Ann -> pay(x: id)\n${ui(a)}  --[default]--> [paid { x }]\nBen -> pay(x: id)\n${ui(b)}  --[default]--> [paid { x }, waived { x }]\nBen -> other(x: id)\n${ui('Desk')}  --[default]--> [done { x }]\n`;
  assert.deepEqual(small(both('Desk', 'Late'), 'pay').map((s) => [s.screen, s.who, s.records]), [['Desk', ['Ann'], ['paid']]]);
  assert.deepEqual(small(both('Desk', 'Desk'), 'pay').map((s) => [s.who, s.records]), [[['Ann', 'Ben'], ['paid', 'waived']]]);
  // The first screen is the first the model names, not the first of the command's own blocks.
  const named = `Ann -> first(x: id)\n${ui('A')}  --[default]--> [one]\nAnn -> pay(x: id)\n${ui('Late')}  --[default]--> [paid]\nBen -> pay(x: id)\n${ui('A')}  --[default]--> [paid]\n`;
  assert.equal(small(named, 'pay')[0].screen, 'A');
});

test('a block with a stated screen is used before one with a suggested screen', () => {
  const [stop] = small(`readmodel Look(y: id) = [paid] => { n: text } @query(returns=one)\nBen -> pay(y: id)\n  --[default]--> [paid]\nAnn -> pay(x: id)\n${ui('Desk')}  --[default]--> [paid]`, 'pay');
  assert.deepEqual([stop.screen, stop.stated, stop.who, stop.gaps], ['Desk', true, ['Ann'], []]);
});

test('a service\'s command on a screen is pressed by nobody the model names', () => {
  const [stop] = small(`Bot -> sweep(x: id)\n${ui('Desk')}  --[default]--> [swept { x }]\nAnn -> other(x: id)\n${ui('Desk')}  --[default]--> [done { x }]`, 'sweep');
  assert.deepEqual([stop.screen, stop.press, stop.who], ['Desk', 'sweep', []]);
});

test('FR-006: parameters, declared event fields and a policy\'s own arguments give keys, and names inside a call do not', () => {
  const view = (key) => `readmodel V(${key}: id) = [done] => { n: text } @query(returns=one)\n${ui('Look')}`;
  const act = `Ann -> act(x: id)\n${ui('Desk')}  --[default]--> [done]\n`;
  const gap = (key, more = '', steps = 'act, V') => small(`${more}${act}${view(key)}`, steps).at(-1).gaps.length;
  assert.equal(gap('x'), 0);
  assert.equal(gap('z'), 1);
  assert.equal(gap('z', 'event done { z: id }\n'), 0);
  // Ben's block of the same command, on the same screen, gives its parameter too.
  assert.equal(gap('z', `Ann -> act(y: id)\n${ui('Desk')}  --[default]--> [done]\nBen -> act(z: id)\n${ui('Desk')}  --[default]--> [done]\n`), 0);
  const policy = 'policy P = done -> w -> mail(to: id, note: f(a, g(b), c), "d, e")\n';
  assert.deepEqual(['to', 'note', 'b', 'c', 'e'].map((k) => gap(k, policy, 'act, P, V')), [0, 0, 1, 1, 1]);
});

test('flowRows gives one row a flow and one a stop, with every gap in the last column', () => {
  const { flows, stops: rows } = flowRows(desk);
  assert.equal(flows.length, desk.length);
  assert.deepEqual(flows[0], { name: 'Handle', stops: 2, screens: 2, people: 'Agent', line: desk[0].line });
  assert.deepEqual(rows[1], { flow: 'Handle', stop: 2, screen: 'TicketPage', who: 'Agent', sees: 'TicketDetails', press: 'closeTicket', records: 'ticket-closed', gap: null });
  assert.equal(rows.length, desk.reduce((n, f) => n + f.stops.length, 0));
  assert.equal(rows.find((x) => x.screen === 'SharedScreen (suggested)').flow, 'Unclear');
});
