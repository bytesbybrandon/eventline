// Phase 0 tests of spec 009 (Appendix D save-and-share and "Suggested new tests": codec; target test/codec.test.js), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/dyad-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

const PHASE2_FORMAT7 = todo('phase 2; format 7 refuses version 4 then, so this changes to a refusal');
const decode = (doc) => engine.decodeDocument(JSON.stringify(doc));

test('a share link opens the document with its timeline elsewhere', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.setZones(micro(a), 2);
  const opened = engine.decodeShare(engine.encodeShare(doc));
  assert.ok(opened.ok);
  assert.deepEqual(engine.project(opened.value).nodes.map((x) => x.label), labels(doc));
  assert.deepEqual(opened.value.history, doc.history);
  assert.equal(opened.value.history[0].name, 'architecture-zones-set');
});

test('version 2 is document-version-unsupported, with the reason', { todo: PHASE2 }, () => {
  const r = decode({ version: 2, mode: 'request-response', draft: null, requirements: [], positions: {} });
  assert.equal(r.error.code, 'document-version-unsupported');
  assert.match(r.error.message, /version 2 is not supported/);
});

test('text with an error is document-invalid', { todo: PHASE2 }, () => {
  const r = decode({ version: engine.DOC_VERSION, arch: 'arch 1\nstile eda\n', draft: null, positions: {} });
  assert.equal(r.error.code, 'document-invalid');
});

// archline refuses a saved derived field (#246) where Dyad ignored it; either way the text decides the fields.
test('the text decides the derived fields, and a saved derived field is refused', { todo: PHASE2 }, () => {
  const r = decode({ version: engine.DOC_VERSION, arch: 'arch 1\n\nstyle eda state microservices\n', draft: null, positions: {} });
  assert.equal(r.value.mode, 'eda');
  assert.equal(r.value.topology, 'microservices');
  assert.equal(r.value.target, null);
  assert.equal(decode({ version: engine.DOC_VERSION, arch: 'arch 1\n', draft: null, positions: {}, mode: 'request-response' }).error.code, 'document-invalid');
});

// Format 7 opens only version 7 (greenfield, no upgrades): Dyad's version 4 and archline's version 6 are refused.
test('a version 4 or 6 design, requirements and all, is refused and nothing is upgraded', { todo: PHASE2_FORMAT7 }, () => {
  const requirements = [{ id: '1', name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 }, at: '2026-12-19T00:00:00Z' }];
  for (const version of [4, 6]) assert.equal(decode({ version, arch: 'arch 1\n\nstyle eda state microservices\n', draft: null, requirements, positions: {} }).error.code, 'document-version-unsupported', String(version));
});

test('a whole serverless design, model included, survives a share link', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.setZones(a.lines(a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'serverless'), fixture('twitter-pure'), 'twitter-pure'), 'run TweetFeed on containers'), 3);
  const opened = engine.decodeShare(engine.encodeShare(doc)).value;
  assert.ok(labels(opened).some((l) => /^TweetFeed Service ×3/.test(l)));
  assert.ok(labels(opened).some((l) => /^postTweet/.test(l)));
});
