import test from 'node:test';
import assert from 'node:assert/strict';
import { importEventlineDsl } from '../src/adapters/eventline.js';
import { uuidv7Ids } from '../src/adapters/ports.js';
import { createArchline } from '../src/features/archline.js';
import { project } from '../src/domain/projection.js';
import { parse, dsl } from './support/scenarios.js';

test('eventline import returns eventline-dsl-invalid for unparsable DSL', () => {
  const r = importEventlineDsl('this is not eventline (', { parse, name: 'bad' });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'eventline-dsl-invalid');
});

test('eventline import keeps trace refs from commands, events and policies', () => {
  const { draft, source } = importEventlineDsl(dsl('twitter-pure.dsl'), { parse, name: 'twitter' }).value;
  assert.equal(source.name, 'twitter');
  assert(draft.apiRefs.includes('postTweet'));
  assert(draft.storeRefs.includes('tweet-created'));
  assert(draft.nodes.some((n) => n.role === 'worker' && n.refs.includes('tweet-liked')));
});

test('declared service merges with its same-name policy worker', () => {
  const svc = importEventlineDsl(dsl('service-worker.dsl'), { parse, name: 'svc' });
  assert(svc.ok, svc.error?.message);
  const app = createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
  const v = project(app.importDraft(app.initialState(), svc.value).value);
  const s = v.nodes.filter((n) => n.label === 'UserCreator');
  assert.equal(s.length, 1);
  assert.equal(s[0].kind, 'service');
  assert(v.edges.some((e) => e.from === s[0].id || e.to === s[0].id));
  assert.equal(v.nodes.find((n) => n.label === 'User').kind, 'client');
});

test('uuidv7 ids are version 7, variant 10 and time ordered', async () => {
  const a = uuidv7Ids.next();
  await new Promise((r) => setTimeout(r, 2));
  const b = uuidv7Ids.next();
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert(a.slice(0, 13) < b.slice(0, 13));
});

test('eventline text reaches the parser unchanged, so both read model keywords and a readmodel-first policy import', () => {
  const r = importEventlineDsl(dsl('keywords.dsl'), { parse, name: 'keywords' });
  assert(r.ok, r.error?.message);
  assert(r.value.draft.nodes.some((n) => n.label === 'ListItems'));
  assert(r.value.draft.nodes.some((n) => n.label === 'ItemCount'));
  assert(r.value.draft.nodes.some((n) => n.role === 'worker' && n.label === 'counter'));
  assert.equal(r.value.source.text, dsl('keywords.dsl'));
});

test('spec 006 US3: a real eventline ParseError carries a numeric line and stays eventline-dsl-invalid', () => {
  let thrown;
  try { parse('this is not eventline ('); } catch (e) { thrown = e; }
  assert.equal(typeof thrown?.line, 'number');
  assert.equal(importEventlineDsl('this is not eventline (', { parse, name: 'bad' }).error.kind, 'BusinessError');
});

test('eventline import without a name takes the model\'s system name, else eventline-model', () => {
  const named = importEventlineDsl(dsl('twitter-pure.dsl'), { parse });
  assert.equal(named.value.source.name, parse(dsl('twitter-pure.dsl')).system.name);
  assert.equal(importEventlineDsl('x', { parse: () => ({}) }).value.source.name, 'eventline-model');
});

test('spec 006 US3: a parser throw without a numeric line is an UnexpectedError, not the model\'s fault', () => {
  const r = importEventlineDsl('x', { parse: () => { throw new TypeError('parser bug'); }, name: 'x' });
  assert.equal(r.ok, false);
  assert.equal(r.error.kind, 'UnexpectedError');
  assert.equal(r.error.code, 'unexpected');
  assert.match(r.error.message, /parser bug/);
});

test('spec 006 US3: a model translation cannot read is an UnexpectedError and nothing is thrown', () => {
  const r = importEventlineDsl('x', { parse: () => null, name: 'x' });
  assert.equal(r.ok, false);
  assert.equal(r.error.kind, 'UnexpectedError');
});
