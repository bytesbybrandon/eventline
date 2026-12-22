'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../lib/parser');
const { buildBoard, boardToGraph, originalId, LANES, LANE_LABELS, needsImpliedReadModel } = require('../lib/diagram/board');
const { BUILDERS } = require('../lib/diagram/system');
const { render, KINDS } = require('../lib/diagram');
const { check } = require('../lib/commands/validate');

const load = (name) => parse(fs.readFileSync(path.join(__dirname, '..', 'examples', name), 'utf8'));
const byId = (board, id) => board.nodes.find((n) => n.id === id);
/* A read model drawn twice on purpose: look reads V, whose event add records, and add checks what look records, so look comes first (#205). */
const READ_BEFORE_WRITTEN = 'readmodel V(x) = [ added(x) ] => { x }\nuser -> add(x)\non [ looked(x) ]\n  --[default]--> [ added { x } ]\nuser -> look(x)\nfrom [ V(x) @fresh<24h> as v ]\n  --[default]--> [ looked { x } ]';
const EM = { profile: 'eventmodeling' };

test('board: each command owns a column, its actor above it and its events beneath it', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  const post = byId(b, 'cmd:postTweet');
  assert.equal(byId(b, 'actor:postTweet').col, post.col);
  for (const ev of ['tweet-created', 'tweet-rejected']) {
    const n = byId(b, `evt:${ev}`);
    assert.equal(n.col, post.col, `${ev} should sit under postTweet`);
    assert.equal(n.lane, 'event');
  }
  const cols = b.nodes.filter((n) => n.lane === 'command' && n.kind === 'command' && n.declared !== false).map((n) => n.col);
  assert.equal(new Set(cols).size, cols.length, 'two commands share a column');
});

test('board: no two nodes occupy the same lane, column and row', () => {
  for (const f of ['twitter-pure.dsl', 'rate-limiter.dsl', 'payment-webhook.dsl']) {
    const b = buildBoard(load(f));
    const seen = new Set();
    for (const n of b.nodes) {
      const k = `${n.lane}:${n.col}:${n.row}`;
      assert.ok(!seen.has(k), `${f}: ${k} used twice`);
      seen.add(k);
    }
  }
});

test('board: order follows causality, so a command comes after the command whose event it needs', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  assert.ok(byId(b, 'cmd:deleteTweet').col > byId(b, 'cmd:postTweet').col);
  const rl = buildBoard(load('rate-limiter.dsl'));
  assert.ok(byId(rl, 'cmd:makeRequest').col > byId(rl, 'cmd:authenticate').col);
});

test('board: a read model sits right of the events that feed it; a worker right of the implied read model', () => {
  const b = buildBoard(load('twitter-pure.dsl'), EM);
  const details = byId(b, 'view:TweetDetails');
  assert.ok(details.col > byId(b, 'evt:tweet-created').col);
  assert.ok(byId(b, 'implied:tweet-created').col > byId(b, 'evt:tweet-created').col);
  assert.ok(byId(b, 'pol:trending-analyzer').col > byId(b, 'implied:tweet-created').col);
  const ev = (from, to, kind) => b.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
  assert.ok(ev('evt:tweet-created', 'view:TweetDetails', 'projects'));
  assert.ok(ev('pol:notification-worker', 'cmd:sendLikeNotification', 'invokes'));
});

test('board: facts nobody emits become a note, and a command nobody declared is marked as not modeled', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  assert.match(byId(b, 'cmd:likeTweet').notes[0], /^checks .*tweet-exists \(assumed\)/);
  assert.equal(b.nodes.some((n) => n.id.startsWith('evt:tweet-exists')), false);
  assert.equal(byId(b, 'cmd:sendLikeNotification').declared, false);
});

test('board: three rows, with read models beside commands and processors beside actors', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  assert.deepEqual(LANES, ['actor', 'command', 'event']);
  assert.equal(LANE_LABELS.command, 'COMMAND · READ MODEL');
  assert.equal(byId(b, 'view:TweetDetails').lane, 'command');
  assert.equal(byId(b, 'pol:notification-worker').lane, 'actor');
});

test('board (eventmodeling): an event reaches an automation only through a read model', () => {
  const b = buildBoard(load('twitter-pure.dsl'), EM);
  const imp = byId(b, 'implied:tweet-liked');
  assert.equal(imp.implied, true); assert.equal(imp.sub, 'implied read model');
  assert.ok(b.edges.some((e) => e.from === 'evt:tweet-liked' && e.to === imp.id && e.kind === 'projects'));
  assert.ok(b.edges.some((e) => e.from === imp.id && e.to === 'pol:notification-worker' && e.kind === 'reads'));
  const into = (id) => id.startsWith('pol:') || id.startsWith('auto:') || id.startsWith('policy:');
  for (const e of b.edges) assert.ok(!(e.from.startsWith('evt:') && into(e.to)), `${e.from} -> ${e.to}`);
  // into a command, only the decides-from arrows of on [...]
  for (const e of b.edges) if (e.from.startsWith('evt:') && e.to.startsWith('cmd:')) assert.equal(e.kind, 'decides', `${e.from} -> ${e.to}`);
});

test('board (eventmodeling): two policies on one event share an implied read model; reading a read model fed by the trigger needs none', () => {
  const two = buildBoard(parse('x-happened { id } -> a-worker -> goA(id)\nx-happened { id } -> b-worker -> goB(id)'), EM);
  assert.equal(two.nodes.filter((n) => n.id.startsWith('implied:')).length, 1);
  const read = buildBoard(parse('user -> start(id)\n  --[default]--> [x-happened { id }]\nreadmodel Todo(id) = [x-happened*(id)] => { id }\nx-happened from [Todo] -> w -> go(id)'));
  assert.equal(read.nodes.some((n) => n.id.startsWith('implied:')), false);
  assert.ok(read.edges.some((e) => e.from === 'view:Todo' && e.to === 'pol:w'));
});

test('board (eventmodeling): an event nobody records still reaches its automation through an implied read model', () => {
  const b = buildBoard(parse('ghost-seen { id } -> w -> go(id)'), EM);
  assert.equal(byId(b, 'evt:ghost-seen').assumed, true);
  assert.ok(byId(b, 'implied:ghost-seen'));
});

test('board: an automation that starts from read models sits after them, with no event', () => {
  const b = buildBoard(parse('from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)'));
  const w = byId(b, 'pol:fulfilment-worker'); const v = byId(b, 'view:OrdersToShip');
  assert.equal(v.sub, 'not declared'); assert.ok(w.col > v.col);
  assert.equal(b.nodes.some((n) => n.id.startsWith('implied:') || n.id.startsWith('evt:')), false);
});

test('board: a rule with no worker gets its own unnamed processor', () => {
  const b = buildBoard(parse('x-happened { id }\n  --[a]--> [y-happened { id }]\n  --[b]--> [z-happened { id }]'));
  const autos = b.nodes.filter((n) => n.id.startsWith('auto:'));
  assert.equal(autos.length, 2); assert.equal(autos[0].label, 'automation'); assert.equal(autos[0].lane, 'actor');
  assert.equal(autos[0].sub, 'unnamed processor');
});

test('board: processors on the same trigger keep source order', () => {
  const b = buildBoard(parse('x-happened { id } -> w1 -> a(id)\nx-happened { id } -> w2 -> b(id)'));
  assert.ok(byId(b, 'pol:w1').col < byId(b, 'pol:w2').col);
  const u = buildBoard(parse('x-happened { id }\n  --[a]--> [y-happened { id }]\n  --[b]--> [z-happened { id }]'));
  assert.ok(byId(u, 'auto:1:0').col < byId(u, 'auto:1:1').col);
});

test('board: a command shows its decision model instead of arrows from events', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  assert.equal(b.edges.some((e) => e.kind === 'given'), false);
  assert.match(byId(b, 'cmd:likeTweet').notes.join(' '), /checks .*tweet-exists \(assumed\)/);
});

test('needsImpliedReadModel: only an event trigger with no from read model fed by that event', () => {
  const m = parse('readmodel Todo(id) = [x-happened*(id)] => { id }\nx-happened from [Todo] -> w -> go(id)\nx-happened -> v -> go(id)\nfrom [Todo] -> u -> go(id)\nevery 1 hours -> s -> go()');
  assert.deepEqual(m.policies.map((p) => needsImpliedReadModel(m, p)), [false, true, false, false]);
});

test('board: a read model sits between the command that feeds it and the next command (Start small)', () => {
  const b = buildBoard(parse([
    'Customer -> addItem(cartId, sku) in Cart(cartId)', 'on [cart-opened(cartId)]', '  --[outOfStock(sku)]--> [item-rejected { cartId, sku }]', '  --[default]--> [item-added { cartId, sku }]',
    'Customer -> checkout(cartId) in Cart(cartId)', 'on [item-added*(cartId)]', '  --[default]--> [order-placed { cartId }]',
    'readmodel CartSummary(cartId) = [item-added*(cartId)] => { items: count(item-added*(cartId)) }',
    'order-placed { cartId }', '  -> fulfilment-worker -> shipOrder(cartId)',
  ].join('\n')), EM);
  const col = (id) => byId(b, id).col;
  assert.ok(col('cmd:addItem') < col('view:CartSummary') && col('view:CartSummary') < col('cmd:checkout'));
  assert.ok(col('evt:order-placed') < col('implied:order-placed') && col('implied:order-placed') < col('pol:fulfilment-worker') && col('pol:fulfilment-worker') < col('cmd:shipOrder'));
});

