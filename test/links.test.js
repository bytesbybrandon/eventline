'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check, render, linkMap, KINDS } = require('../lib');
const { sourceRanges } = require('../lib/diagram/links');

const example = (name) => fs.readFileSync(path.join(__dirname, '..', 'examples', `${name}.dsl`), 'utf8');
const drawable = (model) => KINDS.filter((k) => { try { render(model, k); return true; } catch (e) { if (e.code) return false; throw e; } });
const ids = (svg) => new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));

for (const name of ['twitter-pure', 'billing', 'rate-limiter', 'payment-webhook']) {
  test(`every link in ${name} lands on a box that is drawn in the diagram it names`, () => {
    const model = parse(example(name));
    const kinds = drawable(model);
    const drawn = Object.fromEntries(kinds.map((k) => [k, ids(render(model, k, 'svg', 'dark', { links: true }))]));
    let seen = 0;
    for (const kind of kinds) {
      const svg = render(model, kind, 'svg', 'dark', { links: true });
      for (const [, href] of svg.matchAll(/class="lnk" href="([^"]+)"/g)) {
        const [file, node] = href.split('#');
        const target = file.replace(/\.svg$/, '');
        assert.ok(drawn[target], `${kind} links to ${target}, which this model does not draw`);
        if (node) assert.ok(drawn[target].has(decodeURIComponent(node)), `${kind} links to ${href}, but ${node} is not on the ${target}`);
        seen++;
      }
    }
    assert.ok(seen > 5, 'a real model has links between its diagrams');
  });
}

test('the drill-down follows the levels: context to containers, a container to its data flow and board, a shard to its boundary', () => {
  const map = linkMap(parse(example('twitter-pure')));
  assert.equal(map.context.sys[0].diagram, 'containers');
  assert.deepEqual(map.containers['view:UserTimeline'].map((t) => t.diagram), ['dataflow', 'eventmodel']);
  assert.equal(map.eventmodel['cmd:postTweet'][0].node, 'cmd:postTweet');
  assert.equal(map.deployment['us-primary:shard:TweetFeed'][0].node, 'bnd:TweetFeed');
  assert.equal(map.containers.sys[0].diagram, 'context', 'and back up');
});

test('without the links option no diagram carries a link, in any format', () => {
  const model = parse(example('twitter-pure'));
  assert.ok(!/<a /.test(render(model, 'containers', 'svg')));
  assert.ok(!/<a /.test(render(model, 'eventmodel', 'svg')));
  assert.ok(!/\bclick\b/.test(render(model, 'containers', 'mermaid')));
  assert.ok(!/URL=/.test(render(model, 'containers', 'dot')));
  assert.ok(/click n\d+ href "dataflow\.mmd#view:UserTimeline"/.test(render(model, 'containers', 'mermaid', 'light', { links: true })));
  assert.ok(/URL="dataflow\.dot#view:UserTimeline"/.test(render(model, 'containers', 'dot', 'light', { links: true })));
});

const MODEL = `system Shop { region: eu, us }
boundary Cart(cartId) @partition(shardKey="cartId")
user -> addItem(cartId) in Cart(cartId) @link(url="https://wiki.example.com/add-item")
  --[default]--> [item-added { cartId }]
view Cart(cartId) = [item-added*(cartId)] => { n: count(item-added*(cartId)) } @link(to="containers", node="api", label="Who reads this") @link(url="/runbooks/cart")
`;

