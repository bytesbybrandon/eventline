// Phase 0 tests of spec 009 (Appendix D timeline and import-and-trace; target test/features.test.js (history)), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/dyad-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

const LIBRARY = `actor Author
worker SearchIndexer

author -> addArticle(articleId)
  --[default]--> [article-added { articleId }]

article-added { articleId } -> SearchIndexer -> indexArticle(articleId)

author -> indexArticle(articleId)
  --[default]--> [article-indexed { articleId }]
`;

test('the timeline lists what each change wrote and did', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.baseline(), LIBRARY, 'library');
  assert.ok(labels(doc).some((l) => /^SearchIndexer/.test(l)));
  assert.deepEqual(doc.history, []);
  const target = a.setTarget(doc, '99.99');
  const [first] = target.history;
  assert.equal(first.name, 'architecture-target-set');
  assert.deepEqual(first.lines.added, ['target 99.99%']);
  assert.ok(first.changes.nodesAdded.some((x) => x.id === 'r:lb' && x.label === 'Load Balancer'));
  const noted = a.editArch(target, `${target.arch}// agreed with the team\n`);
  const second = noted.history[1];
  assert.deepEqual(second.lines.added, ['// agreed with the team']);
  const c = second.changes;
  assert.equal(c.nodesAdded.length + c.nodesRemoved.length + c.nodesChanged.length + c.edgesAdded + c.edgesRemoved + c.edgesChanged, 0);
  const updated = a.update(noted, `${LIBRARY}\nactor Editor\n`, 'library');
  const third = updated.history[2];
  assert.equal(third.summary, 'Model text: 1 line added, 0 lines removed.');
  assert.ok(third.changes.nodesAdded.some((x) => x.label === 'Editor'));
});

test('an import starts a new timeline', { todo: PHASE2 }, () => {
  const a = api();
  const changed = a.setZones(a.baseline(), 2);
  assert.equal(changed.history.length, 1);
  assert.deepEqual(a.importInto(changed, LIBRARY, 'library').history, []);
});