test('board: in twitter-pure each read model sits right of its latest feeding event and left of later commands', () => {
  const m = load('twitter-pure.dsl');
  const b = buildBoard(m);
  const cmds = b.nodes.filter((n) => n.kind === 'command' && n.declared !== false);
  for (const v of m.views) {
    const node = byId(b, `view:${v.name}`);
    const feeds = v.sources.map((s) => byId(b, `evt:${s.name}`)).filter(Boolean).map((n) => n.col);
    if (!feeds.length) continue;
    const latest = Math.max(...feeds);
    assert.ok(node.col > latest, `${v.name} right of its events`);
    for (const c of cmds) if (c.col > latest) assert.ok(node.col < c.col, `${v.name} left of ${c.id}`);
  }
});

test('board: slices follow the four Event Modeling patterns', () => {
  const types = (f) => new Set(buildBoard(load(f)).slices.map((s) => s.type));
  assert.deepEqual([...types('twitter-pure.dsl')].sort(), ['automation', 'state change', 'state view']);
  assert.ok(types('payment-webhook.dsl').has('translation'));
});

test('board: boundaries bracket the commands that state them, and only those', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  const feed = b.groups.find((g) => g.id === 'bnd:TweetFeed');
  assert.deepEqual(feed.members.filter((m) => m.startsWith('cmd:')).sort(), ['cmd:deleteTweet', 'cmd:likeTweet', 'cmd:retweet']);
  const noBoundary = parse('user -> a() on [x-y] --[default]--> [a-b]\n');
  assert.equal(buildBoard(noBoundary).groups.length, 0);
});

test('command variants merge into one column', () => {
  const b = buildBoard(parse('hook -> ingest(id)\n  --[default]--> [paid { id }]\nhook -> ingest(id)\n  --[default]--> [paid-late { id }]\n'));
  assert.equal(b.nodes.filter((n) => n.id === 'cmd:ingest').length, 1);
  assert.ok(byId(b, 'evt:paid') && byId(b, 'evt:paid-late'));
});

