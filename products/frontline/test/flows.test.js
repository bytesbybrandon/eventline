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
    ['importTickets', 'no screen: only a cli trigger reaches importTickets'],
    ['Draft', 'no screen: Draft is a policy, which no person runs'],
    ['sendMail', 'no screen: a policy runs sendMail'],
    ['OpenCount', 'no screen: OpenCount is marked @projection'],
    ['nosuch', 'no screen: nosuch does not lead to one element of the model'],
    ['Shared', 'no screen: Shared does not lead to one element of the model'],
  ]);
  for (const s of none) assert.deepEqual([s.screen, s.stated, s.who, s.press], [null, false, [], null], s.steps[0]);
  assert.deepEqual(none.map((s) => s.records), [['tickets-swept'], ['tickets-imported'], ['reply-drafted'], [], [], [], []]);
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

test('flowRows gives one row a flow and one a stop, with every gap in the last column', () => {
  const { flows, stops: rows } = flowRows(desk);
  assert.equal(flows.length, desk.length);
  assert.deepEqual(flows[0], { name: 'Handle', stops: 2, screens: 2, people: 'Agent', line: desk[0].line });
  assert.deepEqual(rows[1], { flow: 'Handle', stop: 2, screen: 'TicketPage', who: 'Agent', sees: 'TicketDetails', press: 'closeTicket', records: 'ticket-closed', gap: null });
  assert.equal(rows.length, desk.reduce((n, f) => n + f.stops.length, 0));
  assert.equal(rows.find((x) => x.screen === 'SharedScreen (suggested)').flow, 'Unclear');
});