test('@link replaces the derived links of its element, in every diagram where the element appears', () => {
  const map = linkMap(parse(MODEL));
  assert.deepEqual(map.eventmodel['cmd:addItem'], [{ diagram: null, node: null, label: 'https://wiki.example.com/add-item', url: 'https://wiki.example.com/add-item' }]);
  assert.deepEqual(map.eventmodel['view:Cart'].map((t) => t.label), ['Who reads this', '/runbooks/cart']);
  assert.deepEqual(map.dataflow['view:Cart'].map((t) => t.label), ['Who reads this', '/runbooks/cart']);
  const self = linkMap(parse(MODEL.replace('to="containers", node="api"', 'to="containers", node="view:Cart"')));
  assert.ok(!self.containers['view:Cart'].some((t) => t.node === 'view:Cart'), 'a box never links to itself');
  assert.equal(self.eventmodel['view:Cart'][0].node, 'view:Cart', 'but another diagram can link to it');
  const nowhere = linkMap(parse(MODEL.replace('@link(url="https://wiki.example.com/add-item")', '@link(to="nonsense")')));
  assert.equal(nowhere.eventmodel['cmd:addItem'], undefined, 'an @link that resolves nowhere still replaces the derived links');
  const svg = render(parse(MODEL), 'eventmodel', 'svg', 'dark', { links: true });
  assert.match(svg, /href="https:\/\/wiki\.example\.com\/add-item"/);
});

test('check reports an @link that cannot work, and stays quiet about ones that do', () => {
  const rules = (text) => check(parse(text)).filter((i) => i.rule.startsWith('link')).map((i) => i.rule + ': ' + i.message);
  assert.deepEqual(rules(MODEL), []);
  assert.equal(rules(MODEL.replace('to="containers", node="api"', 'to="nonsense"')).length, 1);
  assert.equal(rules(MODEL.replace('node="api"', 'node="view:Nope"')).length, 1);
  assert.equal(rules(MODEL.replace('to="containers", node="api", label="Who reads this"', 'label="nowhere"')).length, 1);
  assert.equal(rules(MODEL.replace('url="/runbooks/cart"', 'url="ftp-ish"')).length, 1);
  assert.match(rules(MODEL.replace('region: eu, us', '').replace('to="containers", node="api"', 'to="deployment"'))[0], /cannot draw yet/);
});

test('links: a named policy leads to each of its workers', () => {
  const map = linkMap(parse('user -> go(id)\n  --[default]--> [x-done { id }]\npolicy Fan = x-done { id }\n  --[a]--> w1 -> one(id)\n  --[b]--> w2 -> two(id)'));
  const to = (d) => (map.eventmodel['policy:Fan'] || []).filter((l) => l.diagram === d).map((l) => l.node).sort();
  assert.deepEqual(to('containers'), ['worker:w1', 'worker:w2']);
  assert.deepEqual(to('dataflow'), ['worker:w1', 'worker:w2']);
  for (const d of ['containers', 'dataflow']) assert.ok(map[d]['worker:w1'].some((l) => l.diagram === 'eventmodel' && l.node === 'policy:Fan'), d);
});
test('links: @link on a named policy replaces its derived links', () => {
  const map = linkMap(parse('user -> go(id)\n  --[default]--> [x-done { id }]\npolicy Fan = x-done { id } @link(url="https://x.example/fan")\n  --[a]--> w1 -> one(id)'));
  assert.deepEqual(map.eventmodel['policy:Fan'].map((l) => l.url), ['https://x.example/fan']);
});

test('a diagram builder bug surfaces when links need that diagram, and check skips diagrams no @link names', () => {
  const { BUILDERS } = require('../lib/diagram/system');
  const real = BUILDERS.context;
  BUILDERS.context = () => { throw new Error('builder bug'); };
  try {
    const model = parse(example('twitter-pure'));
    assert.throws(() => linkMap(model), /builder bug/);
    assert.doesNotThrow(() => check(model));
    assert.throws(() => check(parse('user -> go(id) @link(to="context")\n  -[default]-> [x-done { id }]')), /builder bug/);
  } finally {
    BUILDERS.context = real;
  }
});