test('every kind and format renders, with every edge landing on a drawn node', () => {
  for (const f of ['twitter-pure.dsl', 'rate-limiter.dsl']) {
    const m = load(f);
    for (const kind of KINDS.filter((k) => k !== 'contextmap' && k !== 'flow')) {
      const svg = render(m, kind, 'svg');
      assert.match(svg, /^<svg[\s\S]*<\/svg>\s*$/);
      assert.ok(!/NaN|undefined/.test(svg), `${f} ${kind}: bad number or label in svg`);
      const mmd = render(m, kind, 'mermaid');
      assert.match(mmd, /^flowchart LR/);
      const dot = render(m, kind, 'dot');
      assert.equal((dot.match(/{/g) || []).length, (dot.match(/}/g) || []).length);
      const declared = new Set([...mmd.matchAll(/^\s+(n\d+)\[/gm)].map((x) => x[1]));
      for (const [, a, b] of mmd.matchAll(/^\s+(n\d+) [-.]+>(?:\|"[^"]*"\|)? (n\d+)$/gm)) {
        assert.ok(declared.has(a) && declared.has(b), `${f} ${kind}: edge ${a}->${b} has an undeclared end`);
      }
    }
  }
});

test('context: an outside actor that issues commands points into the system, a dependency points out', () => {
  const m = parse('system S { external: stripe (payments), sentry (monitoring) }\nactor User { auth: session }\nstripe-webhook -> pay() on [a-b] --[default]--> [c-d]\nuser -> go() on [a-b] --[default]--> [e-f]\n');
  const g = BUILDERS.context(m);
  const edge = (from, to) => g.edges.find((e) => e.from === from && e.to === to);
  assert.ok(edge('ext:stripe', 'sys'), 'stripe should call in');
  assert.ok(edge('sys', 'ext:sentry'), 'sentry is a dependency');
  assert.equal(edge('actor:user', 'sys').label, 'go');
});

test('containers: the model never says which container calls an outside service, so no arrow is invented', () => {
  const g = BUILDERS.containers(load('twitter-pure.dsl'));
  const ext = g.nodes.filter((n) => n.kind === 'external').map((n) => n.id);
  assert.ok(ext.length === 3);
  assert.equal(g.edges.some((e) => ext.includes(e.to) || ext.includes(e.from)), false);
  assert.ok(g.groups[0].members.includes('store'));
});

test('deployment: needs regions, and says so instead of guessing', () => {
  assert.throws(() => BUILDERS.deployment(parse('user -> a() on [x-y] --[default]--> [a-b]\n')), (e) => e.code === 'NO_REGIONS');
  const g = BUILDERS.deployment(load('twitter-pure.dsl'));
  assert.equal(g.groups.length, 3);
  assert.ok(g.groups.every((r) => r.members.some((id) => id.endsWith(':api'))));
});

test('deployment: a boundary that states @cost(regions=n) only appears in the first n regions', () => {
  const m = parse('system S { region: a, b, c }\nboundary Local(k) @cost(regions=1)\nboundary Wide(k)\nuser -> x() in Local(k) on [a-b] --[default]--> [c-d]\n');
  const g = BUILDERS.deployment(m);
  const ids = new Set(g.nodes.map((n) => n.id));
  assert.ok(ids.has('a:shard:Local') && !ids.has('b:shard:Local') && !ids.has('c:shard:Local'));
  assert.ok(ids.has('c:shard:Wide'));
});

test('validate: boundary and fact mistakes are reported', () => {
  const m = parse('boundary B(k)\nview V(k) = [a-b(k)] => { k }\nuser -> go() in Nope(k) on [V(k)] from [Ghost(k)] --[x]--> [c-d]\n');
  const rules = check(m).map((i) => `${i.severity}:${i.rule}`);
  assert.ok(rules.includes('error:unknown-boundary'));
  assert.ok(rules.includes('error:on-facts'));
  assert.ok(rules.includes('warn:from-facts'));
  assert.ok(rules.includes('warn:missing-default'));
});

test('validate: the shipped examples have no errors', () => {
  for (const f of ['twitter-pure.dsl', 'rate-limiter.dsl', 'payment-webhook.dsl']) {
    assert.deepEqual(check(load(f)).filter((i) => i.severity === 'error'), [], f);
  }
});

test('boardToGraph keeps every node and edge for the exporters', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  const g = boardToGraph(b);
  assert.equal(g.nodes.length, b.nodes.length);
  assert.equal(g.edges.length, b.edges.length);
});

test('board svg: row labels, implied read models drawn dashed, and source lines on new nodes', () => {
  const svg = render(load('twitter-pure.dsl'), 'eventmodel', 'svg', 'dark', EM);
  for (const l of ['ACTOR', 'COMMAND · READ MODEL', 'EVENT']) assert.ok(svg.includes(`>${l}<`), l);
  assert.ok(!/>POLICY<|>VIEW</.test(svg));
  const imp = svg.slice(svg.indexOf('data-id="implied:tweet-liked"'), svg.indexOf('data-id="implied:tweet-liked"') + 400);
  assert.match(imp, /data-lines="\d+-\d+"/); assert.match(imp, /stroke-dasharray/);
  assert.match(svg, /implied read model/); assert.match(svg, /read model/);
  assert.ok(!/fact or view the command reads/.test(svg));
});
test('board links: a processor still links to its worker in the containers diagram', () => {
  const svg = render(load('twitter-pure.dsl'), 'eventmodel', 'svg', 'dark', { links: true });
  assert.match(svg.slice(svg.indexOf('data-id="pol:notification-worker"'), svg.indexOf('data-id="pol:notification-worker"') + 1500), /containers/);
});
test('board svg: a long checks note wraps and keeps (assumed) with its fact', () => {
  const svg = render(load('twitter-pure.dsl'), 'eventmodel', 'svg', 'dark');
  const notes = [...svg.matchAll(/font-size="9.5"[^>]*>([^<]*)</g)].map((m) => m[1]);
  assert.ok(notes.every((s) => s.length <= 44), 'note lines stay narrow');
  const board = buildBoard(load('twitter-pure.dsl'));
  assert.ok(board.nodes.some((n) => n.checks && n.checks.length > 1));
});
test('board svg: the description pluralises its counts', () => {
  const desc = (t) => render(parse(t), 'eventmodel', 'svg', 'dark').match(/<desc[^>]*>([^<]*)/)[1];
  assert.match(desc('A -> go(id)\n--[default]--> [done]'), /1 command, 1 event, 0 read models, 0 processors; 2 links, 0 consistency boundaries/);
  assert.match(desc(fs.readFileSync(path.join(__dirname, '..', 'examples', 'twitter-pure.dsl'), 'utf8')), /2 processors/);
});

const FAN = 'user -> go(id)\n  --[default]--> [x-done { id }]\npolicy Fan = x-done { id }\n  --[a]--> w1 -> one(id)\n  --[b]--> w2 -> two(id)';
test('board: a named policy is one processor box listing its workers', () => {
  const b = buildBoard(parse(FAN), EM);
  const p = b.nodes.find((n) => n.id === 'policy:Fan');
  assert.equal(p.lane, 'actor'); assert.equal(p.kind, 'policy'); assert.equal(p.label, 'Fan'); assert.equal(p.sub, 'w1, w2');
  assert.equal(b.nodes.some((n) => n.id === 'pol:w1' || n.id === 'pol:w2'), false);
  assert.ok(b.edges.some((e) => e.from === 'policy:Fan' && e.to === 'cmd:one'));
  assert.ok(b.edges.some((e) => e.from === 'policy:Fan' && e.to === 'cmd:two'));
  assert.ok(b.edges.some((e) => e.from === 'implied:x-done' && e.to === 'policy:Fan'));
  assert.deepEqual(p.ranges, [[3, 5]]);
});
test('board: a named policy rule without a worker is listed as automation; unnamed policies are unchanged', () => {
  const b = buildBoard(parse('user -> go(id)\n  --[default]--> [x-done { id }]\npolicy Mix = x-done { id }\n  --[a]--> [y-done { id }]\n  --[b]--> w2 -> two(id)\nx-done { id } -> w3 -> three(id)'));
  assert.equal(byId(b, 'policy:Mix').sub, 'automation, w2');
  assert.ok(byId(b, 'pol:w3'));
  assert.equal(b.nodes.some((n) => n.id.startsWith('auto:')), false);
});
test('board: a named policy keeps its results in source order and labels each with its guard', () => {
  const b = buildBoard(parse(FAN));
  assert.ok(byId(b, 'cmd:one').col < byId(b, 'cmd:two').col);
  const edge = (from, to) => b.edges.find((e) => e.from === from && e.to === to);
  assert.equal(edge('policy:Fan', 'cmd:one').label, 'a');
  assert.equal(edge('policy:Fan', 'cmd:two').label, 'b');
  assert.equal(b.edges.filter((e) => e.to === 'policy:Fan').every((e) => e.label === ''), true);
  const em = buildBoard(parse('user -> go(id)\n  --[default]--> [x-done { id }]\npolicy Rec = x-done { id }\n  --[ok]--> [y-done { id }]\n  --[default]--> [z-done { id }]'));
  assert.equal(em.edges.find((e) => e.from === 'policy:Rec' && e.to === 'evt:y-done').label, 'ok');
  assert.equal(em.edges.find((e) => e.from === 'policy:Rec' && e.to === 'evt:z-done').label, '');
});

test('board: a used declared event is styled declared; an unused one is absent', () => {
  const b = buildBoard(parse('event cart-opened { cartId }\nevent ghost-seen { id }\nuser -> add(cartId)\non [cart-opened(cartId)]\n  --[default]--> [item-added { cartId }]\ncart-opened { cartId } -> w -> go(cartId)'));
  const ev = b.nodes.find((n) => n.id === 'evt:cart-opened');
  assert.equal(ev.sub, 'declared'); assert.ok(!ev.assumed);
  assert.equal(b.nodes.some((n) => n.id === 'evt:ghost-seen'), false);
  // a policy starts on it, so it has a box: the command decides from it with an arrow (from a repeat, since the box sits right of the command), not a note
  assert.ok(b.edges.some((e) => originalId(e.from) === 'evt:cart-opened' && e.to === 'cmd:add' && e.kind === 'decides'));
  assert.ok(!b.nodes.find((n) => n.id === 'cmd:add').notes.some((x) => x.startsWith('checks')));
});
test('board: a declared event shows its declaring context, and a read model notes a declared source that has no box', () => {
  const b = buildBoard(parse('context Shop {\n  event cart-opened { cartId }\n}\ncart-opened { cartId } -> w -> go(cartId)\nreadmodel Carts(cartId) = [cart-opened*(cartId)] => { cartId }'));
  assert.equal(b.nodes.find((n) => n.id === 'evt:cart-opened').sub, 'declared · Shop');
  assert.deepEqual(b.nodes.find((n) => n.id === 'view:Carts').notes, [], 'the policy gives cart-opened a box, so Carts reads it with an arrow (#212)');
  assert.ok(b.edges.some((e) => e.from === 'evt:cart-opened' && e.to === 'view:Carts' && e.kind === 'projects'));
  const unboxed = buildBoard(parse('event cart-opened { cartId }\nreadmodel Carts(cartId) = [cart-opened*(cartId)] => { cartId }'));
  assert.deepEqual(unboxed.nodes.find((n) => n.id === 'view:Carts').notes, ['from cart-opened (declared)']);
});
test('board: an undeclared event nothing records is still assumed', () => {
  const b = buildBoard(parse('user -> add(cartId)\non [cart-opened(cartId)]\n  --[default]--> [item-added { cartId }]'));
  assert.match(b.nodes.find((n) => n.id === 'cmd:add').notes.join(' '), /checks cart-opened \(assumed\)/);
});
test('svg: a declared event nothing records is filled, with a dashed outline', () => {
  const svg = render(parse('event cart-opened { cartId }\ncart-opened { cartId } -> w -> go(cartId)\nuser -> add(cartId)\n  --[default]--> [item-added { cartId }]'), 'eventmodel');
  const node = svg.slice(svg.indexOf('data-id="evt:cart-opened"'));
  assert.match(node.slice(0, node.indexOf('</g>')), /<rect [^>]*fill="#ffd400"[^>]*stroke-dasharray="5 3"/);
  const recorded = svg.slice(svg.indexOf('data-id="evt:item-added"'));
  assert.doesNotMatch(recorded.slice(0, recorded.indexOf('</g>')), /stroke-dasharray/);
});

test('layering skips a self-loop and an edge to an unknown node, so neither places a node nor reads as feedback', () => {
  const { layering } = require('../lib/diagram/layout');
  const r = layering(['a', 'b'], [{ from: 'a', to: 'a' }, { from: 'a', to: 'z' }, { from: 'a', to: 'b' }]);
  assert.deepEqual([...r.col], [['a', 0], ['b', 1]]);
  assert.deepEqual([...r.back], []);
  assert.deepEqual(r.preds.get('a'), []);
});

test('board: built once per model, so check and render share it, and a new parse gets a new board', () => {
  const text = 'user -> go(id)\n  -[default]-> [x-done { id }]\n';
  const model = parse(text);
  assert.equal(buildBoard(model), buildBoard(model));
  assert.notEqual(buildBoard(parse(text)), buildBoard(model));
  assert.deepEqual(buildBoard(parse(text)), buildBoard(model));
});

test('board: hides a loose end with showUnused false and shows it with showUnused', () => {
  const model = parse(`
User -> placeOrder(item)
  --[default]--> [order-placed { item }]
readmodel Orders(item) = [order-placed]
  => { item: order-placed.item }
readmodel NeverRead(item) = [item-imported]
  => { item: item-imported.item }
User -> see(item)
  from [Orders(item)]
  --[default]--> [seen { item }]
`);
  const hidden = buildBoard(model, { showUnused: false });
  assert.ok(byId(hidden, 'view:Orders'));
  assert.equal(byId(hidden, 'view:NeverRead'), undefined);
  const full = buildBoard(model, { showUnused: true });
  assert.ok(byId(full, 'view:Orders'));
  assert.ok(byId(full, 'view:NeverRead'));
});

test('board: a read model with @trigger stays visible', () => {
  const model = parse(`
readmodel PublicFeed() = [post-made]
  => { id: post-made.id }
@trigger(name="Feed", type=ui, route="GET /feed")
User -> openFeed()
  from [PublicFeed()]
  --[default]--> [feed-opened]
`);
  const b = buildBoard(model, { showUnused: false });
  assert.ok(byId(b, 'view:PublicFeed'));
});

test('board: emitted event with no consumers stays visible', () => {
  const model = parse(`
User -> placeOrder(item)
  --[default]--> [order-placed { item }]
`);
  const b = buildBoard(model, { showUnused: false });
  assert.ok(byId(b, 'evt:order-placed'));
});

test('board: event consumed only by a hidden loose end stays visible', () => {
  const model = parse(`
User -> placeOrder(item)
  --[default]--> [order-placed { item }]
User -> see(item)
  on [order-placed(item), item-imported(item)]
  --[default]--> [seen { item }]
readmodel NeverRead(item) = [item-imported]
  => { item: item-imported.item }
`);
  const b = buildBoard(model, { showUnused: false });
  assert.equal(byId(b, 'view:NeverRead'), undefined);
  assert.ok(byId(b, 'evt:order-placed'));
  assert.ok(byId(b, 'cmd:placeOrder'));
});

// #212: a read model nothing reads is drawn when a live event feeds it; a loose end is fed only by events nothing records or reacts to.
const pruned = (text) => buildBoard(parse(text), { showUnused: false });
const LIVE = 'User -> place(id)\n  -[default]-> [order-placed { id }]\n';

test('loose ends: a read model nothing reads is drawn when a command records one of its events', () => {
  assert.ok(byId(pruned(`${LIVE}readmodel Orders(id) = [order-placed] => { id }`), 'view:Orders'));
  assert.ok(byId(pruned(`${LIVE}readmodel Mixed(id) = [item-imported, order-placed] => { id }`), 'view:Mixed'));
  assert.ok(byId(pruned(`${LIVE}readmodel All(id) = [order-placed*(id)] => { id }`), 'view:All'));
  const always = 'user -> close(id)\n  -[open]-> [closed { id }]\n  -[default]-> reject CLOSED\n  --[always]--> [audited { id }]\nreadmodel Audit(id) = [audited] => { id }';
  assert.ok(byId(pruned(always), 'view:Audit'), 'an always edge beside a branch that records counts');
});

test('loose ends: a read model nothing reads is drawn when a policy records or starts from its event (Q2)', () => {
  const policy = 'order-placed { id } -> mailer -> send(id)\nmailer -> send(id) -[default]-> [mail-sent { id }]\n';
  assert.ok(byId(pruned(`${LIVE}${policy}readmodel Mails(id) = [mail-sent] => { id }`), 'view:Mails'));
  const outside = 'payment-received { id } -> billing -> charge(id)\nbilling -> charge(id) -[default]-> [charged { id }]\n';
  assert.ok(byId(pruned(`${outside}readmodel Payments(id) = [payment-received] => { id }`), 'view:Payments'));
  const ruleOnly = 'order-placed { id } -> notifier -> [note-made { id }]\n';
  assert.ok(byId(pruned(`${LIVE}${ruleOnly}readmodel Notes(id) = [note-made] => { id }`), 'view:Notes'));
});

test('loose ends: a read model fed only by events nothing records or reacts to is hidden, and drawn with showUnused', () => {
  const unrecorded = `${LIVE}readmodel Profiles(id) = [user-created] => { id }`;
  assert.equal(byId(pruned(unrecorded), 'view:Profiles'), undefined);
  assert.ok(byId(buildBoard(parse(unrecorded), { showUnused: true }), 'view:Profiles'));
  const deadAlways = 'user -> close(id)\n  -[default]-> reject CLOSED\n  --[always]--> [closed { id }]\nreadmodel Closed(id) = [closed] => { id }';
  assert.equal(byId(pruned(deadAlways), 'view:Closed'), undefined, 'an always edge that can never run records nothing (Q1)');
  const checked = 'user -> go(id)\n  on [token-issued(id)]\n  -[default]-> [gone { id }]\nreadmodel Tokens(id) = [token-issued] => { id }';
  assert.equal(byId(pruned(checked), 'view:Tokens'), undefined, 'an on [...] check neither records nor reacts');
});

test('loose ends: the example state views nobody reads are drawn, and UserProfile stays hidden', () => {
  const drawn = { 'billing.dsl': ['InvoiceStatus'], 'payment-webhook.dsl': ['PaymentStatusView'], 'rate-limiter.dsl': ['UserQuota'], 'swipe-right.dsl': ['Matches'], 'twitter-pure.dsl': ['UserTimeline', 'TweetDetails'] };
  for (const [file, views] of Object.entries(drawn)) for (const v of views) assert.ok(byId(buildBoard(load(file), { showUnused: false }), `view:${v}`), `${file} ${v}`);
  assert.equal(byId(buildBoard(load('twitter-pure.dsl'), { showUnused: false }), 'view:UserProfile'), undefined);
});

test('board: a read model fed by an event a policy starts from sits after that event, with an arrow and no from note (#212)', () => {
  const text = 'payment-received { id } -> billing -> confirm(id)\nbilling -> confirm(id) -[default]-> [confirmed { id }]\nreadmodel Payments(id) = [payment-received] => { id }\n';
  for (const showUnused of [false, true]) {
    const b = buildBoard(parse(text), { showUnused });
    const v = byId(b, 'view:Payments');
    assert.ok(v.col > byId(b, 'evt:payment-received').col, `showUnused ${showUnused}`);
    assert.ok(b.edges.some((e) => e.from === 'evt:payment-received' && e.to === 'view:Payments' && e.kind === 'projects'));
    assert.ok(!v.notes.some((n) => n.startsWith('from ')), v.notes.join());
  }
  const unrecorded = buildBoard(parse('readmodel Profiles(id) = [user-created] => { id }'), { showUnused: true });
  assert.deepEqual(byId(unrecorded, 'view:Profiles').notes, ['from user-created'], 'a source with no box keeps the note');
});

const TEAM_MODEL = (billing) => `system S { region: a }
service Billing${billing}
service Mailer
billing -> charge(id) --[default]--> [charged { id }]
mailer -> send(id) --[default]--> [sent { id }]
policy Nightly = every 1 days -> billing -> charge(id)
policy Sweep = every 1 hours -> sweeper -> sweep(id)
`;
const subs = (g, prefix) => g.nodes.filter((n) => n.id.startsWith(prefix)).map((n) => [n.id, n.sub]);

test('service team: context shows the team under a service, or service without one', () => {
  assert.deepEqual(subs(BUILDERS.context(parse(TEAM_MODEL(' { team: payments }'))), 'service:'), [['service:billing', 'team payments'], ['service:mailer', 'service']]);
});

test('service team: a service that issues commands and runs a scheduled policy is one box in containers and dataflow', () => {
  const m = parse(TEAM_MODEL(' { team: payments }'));
  const c = BUILDERS.containers(m);
  assert.deepEqual(subs(c, 'service:'), [['service:billing', 'team payments, runs every 1 days'], ['service:mailer', 'service']]);
  assert.ok(c.groups[0].members.includes('service:billing'), 'the service box is inside the system');
  assert.equal(c.groups[0].members.filter((id) => id === 'service:billing').length, 1);
  assert.deepEqual(subs(c, 'worker:'), [['worker:sweeper', 'runs every 1 hours']]);
  assert.equal(c.edges.filter((e) => e.from === 'service:billing' && e.to === 'api').length, 1, 'one charge arrow, not one per role');
  const d = BUILDERS.dataflow(m);
  assert.deepEqual(subs(d, 'service:'), [['service:billing', 'team payments, runs every 1 days'], ['service:mailer', 'service']]);
  assert.deepEqual(subs(d, 'worker:'), [['worker:sweeper', 'process, every 1 hours']]);
});

test('service team: a bare or empty team counts as no team', () => {
  for (const attrs of ['', ' { team }', ' { team: }']) {
    const m = parse(TEAM_MODEL(attrs));
    assert.equal(subs(BUILDERS.context(m), 'service:billing')[0][1], 'service', attrs);
    assert.equal(subs(BUILDERS.containers(m), 'service:billing')[0][1], 'service, runs every 1 days', attrs);
    assert.equal(subs(BUILDERS.dataflow(m), 'service:billing')[0][1], 'service, runs every 1 days', attrs);
  }
});

test('service team: the board and context map do not change with a team', () => {
  const plain = parse(TEAM_MODEL(''));
  const team = parse(TEAM_MODEL(' { team: payments }'));
  assert.deepEqual(buildBoard(team).nodes, buildBoard(plain).nodes);
  const inContext = (attrs) => parse(`context Pay {\n${TEAM_MODEL(attrs).split('\n').slice(1).join('\n')}}\n`);
  assert.deepEqual(BUILDERS.contextmap(inContext(' { team: payments }')), BUILDERS.contextmap(inContext('')));
});

const KIND_MODEL = `system S { region: a }
service Billing { kind: api, team: payments }
service Mailer { kind: worker }
service Ledger { team: finance }
service Old { kind: internal }
billing -> charge(id) --[default]--> [charged { id }]
mailer -> send(id) --[default]--> [sent { id }]
ledger -> post(id) --[default]--> [posted { id }]
old -> keep(id) --[default]--> [kept { id }]
policy Nightly = every 1 days -> billing -> charge(id)
`;

test('service kind: context shows an allowed kind first, and hides a kind that is not allowed', () => {
  assert.deepEqual(subs(BUILDERS.context(parse(KIND_MODEL)), 'service:'), [['service:billing', 'api, team payments'], ['service:mailer', 'worker'], ['service:ledger', 'team finance'], ['service:old', 'service']]);
});

test('service kind: containers and dataflow show the kind in the one box of a scheduled service', () => {
  const m = parse(KIND_MODEL);
  for (const g of [BUILDERS.containers(m), BUILDERS.dataflow(m)]) {
    assert.deepEqual(subs(g, 'service:'), [['service:billing', 'api, team payments, runs every 1 days'], ['service:mailer', 'worker'], ['service:ledger', 'team finance'], ['service:old', 'service']]);
  }
  const n = parse('system S { region: a }\nservice Nightly { kind: scheduler }\npolicy Run = every 1 days -> nightly -> sweep(id)\n');
  assert.deepEqual(subs(BUILDERS.containers(n), 'service:'), [['service:nightly', 'scheduler, runs every 1 days']]);
  assert.deepEqual(subs(BUILDERS.dataflow(n), 'service:'), [['service:nightly', 'scheduler, runs every 1 days']]);
});

test('service kind: a bare, empty or wrong-case kind counts as no kind in the diagrams', () => {
  for (const attrs of [' { kind }', ' { kind: }', ' { kind: API }']) assert.equal(subs(BUILDERS.context(parse(TEAM_MODEL(attrs))), 'service:billing')[0][1], 'service', attrs);
});

/* #103: a command decides from the events in on [...], drawn as dotted arrows. */
const CART = [
  'actor User',
  'User -> openCart(cartId)',
  '  --[default]--> [cart-opened { cartId }]',
  'User -> addItem(cartId, sku)',
  '  on [cart-opened(cartId), item-added*(cartId, window: 1h) as recent, item-added* as again, stock-reserved(sku)]',
  '  --[default]--> [item-added { cartId, sku }]',
  'User -> closeCart(cartId)',
  '  on [item-added(cartId)]',
  '  --[default]--> [cart-closed { cartId }]',
].join('\n');
const decides = (b) => b.edges.filter((e) => e.kind === 'decides');
const decide = (b, from, to) => b.edges.find((e) => e.kind === 'decides' && originalId(e.from) === `evt:${from}` && e.to === `cmd:${to}`); // from the event or a repeat of it

test('decides: the label mirrors the source and leaves freshness and @optional out', () => {
  const { decideLabel } = require('../lib/diagram/board');
  const fact = (src) => parse(`user -> go(id)\non [${src}]\n  --[default]--> [done]`).commands[0].on[0];
  assert.equal(decideLabel(fact('a-done(id)')), '');
  assert.equal(decideLabel(fact('a-done*(id)')), '*');
  assert.equal(decideLabel(fact('a-done*(id, window: 1h)')), '*, window 1h');
  assert.equal(decideLabel(fact('a-done(id, window: currentMinute)')), 'window currentMinute');
  assert.equal(decideLabel(fact('a-done(id) as recent')), 'as recent');
  assert.equal(decideLabel(fact('a-done*(id, window: 1h) as recent')), '*, window 1h, as recent');
  assert.equal(decideLabel(fact('a-done(id) @fresh<10s> @optional')), '');
  assert.equal(decideLabel(fact('a-done(id) @strong')), '');
  assert.equal(decideLabel(fact('a-done*(id, window: 1h) as recent'), true), '*, window 1h, as recent, not in append');
  assert.equal(decideLabel(fact('a-done(id)'), true), 'not in append');
  assert.equal(decideLabel(fact('a-done*(id)'), false), '*');
});

test('decides: an edge runs from each event box a command reads, one per event, labels joined with "; "', () => {
  const b = buildBoard(parse(CART));
  assert.ok(decide(b, 'cart-opened', 'addItem'));
  assert.equal(decide(b, 'cart-opened', 'addItem').label, '');
  assert.equal(b.edges.filter((e) => e.kind === 'decides' && e.from === 'evt:item-added' && e.to === 'cmd:addItem').length, 1);
  assert.equal(decide(b, 'item-added', 'addItem').label, '*, window 1h, as recent; *, as again');
  assert.ok(decide(b, 'item-added', 'closeCart'));
  assert.equal(decide(b, 'stock-reserved', 'addItem'), undefined);
});

test('decides: the checks note and n.checks keep only the facts with no box, and go when every fact has one', () => {
  const b = buildBoard(parse(CART));
  assert.deepEqual(byId(b, 'cmd:addItem').checks, ['stock-reserved (assumed)']);
  assert.deepEqual(byId(b, 'cmd:addItem').notes, ['checks stock-reserved (assumed)']);
  assert.deepEqual(byId(b, 'cmd:closeCart').checks, []);
  assert.ok(!byId(b, 'cmd:closeCart').notes.some((x) => x.startsWith('checks')));
});

test('decides: an event box a policy starts on gets an edge; no edge runs into a processor', () => {
  const b = buildBoard(parse('user -> add(cartId)\non [cart-opened(cartId)]\n  --[default]--> [item-added { cartId }]\ncart-opened { cartId } -> w -> go(cartId)'));
  assert.ok(decide(b, 'cart-opened', 'add'));
  assert.ok(b.edges.every((e) => e.kind !== 'decides' || e.to.startsWith('cmd:')));
});

test('decides: the examples draw what their commands decide from', () => {
  const tw = buildBoard(load('twitter-pure.dsl'));
  assert.match(byId(tw, 'cmd:likeTweet').notes.join(' '), /checks .*tweet-exists \(assumed\)/);
  assert.ok(decide(tw, 'tweet-created', 'deleteTweet'));
  assert.ok(!byId(tw, 'cmd:deleteTweet').checks.some((c) => c.startsWith('tweet-created')));
  const rl = buildBoard(load('rate-limiter.dsl'));
  assert.ok(decide(rl, 'user-auth-succeeded', 'makeRequest'));
  assert.equal(decide(rl, 'request-logged', 'makeRequest').label, '*, window currentMinute');
});

test('decides: edges survive showUnused: false', () => {
  assert.equal(decides(buildBoard(parse(CART), { showUnused: false })).length, decides(buildBoard(parse(CART))).length);
});

test('decides svg: dotted, routed by column, with a legend entry only when present', () => {
  const svg = render(parse(CART), 'eventmodel', 'svg', 'dark');
  const seg = (from, to) => svg.match(new RegExp(`<g class="ed" data-from="(?:rep:\\d+:)?evt:${from}" data-to="cmd:${to}">(.*?)</g>`))[1];
  assert.match(seg('cart-opened', 'addItem'), /stroke-dasharray="1\.5 3"/);
  assert.match(seg('item-added', 'closeCart'), /stroke-dasharray="1\.5 3"/);
  assert.match(seg('item-added', 'addItem'), /\*, window 1h, as recent; \*, as again/);
  // closeCart sits right of addItem, so item-added's arrow runs forward in straight runs around the boxes between (#102)
  assert.match(seg('item-added', 'closeCart'), /d="M[\d.]+ [\d.]+ H[\d.]+ V[\d.]+ H[\d.]+"/);
  // addItem's own event hangs under it: a return arrow of straight runs up the right side
  assert.match(seg('item-added', 'addItem'), /d="M[\d.]+ [\d.]+ H[\d.]+ V[\d.]+ H[\d.]+"/);
  assert.match(svg, /dotted arrow = decides from \(on \[\.\.\.\]\)/);
  const reads = render(parse(READ_BEFORE_WRITTEN), 'eventmodel', 'svg', 'dark');
  assert.match(reads.match(/<g class="ed" data-from="rep:\d+:view:V" data-to="cmd:look">(.*?)<\/g>/)[1], /stroke-dasharray="5 4"/);
  const none = render(parse('A -> go(id)\n--[default]--> [done]'), 'eventmodel', 'svg', 'dark');
  assert.doesNotMatch(none, /dotted arrow/);
  const w = (s) => +s.match(/viewBox="0 0 (\d+)/)[1];
  const legendEnd = svg.lastIndexOf('dotted arrow');
  assert.ok(w(svg) > 0 && legendEnd > 0);
  const x = +svg.slice(0, legendEnd).match(/<text x="([\d.]+)"[^>]*>$/)[1];
  assert.ok(w(svg) >= x + 200, 'the svg is wide enough for the second legend entry');
});

test('decides svg: the description counts the new links', () => {
  const desc = (t) => render(parse(t), 'eventmodel', 'svg', 'dark').match(/<desc[^>]*>([^<]*)/)[1];
  const b = buildBoard(parse(CART));
  assert.match(desc(CART), new RegExp(`; ${b.edges.length} links`));
  assert.ok(decides(b).length > 0);
});

test('decides exports: dotted in the graph, DOT and Mermaid; reads stay dashed without linkStyle', () => {
  const g = boardToGraph(buildBoard(load('rate-limiter.dsl')));
  assert.equal(g.edges.find((e) => e.from === 'evt:user-auth-succeeded' && e.to === 'cmd:makeRequest').style, 'dotted');
  assert.equal(g.edges.find((e) => e.from === 'view:TierLimit').style, 'dashed');
  const dot = render(load('rate-limiter.dsl'), 'eventmodel', 'dot');
  assert.match(dot, /style=dotted/);
  assert.match(dot, /style=dashed/);
  const mm = render(load('rate-limiter.dsl'), 'eventmodel', 'mermaid');
  const edgeLines = mm.split('\n').filter((l) => /^\s+n\d+ (-->|-\.->)/.test(l));
  const ls = mm.match(/^\s+linkStyle ([\d,]+) stroke-dasharray:1\.5 3$/m);
  assert.ok(ls, 'one linkStyle line for the dotted edges');
  assert.equal(mm.match(/linkStyle/g).length, 1);
  const idx = ls[1].split(',').map(Number);
  const ids = new Map(g.nodes.map((n, i) => [n.id, `n${i}`]));
  const want = g.edges.filter((e) => ids.has(e.from) && ids.has(e.to)).map((e, i) => (e.style === 'dotted' ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(idx, want);
  for (const i of idx) assert.match(edgeLines[i], /-\.->/);
  assert.ok(edgeLines.some((l, i) => /-\.->/.test(l) && !idx.includes(i)), 'reads stay -.-> and are not in linkStyle');
  assert.doesNotMatch(render(parse('A -> go(id)\n--[default]--> [done]'), 'eventmodel', 'mermaid'), /linkStyle/);
});

test('decides: the data flow labels the log to command edge with the events read; containers unchanged', () => {
  const df = BUILDERS.dataflow(parse(CART));
  assert.equal(df.edges.find((e) => e.from === 'log' && e.to === 'cmd:addItem').label, 'cart-opened, item-added +1');
  assert.equal(df.edges.find((e) => e.from === 'log' && e.to === 'cmd:closeCart').label, 'item-added');
  assert.ok(!BUILDERS.containers(parse(CART)).edges.some((e) => /decides/.test(e.label || '')));
});

/* The playground's traceBoard over a rendered board, with just enough DOM to point at boxes and read the readout. */
function traceHarness(svgText) {
  const mk = (attrs) => {
    const cls = new Set(); const at = {};
    return { dataset: attrs, attrs: at, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) }, addEventListener(t, f) { (this.on = this.on || {})[t] = f; }, setAttribute(k, v) { at[k] = v; }, querySelectorAll: () => [] };
  };
  const nodes = [...svgText.matchAll(/<g class="nd"(?: data-of="([^"]+)")?[^>]*data-id="([^"]+)" data-kind="([^"]+)" data-label="([^"]+)"/g)].map((m) => mk({ ...(m[1] ? { of: m[1] } : {}), id: m[2], kind: m[3], label: m[4] }));
  const edges = [...svgText.matchAll(/<g class="ed" data-from="([^"]+)" data-to="([^"]+)"/g)].map((m) => mk({ from: m[1], to: m[2] }));
  const listeners = {};
  const svg = { classList: mk({}).classList, addEventListener: (t, f) => { listeners[t] = f; }, setAttribute() {}, querySelectorAll: (s) => (s === '.nd' ? nodes : s === '.ed' ? edges : []) };
  const out = { text: '', selected: null };
  const readout = { replaceChildren() { out.text = ''; }, append(...xs) { out.text += xs.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); }, set textContent(v) { out.text = v; } };
  const sandbox = { window: {}, requestAnimationFrame() {}, document: { createElement: () => ({ textContent: '' }) } };
  require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'playground.js'), 'utf8'), sandbox);
  const tracer = sandbox.window.EventlinePlayground.traceBoard(svg, readout, 'idle', { focusable: true, onSelect: (id) => { out.selected = id; } });
  const box = (id) => nodes.find((n) => n.dataset.id === id);
  return {
    out, tracer, nodes, box,
    point: (id) => listeners.pointerover({ target: { closest: () => box(id) }, pointerType: 'mouse' }),
    click: (id) => listeners.click({ target: { closest: () => box(id) } }),
    lit: (id) => box(id).classList.contains('is-on'),
  };
}

