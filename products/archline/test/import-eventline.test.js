import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { importEventlineDsl } from '../src/import-eventline.js';

const require = createRequire(import.meta.url);
const { parse } = require('eventline-axi');
const ex = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

test('imports twitter example into arch draft with source refs', () => {
  const state = importEventlineDsl(ex('twitter-pure.dsl'), { name: 'twitter', parse });
  assert(state.nodes.find((n) => n.id === 'api-server'));
  assert(state.nodes.find((n) => n.id === 'event-store'));
  assert(state.nodes.some((n) => n.kind === 'read-model'));
  assert(state.nodes.some((n) => n.kind === 'worker'));
  const api = state.nodes.find((n) => n.id === 'api-server');
  assert(api.sourceRefs.includes('postTweet'));
  assert(state.sources[0].name === 'twitter');
});

test('imports rate-limiter and payment-webhook examples', () => {
  for (const name of ['rate-limiter.dsl', 'payment-webhook.dsl']) {
    const state = importEventlineDsl(ex(name), { name, parse });
    assert(state.nodes.length >= 3);
    assert(state.edges.length >= 2);
    assert(state.sources.length === 1);
  }
});

test('maps declared services, merges same-name worker, keeps non-orphan', () => {
  let state;
  try {
    state = importEventlineDsl(ex('service-worker.dsl'), { name: 'svc', parse });
  } catch (e) {
    // published eventline-axi may not support `service` keyword yet
    if (String(e.message).includes('Unexpected "service"')) return;
    throw e;
  }
  // issue 1: declared internal service is a service node, not actor/client
  const svc = state.nodes.find((n) => n.id === 'svc-usercreator');
  assert(svc);
  assert.equal(svc.kind, 'service');
  assert(!state.nodes.find((n) => n.id === 'actor-usercreator'));
  // issue 3: policy worker with same name merged into service node
  assert(!state.nodes.find((n) => n.id === 'policy-usercreator'));
  assert(svc.sourceRefs.includes('UserCreator'));
  // issue 2: worker/service is connected (not orphan)
  assert(state.edges.some((e) => e.to === 'svc-usercreator' || e.from === 'svc-usercreator'));
  // actor remains external client
  const user = state.nodes.find((n) => n.id === 'actor-user');
  assert(user);
  assert.equal(user.kind, 'client');
});
