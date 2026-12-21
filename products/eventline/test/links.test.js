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
    assert.ok(seen > 0, 'a real model has links between its diagrams');
  });
}

test('the drill-down follows the levels: a board actor to the system context, a boundary to its shard and back', () => {
  const map = linkMap(parse(example('twitter-pure')));
  assert.equal(map.eventmodel['bnd:TweetFeed'][0].node, 'us-primary:shard:TweetFeed');
  assert.equal(map.deployment['us-primary:shard:TweetFeed'][0].node, 'bnd:TweetFeed', 'and back');
  assert.ok(Object.values(map.eventmodel).flat().some((t) => t.diagram === 'context' && t.node === 'actor:user'));
  assert.deepEqual(map.context, {}, 'the system context leads nowhere by default');
});

test('links: an outside system on the board opens its box in the system context', () => {
  const model = parse('system Pay {\n  external: stripe (payment)\n}\nstripe -> charge(id)\n  --[default]--> [charged { id }]\n');
  assert.equal(linkMap(model).eventmodel['actor:charge'][0].node, 'ext:stripe');
  assert.ok(ids(render(model, 'context', 'svg', 'dark', { links: true })).has('ext:stripe'), 'and that box is drawn');
});

test('without the links option no diagram carries a link, in any format', () => {
  const model = parse(example('twitter-pure'));
  assert.ok(!/<a /.test(render(model, 'eventmodel', 'svg')));
  assert.ok(!/\bclick\b/.test(render(model, 'eventmodel', 'mermaid')));
  assert.ok(!/URL=/.test(render(model, 'eventmodel', 'dot')));
  assert.ok(/click n\d+ href "context\.mmd#actor:user"/.test(render(model, 'eventmodel', 'mermaid', 'light', { links: true })));
  assert.ok(/URL="context\.dot#actor:user"/.test(render(model, 'eventmodel', 'dot', 'light', { links: true })));
});

const MODEL = `system Shop { region: eu, us }
boundary Cart(cartId)
user -> addItem(cartId) in Cart(cartId) @link(url="https://wiki.example.com/add-item")
  --[default]--> [item-added { cartId }]
view Cart(cartId) = [item-added*(cartId)] => { n: count(item-added*(cartId)) } @link(to="context", node="sys", label="Who reads this") @link(url="/runbooks/cart")
`;

test('@link replaces the derived links of its element, in every diagram where the element appears', () => {
  const map = linkMap(parse(MODEL));
  assert.deepEqual(map.eventmodel['cmd:addItem'], [{ diagram: null, node: null, label: 'https://wiki.example.com/add-item', url: 'https://wiki.example.com/add-item' }]);
  assert.deepEqual(map.eventmodel['view:Cart'].map((t) => t.label), ['Who reads this', '/runbooks/cart']);
  assert.deepEqual(map.deployment['eu:view:Cart'].map((t) => t.label), ['Who reads this', '/runbooks/cart']);
  const self = linkMap(parse(MODEL.replace('to="context", node="sys"', 'to="eventmodel", node="view:Cart"')));
  assert.ok(!self.eventmodel['view:Cart'].some((t) => t.node === 'view:Cart'), 'a box never links to itself');
  assert.equal(self.deployment['eu:view:Cart'][0].node, 'view:Cart', 'but another diagram can link to it');
  const nowhere = linkMap(parse(MODEL.replace('@link(url="https://wiki.example.com/add-item")', '@link(to="nonsense")')));
  assert.equal(nowhere.eventmodel['cmd:addItem'], undefined, 'an @link that resolves nowhere still replaces the derived links');
  const svg = render(parse(MODEL), 'eventmodel', 'svg', 'dark', { links: true });
  assert.match(svg, /href="https:\/\/wiki\.example\.com\/add-item"/);
});

test('check reports an @link that cannot work, and stays quiet about ones that do', () => {
  const rules = (text) => check(parse(text)).filter((i) => i.rule.startsWith('link')).map((i) => i.rule + ': ' + i.message);
  assert.deepEqual(rules(MODEL), []);
  assert.equal(rules(MODEL.replace('to="context", node="sys"', 'to="nonsense"')).length, 1);
  assert.equal(rules(MODEL.replace('node="sys"', 'node="view:Nope"')).length, 1);
  assert.equal(rules(MODEL.replace('to="context", node="sys", label="Who reads this"', 'label="nowhere"')).length, 1);
  assert.equal(rules(MODEL.replace('url="/runbooks/cart"', 'url="ftp-ish"')).length, 1);
  assert.match(rules(MODEL.replace('region: eu, us', '').replace('to="context", node="sys"', 'to="deployment"'))[0], /cannot draw yet/);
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

test('links: @link and source lines of a policy reach its service box in deployment', () => {
  const model = parse(SERVICE_MODEL(' @link(url="https://x.example/charge")'));
  const map = linkMap(model);
  for (const [kind, id] of [['deployment', 'a:worker:billing']]) {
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
  assert.ok(linkMap(parse(src.replace('  limit\n}', '  limit\n} @link(url="https://x.example/tier")'))).eventmodel['view:TierLimit'], 'the original keeps its link');
});