test('decides: playground tracing follows the arrows and lists the event under Fed by', () => {
  const h = traceHarness(render(parse(CART), 'eventmodel', 'svg', 'dark'));
  h.point('cmd:closeCart');
  assert.ok(h.lit('evt:item-added'), 'the event it decides from lights');
  assert.ok(h.lit('cmd:addItem'), 'the command that recorded it lights');
  assert.match(h.out.text, /Fed by [^.]*item-added/);
});

test('repeats: in the playground every copy acts as the element', () => {
  const svgText = render(parse(READ_BEFORE_WRITTEN), 'eventmodel', 'svg', 'dark');
  const h = traceHarness(svgText);
  const rep = svgText.match(/data-id="(rep:\d+:view:V)"/)[1];
  h.point(rep);
  assert.ok(h.lit(rep) && h.lit('view:V'), 'both copies light');
  assert.ok(h.lit('cmd:look'), 'what the repeat feeds lights');
  assert.match(h.out.text, /^V\(x\) is a read model \(repeat\)\./);
  assert.match(h.out.text, /Read by look/, 'Read by is the union over copies');
  h.point('view:V');
  assert.doesNotMatch(h.out.text, /\(repeat\)/);
  assert.match(h.out.text, /Read by look/);
  h.point('cmd:look');
  assert.ok(h.lit(rep) && h.lit('view:V'), 'lineage through a repeat lights every copy');
  h.click(rep);
  assert.equal(h.out.selected, 'view:V', 'selecting a repeat selects the element');
  assert.equal(h.tracer.base, 'view:V');
  assert.ok(h.box(rep).classList.contains('is-sel') && h.box('view:V').classList.contains('is-sel'));
  assert.equal(h.tracer.nodes.has(rep), false, 'the tracer keys boxes on originals');
  assert.deepEqual(Array.from(h.tracer.copies.get('view:V'), (n) => n.dataset.id), [rep]);
  assert.match(h.box(rep).attrs['aria-label'], /^repeat of view /);
});