test('links: a context with only read models opens the board at its first one, and a boundary without regions opens nothing', () => {
  const map = linkMap(parse('context Sales {\n  user -> go(id) in Thing(id)\n    -[default]-> [x-done { id }]\n}\ncontext Reports {\n  view Totals(id) = [x-done(id)] => { id }\n}\nboundary Thing(id)\n'));
  assert.deepEqual(map.contextmap['ctx:Reports'].map((l) => l.node), ['view:Totals']);
  assert.deepEqual(map.contextmap['ctx:Sales'].map((l) => l.node), ['cmd:go']);
  assert.equal(map.eventmodel['bnd:Thing'], undefined);
});

const SERVICE_MODEL = (link = '') => `system S { region: a }
service Billing
u -> go(id) --[default]--> [went { id }]
policy Charge = went { id }${link} -> billing -> charge(id)
went { id }
  -> BILLING -> charge(id)
service Mailer
mailer -> send(id) --[default]--> [sent { id }]
`;

test('links: a policy worker that is a declared service leads to and from its service boxes', () => {
  const map = linkMap(parse(SERVICE_MODEL()));
  const to = (kind, id) => (map[kind][id] || []).map((l) => `${l.diagram}#${l.node || ''}`);
  assert.deepEqual(to('eventmodel', 'policy:Charge'), ['containers#service:billing', 'dataflow#service:billing']);
  assert.deepEqual(to('eventmodel', 'pol:BILLING'), ['containers#service:billing']);
  assert.deepEqual(to('deployment', 'a:worker:billing'), ['containers#service:billing']);
  assert.deepEqual(to('containers', 'service:billing'), ['context#service:billing', 'dataflow#service:billing', 'eventmodel#policy:Charge', 'eventmodel#pol:BILLING']);
  assert.deepEqual(to('dataflow', 'service:billing'), ['eventmodel#policy:Charge', 'eventmodel#pol:BILLING', 'containers#service:billing']);
  assert.deepEqual(to('containers', 'service:mailer'), ['context#service:mailer', 'dataflow#service:mailer'], 'a service that runs no policy has no board box');
});

test('links: @link and source lines of a policy reach its service boxes in containers, dataflow and deployment', () => {
  const model = parse(SERVICE_MODEL(' @link(url="https://x.example/charge")'));
  const map = linkMap(model);
  for (const [kind, id] of [['containers', 'service:billing'], ['dataflow', 'service:billing'], ['deployment', 'a:worker:billing']]) {
    assert.deepEqual(map[kind][id].map((l) => l.url), ['https://x.example/charge'], `${kind} ${id}`);
    const lines = sourceRanges(model, kind).get(id).map(([from]) => from);
    assert.deepEqual(lines, [4, 5], `${kind} ${id} stands for both policies`);
  }
});

test('every link in a model with a service worker lands on a box that is drawn', () => {
  const model = parse(SERVICE_MODEL());
  const drawn = Object.fromEntries(drawable(model).map((k) => [k, ids(render(model, k, 'svg', 'dark', { links: true }))]));
  for (const kind of Object.keys(drawn)) {
    for (const [, href] of render(model, kind, 'svg', 'dark', { links: true }).matchAll(/class="lnk" href="([^"]+)"/g)) {
      const [file, node] = href.split('#');
      if (node) assert.ok(drawn[file.replace(/\.svg$/, '')].has(decodeURIComponent(node)), `${kind} links to ${href}`);
    }
  }
});

test('links: a board repeat is not a box to link to, and does not change the checks', () => {
  const src = example('rate-limiter');
  const bad = check(parse(src.replace('user -> makeRequest(resourceId) in UserRateLimit(userId, currentMinute)', 'user -> makeRequest(resourceId) in UserRateLimit(userId, currentMinute) @link(to="eventmodel", node="rep:0:view:TierLimit")')));
  assert.ok(bad.some((i) => i.rule === 'link-target' && /rep:0:view:TierLimit/.test(i.message)));
  assert.equal(linkMap(parse(src)).eventmodel['rep:0:view:TierLimit'], undefined);
  assert.ok(linkMap(parse(src)).eventmodel['view:TierLimit']);
});
