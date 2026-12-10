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