/* #104: the to-do read model is an Event Modeling convention, drawn only under those rule sets. */
const edge = (b, from, to, kind) => b.edges.find((e) => e.from === from && e.to === to && (!kind || e.kind === kind));
const implied = (b) => b.nodes.filter((n) => n.id.startsWith('implied:'));

test('core board: an event goes straight into its processor, in the next column', () => {
  const b = buildBoard(load('twitter-pure.dsl'));
  assert.equal(implied(b).length, 0);
  assert.ok(edge(b, 'evt:tweet-liked', 'pol:notification-worker', 'triggers'));
  assert.equal(byId(b, 'pol:notification-worker').col, byId(b, 'evt:tweet-liked').col + 1);
  assert.ok(!b.edges.some((e) => e.kind === 'projects' && e.to.startsWith('implied:')));
});

test('core board: two policies on one event each get their own arrow from it', () => {
  const b = buildBoard(parse('x-happened { id } -> a-worker -> goA(id)\nx-happened { id } -> b-worker -> goB(id)'));
  assert.equal(implied(b).length, 0);
  assert.ok(edge(b, 'evt:x-happened', 'pol:a-worker', 'triggers') && edge(b, 'evt:x-happened', 'pol:b-worker', 'triggers'));
});

test('core board: an assumed trigger event still has a box, and the arrow starts from it', () => {
  const b = buildBoard(parse('ghost-seen { id } -> w -> go(id)'));
  assert.equal(byId(b, 'evt:ghost-seen').assumed, true);
  assert.ok(edge(b, 'evt:ghost-seen', 'pol:w', 'triggers'));
  assert.equal(implied(b).length, 0);
});

test('core board: a guard labels the event arrow; a read model not fed by the trigger stays a dashed read', () => {
  const b = buildBoard(parse('user -> start(id)\n  --[default]--> [x-happened { id }, y-happened { id }]\nreadmodel Other(id) = [y-happened*(id)] => { id }\nx-happened from [Other] --[ready]--> w -> go(id)'));
  assert.equal(edge(b, 'evt:x-happened', 'pol:w', 'triggers').label, 'ready');
  assert.ok(edge(b, 'view:Other', 'pol:w', 'reads'));
  assert.equal(implied(b).length, 0);
});

test('core board: a named policy has one unlabelled input arrow, from the event', () => {
  const b = buildBoard(parse(FAN));
  const ins = b.edges.filter((e) => e.to === 'policy:Fan');
  assert.deepEqual(ins.map((e) => [e.from, e.kind, e.label || '']), [['evt:x-done', 'triggers', '']]);
});

test('a fed read model, a timer and a from-only policy draw the same under every rule set', () => {
  const texts = [
    'user -> start(id)\n  --[default]--> [x-happened { id }]\nreadmodel Todo(id) = [x-happened*(id)] => { id }\nx-happened from [Todo] -> w -> go(id)',
    'user -> start(id)\n  --[default]--> [x-happened { id }]\nreadmodel Todo(id) = [x-happened*(id)] => { id }\nfrom [Todo] -> w -> go(id)',
    'every 5 minutes -> sweeper -> sweep()',
  ];
  const shape = (b) => JSON.stringify([b.nodes.map((n) => [n.id, n.col]), b.edges.map((e) => [e.from, e.to, e.kind, e.label])]);
  for (const t of texts) for (const profile of ['eventmodeling', 'slicerm', 'workshop']) assert.equal(shape(buildBoard(parse(t), { profile })), shape(buildBoard(parse(t))), `${profile}: ${t}`);
});

test('eventmodeling, slicerm and workshop draw the implied read model between the event and the processor', () => {
  for (const profile of ['eventmodeling', 'slicerm', 'workshop']) {
    const b = buildBoard(load('twitter-pure.dsl'), { profile });
    const imp = byId(b, 'implied:tweet-liked');
    assert.ok(imp && imp.implied && imp.sub === 'implied read model', profile);
    assert.ok(edge(b, 'evt:tweet-liked', imp.id, 'projects') && edge(b, imp.id, 'pol:notification-worker', 'reads'), profile);
    assert.ok(!edge(b, 'evt:tweet-liked', 'pol:notification-worker'), profile);
    assert.ok(byId(b, 'pol:notification-worker').col > imp.col, profile);
    assert.match(render(load('twitter-pure.dsl'), 'eventmodel', 'svg', 'light', { profile }), /data-id="implied:tweet-liked"/);
  }
});

test('the board rejects an unknown rule set, and caches one board per rule set and showUnused', () => {
  const m = load('twitter-pure.dsl');
  assert.throws(() => buildBoard(m, { profile: 'nope' }), /Unknown profile "nope"/);
  assert.throws(() => render(m, 'eventmodel', 'svg', 'light', { profile: 'nope' }), /Unknown profile "nope"/);
  const core = buildBoard(m); const em = buildBoard(m, EM);
  assert.notEqual(core, em);
  assert.equal(buildBoard(m), core); assert.equal(buildBoard(m, { profile: 'core' }), core); assert.equal(buildBoard(m, EM), em);
  const emPruned = buildBoard(m, { profile: 'eventmodeling', showUnused: false });
  assert.equal(buildBoard(m, { profile: 'eventmodeling', showUnused: false }), emPruned);
  assert.ok(implied(emPruned).length > 0);
  assert.equal(implied(buildBoard(m, { showUnused: false })).length, 0);
});

test('legend: "implied read model" only when drawn; the event arrow entry only when one exists', () => {
  const m = load('twitter-pure.dsl');
  const core = render(m, 'eventmodel', 'svg', 'light');
  const em = render(m, 'eventmodel', 'svg', 'light', EM);
  assert.doesNotMatch(core, /implied read model/); assert.match(core, /solid arrow from an event = starts an automation/);
  assert.match(em, /implied read model/); assert.doesNotMatch(em, /solid arrow from an event/);
  const plain = render(parse('user -> start(id)\n  --[default]--> [x-happened { id }]'), 'eventmodel', 'svg', 'light');
  assert.doesNotMatch(plain, /implied read model|solid arrow from an event/);
});

test('mermaid and dot follow the rule set', () => {
  const m = load('twitter-pure.dsl');
  for (const f of ['mermaid', 'dot']) {
    const core = render(m, 'eventmodel', f); const em = render(m, 'eventmodel', f, 'light', EM);
    assert.doesNotMatch(core, /implied/, f); assert.match(em, /implied/, f);
  }
  const g = boardToGraph(buildBoard(m));
  const e = g.edges.find((x) => x.from === 'evt:tweet-liked' && x.to === 'pol:notification-worker');
  assert.equal(e.style, 'solid');
});

const DEPLOY_MODEL = (extra = '') => `system S { region: eu-west, us-east }
service Billing { kind: api, team: payments }
service Nightly { kind: scheduler }
service Gateway { kind: gateway }
gateway -> go(id) --[default]--> [went { id }]
went { id }
  -> billing -> charge(id)
policy Tick = every 1 days -> nightly -> tick(id)
policy Sweep = went { id } -> sweeper -> sweep(id)
${extra}`;
const boxes = (g, r) => g.nodes.filter((n) => n.id.startsWith(`${r}:worker:`)).map((n) => [n.id, n.label, n.sub, n.kind]);

test('deployment: a policy worker that is a declared service is drawn as that service in each region', () => {
  const g = BUILDERS.deployment(parse(DEPLOY_MODEL()));
  for (const r of ['eu-west', 'us-east']) {
    assert.deepEqual(boxes(g, r), [
      [`${r}:worker:billing`, 'Billing', 'api, team payments', 'actor'],
      [`${r}:worker:nightly`, 'Nightly', 'scheduler, runs every 1 days', 'actor'],
      [`${r}:worker:sweeper`, 'sweeper', 'async worker', 'worker'],
    ]);
    assert.equal(g.edges.filter((e) => e.to === `${r}:worker:billing`).length, 1, 'fed as today');
  }
  assert.ok(!g.nodes.some((n) => /gateway/i.test(n.id)), 'a service that runs no policy stays out');
});

test('deployment: the team shows on the service box', () => {
  const sub = (attrs) => BUILDERS.deployment(parse(TEAM_MODEL(attrs))).nodes.find((n) => n.id === 'a:worker:billing').sub;
  assert.equal(sub(''), 'service, runs every 1 days');
  assert.equal(sub(' { team: payments }'), 'team payments, runs every 1 days');
});

test('deployment: spellings that differ only in case make one service box per region, with the containers line', () => {
  const m = parse(DEPLOY_MODEL('policy Late = every 2 hours -> BILLING -> charge(id)\npolicy Again = went { id } -> Billing -> charge(id)\n'));
  const g = BUILDERS.deployment(m);
  const containersLine = BUILDERS.containers(m).nodes.find((n) => n.id === 'service:billing').sub;
  for (const r of ['eu-west', 'us-east']) {
    const billing = g.nodes.filter((n) => n.id.startsWith(`${r}:`) && n.label === 'Billing');
    assert.deepEqual(billing.map((n) => [n.id, n.sub]), [[`${r}:worker:billing`, containersLine]]);
    assert.equal(g.edges.filter((e) => e.to === `${r}:worker:billing`).length, 1, 'one arrow per feeder');
  }
});

test('deployment: Mermaid and DOT carry the service label and line', () => {
  const m = parse(DEPLOY_MODEL());
  const mmd = render(m, 'deployment', 'mermaid');
  const dot = render(m, 'deployment', 'dot');
  for (const text of ['Billing', 'api, team payments', 'Nightly', 'scheduler, runs every 1 days']) {
    assert.ok(mmd.includes(text), `mermaid has ${text}`);
    assert.ok(dot.includes(text), `dot has ${text}`);
  }
  assert.match(dot, /label="Billing\\napi, team payments" shape=ellipse/, 'drawn as the service, as in containers');
});

/* #106: a box used left of its place, or produced right of it, is drawn again there as a repeat; no arrow runs back in time. */
const PROBES = {
  invokesEarlier: 'user -> charge(x)\n  --[default]--> [ charged { x } ]\nuser -> ship(x)\n  --[default]--> [ shipped { x } ]\nshipped { x }\n--[go]--> billing -> charge(x)',
  cmdEmitsEarlierEvent: 'user -> a(x)\n  --[default]--> [ done { x } ]\nuser -> b(x)\n  --[default]--> [ done { x } ]',
  assumedTriggerProjectsLeft: 'readmodel V(x) = [ ping(x) ] => { x }\nuser -> a(x)\nfrom [ V(x) ]\n  --[default]--> [ done { x } ]\nping from [ V ]\n--[go]--> w -> a(x)',
  readBeforeWritten: READ_BEFORE_WRITTEN,
  sharedWorker: 'user -> a(x)\n  --[default]--> [ e1 { x } ]\ne1 { x }\n--[go]--> w -> b(x)\nuser -> b(x)\n  --[default]--> [ e2 { x } ]\ne2 { x }\n--[go]--> w -> c(x)',
};
const RULE_SETS = ['core', 'workshop', 'eventmodeling', 'slicerm'];
const backward = (b) => { const col = new Map(b.nodes.map((n) => [n.id, n.col])); return b.edges.filter((e) => col.get(e.from) > col.get(e.to)); };
const repeatOf = (b, id) => b.nodes.filter((n) => n.repeatOf === id);
const guaranteeModels = () => [
  ...fs.readdirSync(path.join(__dirname, '..', 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => load(f)),
  parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'guarantee', 'forms.dsl'), 'utf8')),
  ...Object.values(PROBES).map((src) => parse(src)),
];

test('repeats: no arrow runs back in time, for every example, the guarantee forms model and the probes, under every rule set', () => {
  for (const model of guaranteeModels()) for (const profile of RULE_SETS) {
    for (const showUnused of [true, false]) assert.deepEqual(backward(buildBoard(model, { profile, showUnused })), [], `${profile} ${showUnused}`);
  }
});

test('repeats: rate-limiter draws TierLimit once left of makeRequest, repeats request-logged right of the automation, and keeps the return arrow', () => {
  for (const profile of ['core', 'workshop']) {
    const b = buildBoard(load('rate-limiter.dsl'), { profile });
    const col = (id) => byId(b, id).col;
    assert.deepEqual(repeatOf(b, 'view:TierLimit'), [], 'nothing records its events, so it sits before its reader (#205)');
    assert.equal(col('view:TierLimit'), col('cmd:makeRequest') - 1);
    assert.ok(b.edges.some((e) => e.from === 'view:TierLimit' && e.to === 'cmd:makeRequest' && e.kind === 'reads' && e.label === 'fresh 24h'));
    const [logged] = repeatOf(b, 'evt:request-logged');
    const auto = b.edges.find((e) => e.to === logged.id);
    assert.equal(auto.kind, 'emits');
    assert.equal(col(logged.id), col(auto.from) + 1);
    assert.ok(b.edges.some((e) => e.from === 'evt:request-logged' && e.to === 'cmd:makeRequest' && e.kind === 'decides'), 'the same-column return arrow stays');
    assert.equal(b.nodes.filter((n) => n.repeatOf).length, 1);
  }
  const pw = buildBoard(load('payment-webhook.dsl'));
  assert.ok(pw.edges.some((e) => e.from === 'evt:payment-captured' && e.to === 'cmd:ingestCharge' && e.kind === 'decides'));
  assert.equal(pw.nodes.some((n) => n.repeatOf), false);
});

test('repeats: each probe repeats its shared end, one for one', () => {
  const edges = (src, profile) => buildBoard(parse(src), { profile }).edges.length;
  for (const profile of ['core', 'workshop']) {
    const inv = buildBoard(parse(PROBES.invokesEarlier), { profile });
    const [charge] = repeatOf(inv, 'cmd:charge');
    assert.ok(inv.edges.some((e) => e.from === 'pol:billing' && e.to === charge.id && e.kind === 'invokes' && e.label === 'x'));
    assert.equal(byId(inv, charge.id).col, byId(inv, 'pol:billing').col + 1);

    const em = buildBoard(parse(PROBES.cmdEmitsEarlierEvent), { profile });
    const [done] = repeatOf(em, 'evt:done');
    assert.equal(done.col, byId(em, 'cmd:b').col, 'hangs under the second command, in its own column');
    assert.equal(done.indent, 26);
    assert.ok(em.edges.some((e) => e.from === 'cmd:b' && e.to === done.id && e.kind === 'emits'));

    const rbw = buildBoard(parse(PROBES.readBeforeWritten), { profile });
    const [v] = repeatOf(rbw, 'view:V');
    assert.equal(v.col, byId(rbw, 'cmd:look').col - 1, 'a read model read before its event is recorded is repeated left of its reader');
    assert.ok(rbw.edges.some((e) => e.from === v.id && e.to === 'cmd:look' && e.kind === 'reads' && e.label === 'fresh 24h'));

    const pr = buildBoard(parse(PROBES.assumedTriggerProjectsLeft), { profile });
    assert.deepEqual(repeatOf(pr, 'view:V'), [], 'no recorded event feeds V, so it sits before a (#205)');
    assert.ok(pr.edges.some((e) => e.from === 'view:V' && e.to === 'cmd:a' && e.kind === 'reads'));
    assert.deepEqual(repeatOf(pr, 'evt:ping'), [], 'the policy trigger ping gets its box just before V, so it is not repeated (#212)');
    assert.equal(byId(pr, 'evt:ping').assumed, true);
    assert.equal(byId(pr, 'evt:ping').col, byId(pr, 'view:V').col - 1);
    assert.ok(pr.edges.some((e) => e.from === 'evt:ping' && e.to === 'view:V' && e.kind === 'projects'));
    assert.ok(pr.edges.some((e) => e.from === 'pol:w' && e.to === 'cmd:a'), 'the processor sits right of V, so a is not repeated');

    const sw = buildBoard(parse(PROBES.sharedWorker), { profile });
    const [w] = repeatOf(sw, 'pol:w');
    assert.equal(w.lane, 'actor');
    assert.ok(sw.edges.some((e) => e.to === w.id && (profile === 'core' ? e.from === 'evt:e2' && e.kind === 'triggers' : e.from === 'implied:e2' && e.kind === 'reads')));
    assert.ok(sw.edges.some((e) => e.from === 'pol:w' && e.to === 'cmd:c'), "the rule's results stay on the original");
  }
  // one for one: a model with a backward arrow has as many arrows as it would without repeats (counted from the SVG desc on main)
  assert.equal(edges(PROBES.invokesEarlier, 'core'), 6);
});

test('repeats: a repeat node names its original and carries no notes, ranges, owner or slice', () => {
  const rbw = buildBoard(parse(READ_BEFORE_WRITTEN));
  const [v] = repeatOf(rbw, 'view:V');
  assert.match(v.id, /^rep:\d+:view:V$/);
  assert.equal(originalId(v.id), 'view:V');
  assert.equal(v.label, byId(rbw, 'view:V').label);
  assert.equal(v.kind, 'view');
  assert.equal(v.sub, 'repeat');
  for (const k of ['notes', 'fullNotes', 'ranges', 'owner', 'slice', 'checks']) assert.equal(v[k], undefined, k);
  const b = buildBoard(load('rate-limiter.dsl'));
  const [logged] = repeatOf(b, 'evt:request-logged');
  assert.equal(logged.sub, 'repeat', 'a branch label is not copied');
  assert.equal(b.slices.some((s) => s.nodes.some((id) => id.startsWith('rep:'))), false);
  assert.equal(b.groups.some((g) => g.members.some((id) => id.startsWith('rep:'))), false);
  const planned = buildBoard(parse('user -> a(x) @planned\n  --[default]--> [ done { x } ]\nuser -> b(x)\n  --[default]--> [ more { x } ]\nmore { x }\n--[go]--> w -> a(x)'));
  assert.equal(repeatOf(planned, 'cmd:a')[0].sub, 'repeat · planned');
  assert.equal(repeatOf(planned, 'cmd:a')[0].planned, true);
});

test('repeats: a source-side repeat gets its own new column, shared by the repeats feeding the same target', () => {
  // look reads V and W before add records the event that feeds them
  const b = buildBoard(parse('readmodel V(x) = [ added(x) ] => { x }\nreadmodel W(x) = [ added(x) ] => { x }\nuser -> add(x)\non [ looked(x) ]\n  --[default]--> [ added { x } ]\nuser -> a(x)\nfrom [ V(x), W(x) ]\n  --[default]--> [ looked { x } ]'));
  const reps = b.nodes.filter((n) => n.repeatOf);
  assert.deepEqual(reps.map((n) => n.repeatOf).sort(), ['view:V', 'view:W']);
  assert.equal(new Set(reps.map((n) => n.col)).size, 1);
  assert.deepEqual(reps.map((n) => n.row).sort(), [0, 1]);
  assert.equal(reps[0].col, byId(b, 'cmd:a').col - 1);
  assert.equal(b.nodes.filter((n) => n.col === reps[0].col).every((n) => n.repeatOf), true, 'nothing else sits in the new column');
});

test('repeats svg: the mark, the attributes, the original link, and the legend entry only when present', () => {
  const svg = render(parse(READ_BEFORE_WRITTEN), 'eventmodel', 'svg', 'dark', { links: true });
  const g = svg.match(/<g class="nd" data-of="view:V" data-id="(rep:\d+:view:V)" data-kind="view" data-label="V\(x\)">(.*?)<\/g><\/g>|<g class="nd" data-of="view:V" data-id="(rep:\d+:view:V)" data-kind="view" data-label="V\(x\)">(.*?)<\/g>/);
  assert.ok(g, 'a repeat group with data-of, data-id, data-kind and data-label');
  const body = g[2] || g[4];
  assert.match(body, />↻<\/text>/);
  assert.match(body, />repeat<\/text>/);
  const orig = svg.match(/<g class="nd" id="view:V" data-id="view:V"[^>]*>(.*?)<\/g>/)[1];
  assert.equal(body.match(/<a class="lnk" href="([^"]+)"/)[1], orig.match(/<a class="lnk" href="([^"]+)"/)[1], 'the same link target');
  assert.doesNotMatch(svg, / id="rep:/, 'no DOM id on a repeat');
  assert.doesNotMatch(svg, /data-id="rep:[^"]*"[^>]*data-lines/);
  assert.match(svg, /↻ = repeat of an element drawn elsewhere/);
  assert.doesNotMatch(render(load('billing.dsl'), 'eventmodel', 'svg', 'dark'), /↻/);
});

/* #205: a read model no recorded event feeds sits just before its first reader, drawn once. */
const UNFED = {
  issue: 'event rate-set { rate }\nreadmodel Config() = [rate-set*] => { rate }\nreadmodel Items(id) = [item-added*(id)] => { id }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]\nUser -> readItem(id)\n  from [Items(id) as item, Config() as config]\n  -[default]-> [item-read { id }]',
  twoReaders: 'event rate-set { rate }\nreadmodel Config() = [rate-set*] => { rate }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]\nUser -> readItem(id)\n  from [Config() as config]\n  -[default]-> [item-read { id }]\nUser -> closeItem(id)\n  from [Config() as config]\n  -[default]-> [item-closed { id }]',
  mixed: 'event rate-set { rate }\nreadmodel Config() = [rate-set*, item-added*] => { rate }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]\nUser -> readItem(id)\n  from [Config() as config]\n  -[default]-> [item-read { id }]',
  policy: 'event rate-set { rate }\nreadmodel Config() = [rate-set*] => { rate }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]\npolicy Notify = item-added { id } from [Config() as config] -> notifier -> notify(id)',
  fromAutomation: 'event rate-set { rate }\nreadmodel Config() = [rate-set*] => { rate }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]\nfrom [Config() as config] -> notifier -> notify(config)',
  unread: 'event rate-set { rate }\nreadmodel Config() = [rate-set*] => { rate }\nUser -> addItem(id)\n  -[default]-> [item-added { id }]',
};

test('read models (#205): one no recorded event feeds sits just before its first reader, drawn once; the others keep their place', () => {
  for (const profile of RULE_SETS) {
    const board = (k) => buildBoard(parse(UNFED[k]), { profile });
    const col = (b, id) => byId(b, id).col;
    for (const k of Object.keys(UNFED)) assert.deepEqual(repeatOf(board(k), 'view:Config'), [], `${k} ${profile}: Config is drawn once`);
    const issue = board('issue');
    assert.equal(col(issue, 'view:Config'), col(issue, 'cmd:readItem') - 1, 'just before its reader');
    assert.equal(col(issue, 'view:Items'), col(issue, 'evt:item-added') + 1, 'a fed read model still sits right of its event');
    const two = board('twoReaders');
    assert.equal(col(two, 'view:Config'), col(two, 'cmd:readItem') - 1, 'just before the first reader');
    assert.ok(col(two, 'cmd:closeItem') > col(two, 'cmd:readItem'));
    const mixed = board('mixed');
    assert.equal(col(mixed, 'view:Config'), col(mixed, 'evt:item-added') + 1, 'one recorded event: right of it, as before');
    for (const k of ['policy', 'fromAutomation', 'unread']) {
      const b = board(k);
      assert.ok(col(b, 'view:Config') > col(b, 'cmd:addItem'), `${k}: at the end of the timeline, as before`);
    }
  }
});

test('read models (#205): unfed read models with the same first reader stack in one column just before it', () => {
  const b = buildBoard(parse('readmodel V(x) = [ late(x) ] => { x }\nreadmodel W(x) = [ late(x) ] => { x }\nuser -> a(x)\nfrom [ V(x), W(x) ]\n  --[default]--> [ done { x } ]'));
  const [v, w] = [byId(b, 'view:V'), byId(b, 'view:W')];
  assert.equal(v.col, w.col);
  assert.deepEqual([v.row, w.row], [0, 1], 'in source order');
  assert.equal(v.col, byId(b, 'cmd:a').col - 1);
  assert.equal(b.nodes.some((n) => n.repeatOf), false);
});

test('repeats: counts, Mermaid and DOT see one element each', () => {
  for (const model of guaranteeModels()) for (const profile of ['core', 'workshop']) {
    const b = buildBoard(model, { profile });
    const svg = render(model, 'eventmodel', 'svg', 'dark', { profile });
    const n = (k) => b.nodes.filter((x) => x.kind === k && !x.repeatOf).length;
    assert.match(svg, new RegExp(`${n('command')} commands?, ${n('event')} events?, ${n('view')} read models?, ${n('policy')} processors?;`));
    assert.match(svg, new RegExp(`; ${b.edges.length} links?,`));
    const graph = boardToGraph(b);
    assert.equal(graph.nodes.some((x) => x.id.startsWith('rep:')), false);
    assert.equal(graph.edges.some((e) => e.from.startsWith('rep:') || e.to.startsWith('rep:')), false);
    for (const f of ['mermaid', 'dot']) assert.doesNotMatch(render(model, 'eventmodel', f, 'dark', { profile }), /rep:|repeat/);
  }
  const g = boardToGraph(buildBoard(load('rate-limiter.dsl')));
  assert.ok(g.edges.some((e) => e.from === 'view:TierLimit' && e.to === 'cmd:makeRequest' && e.style === 'dashed'));
});
