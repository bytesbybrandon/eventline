// Spec 002 (issue #12): one test per review finding. Each was committed failing before its fix.
// Spec 009 Appendix E: F1, F8, Q1, Q2, Q3, Q10 and N1 were about Requirements and went with them; the carried findings
// Dyad's engine did not satisfy are fixed by B6, and the spec 009 items that change them are named in their tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importEventlineDsl } from '../src/adapters/eventline.js';
import { parseArch, archReferences } from '../src/index.js';
import { writeOwnership } from '../src/domain/writes.js';
import { unwrittenStores } from '../src/domain/data.js';
import { api, view, serviceKey, dsl, parse } from './support/archline.js';

const style = (mode = 'eda', persistence = 'event-sourced', topology = 'monolith') => api.setTopology(api.setPersistence(api.setMode(api.baseline(), mode), persistence), topology);
const imported = (fixture, opts = {}) => api.importInto(style(opts.mode, opts.persistence, opts.topology), dsl(`${fixture}.dsl`), fixture);
const at = (v, label) => v.nodes.filter((n) => n.label === label || n.baseLabel === label);
const node = (v, label) => { const ns = at(v, label); assert.equal(ns.length, 1, `one node ${label}, found ${ns.length}`); return ns[0]; };
const edges = (v, pred) => v.edges.filter(pred);
const from = (v, id) => v.edges.filter((e) => e.from === id);
const to = (v, id) => v.edges.filter((e) => e.to === id);
const STYLES = [];
for (const mode of ['eda', 'request-response']) for (const persistence of ['event-sourced', 'state']) for (const topology of ['monolith', 'microservices']) STYLES.push({ mode, persistence, topology });

// Draft facts (T002)
// Spec 002 T002, not a finding Appendix E carries: Dyad's draft keeps its pre-wired edges, which the projection reads.
// The coordinator carried it into spec 009 phase 4 (T046a, 2026-12-23); the domain derives the edges (edgesOf).
test('draft: facts instead of pre-wired edges', () => {
  const d = importEventlineDsl(dsl('rate-limiter.dsl'), { parse, name: 'r' }).value.draft;
  assert.deepEqual(d.edges.filter((e) => ['invoke', 'call', 'trigger', 'project', 'query'].includes(e.rel)), []);
  assert(Array.isArray(d.policies) && d.policies.length > 0);
  assert(d.readModels.some((r) => r.name === 'TierLimit'));
  assert.deepEqual(d.commandReads.find((c) => c.command === 'makeRequest')?.reads, ['TierLimit']);
  const c = importEventlineDsl(dsl('contexts.dsl'), { parse, name: 'c' }).value.draft;
  assert.equal(c.readModels.find((r) => r.name === 'OrderStatus').context, 'Orders');
});

// User Story 1
test('F3: a name that issues commands and works for a policy is one worker, calling owners directly', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('contexts', { topology }));
    const charger = node(v, 'charger');
    assert.equal(charger.role, 'worker', topology);
    assert(!from(v, charger.id).some((e) => ['lb', 'api'].includes(v.nodes.find((n) => n.id === e.to)?.role) && topology === 'microservices'), topology);
    assert(!v.nodes.some((n) => n.role === 'actor' && n.label === 'charger'), topology);
  }
});

test('F4, F5: no name repeats in an edge label or trace list', () => {
  for (const f of ['payment-webhook', 'service-worker', 'rate-limiter', 'twitter-pure', 'contexts']) {
    for (const topology of ['monolith', 'microservices']) {
      const v = view(imported(f, { topology }));
      for (const e of v.edges) { const parts = e.label.split(', '); assert.equal(new Set(parts).size, parts.length, `${f} ${topology} ${e.label}`); }
      for (const n of v.nodes) assert.equal(new Set(n.sourceRefs).size, n.sourceRefs.length, `${f} ${topology} ${n.label}`);
    }
  }
});

test('F5: a policy with no worker is one automation, not a worker named after its event', () => {
  const v = view(imported('service-worker'));
  const auto = node(v, 'orphan-event policy');
  assert.equal(auto.role, 'automation');
  assert.equal(auto.kind, 'automation');
  assert(auto.sourceRefs.includes('orphan-event'));
  assert(!v.nodes.some((n) => n.role === 'worker' && n.label === 'orphan-event'));
});

test('F5: a scheduled policy with no worker is one automation labelled with its schedule, which it traces to', () => {
  const text = 'actor User\nUser -> go(id)\n  -[default]-> [went { id }]\n\nevery 1 hours\n  -> [tick { id }]\n';
  const v = view(api.importInto(style(), text, 'scheduled'));
  const auto = node(v, 'every 1 hours policy');
  assert.equal(auto.role, 'automation');
  assert(auto.sourceRefs.includes('every 1 hours'));
});

test('F6: a policy that records events writes them to its owner store, with no arrow to the entry tier', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('twitter-pure', { topology }));
    const w = node(v, 'trending-analyzer');
    const out = from(v, w.id);
    assert(out.some((e) => v.nodes.find((n) => n.id === e.to)?.role === 'store' && e.label === 'append'), topology);
    assert(!out.some((e) => v.nodes.find((n) => n.id === e.to)?.role === 'api'), topology);
  }
});

test('F7: no invoke arrows; one arrow per call, to the owner, never ending at the gateway', () => {
  for (const s of STYLES) {
    for (const f of ['twitter-pure', 'keywords', 'payment-webhook']) {
      const v = view(imported(f, s));
      assert.deepEqual(edges(v, (e) => e.label === 'invoke'), [], `${f} ${JSON.stringify(s)}`);
    }
  }
  const v = view(imported('twitter-pure', { topology: 'microservices' }));
  const calls = from(v, node(v, 'notification-worker').id).filter((e) => e.label === 'sendLikeNotification');
  assert.equal(calls.length, 1);
  assert.notEqual(v.nodes.find((n) => n.id === calls[0].to).role, 'api');
});

test('Q8: an actor that sends no commands has no arrow', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('twitter-pure', { topology }));
    const admin = node(v, 'Admin');
    assert.deepEqual([...from(v, admin.id), ...to(v, admin.id)], [], topology);
  }
});

test('Q6: from reads are drawn caller to callee through the owner', () => {
  const mono = view(imported('rate-limiter'));
  const tier = node(mono, 'TierLimit');
  assert(to(mono, tier.id).some((e) => e.label === 'read' && mono.nodes.find((n) => n.id === e.from).role === 'api'));
  const micro = view(imported('rate-limiter', { topology: 'microservices' }));
  assert(to(micro, node(micro, 'TierLimit').id).some((e) => e.label === 'read'));
});

// User Story 3
const micro = (fixture, opts = {}) => view(imported(fixture, { ...opts, topology: 'microservices' }));
const roleOf = (v, id) => v.nodes.find((n) => n.id === id)?.role;

// Spec 009 FR-009 and FR-010 replace spec 002's bus in every style with the middle ground (owner, #227).
const SPLIT = ['microservices', 'serverless'];
test('Q12, FR-009 (B1): one bus in event-driven split topologies, none in request-response, a monolith\'s only over state', () => {
  for (const mode of ['eda', 'request-response']) {
    for (const persistence of ['event-sourced', 'state']) {
      for (const topology of ['monolith', ...SPLIT]) {
        const expected = mode === 'eda' && (topology !== 'monolith' || persistence === 'state') ? 1 : 0;
        const s = `${mode} ${persistence} ${topology}`;
        assert.equal(view(style(mode, persistence, topology)).nodes.filter((n) => n.role === 'bus').length, expected, `baseline ${s}`);
        assert.equal(view(imported('contexts', { mode, persistence, topology })).nodes.filter((n) => n.role === 'bus').length, expected, s);
      }
    }
  }
});

// #273 (spec 009 B16): a relay relays what is written, so a store no command or policy writes gets none.
test('B16: an imported split design draws an outbox relay only for a store something writes', () => {
  const FIXTURES = ['twitter-pure', 'payment-webhook', 'rate-limiter', 'contexts', 'service-worker', 'keywords'];
  for (const fixture of FIXTURES) {
    for (const topology of SPLIT) {
      const s = `${fixture} ${topology}`;
      const v = view(imported(fixture, { mode: 'eda', persistence: 'state', topology }));
      for (const st of v.nodes.filter((n) => n.role === 'store')) {
        const written = to(v, st.id).some((e) => e.label.split(', ').includes('write'));
        const relayed = from(v, st.id).some((e) => roleOf(v, e.to) === 'outbox-relay');
        assert.equal(relayed, written, `${st.label} ${s}`);
      }
    }
  }
  const v = micro('twitter-pure', { persistence: 'state' });
  assert.deepEqual(v.nodes.filter((n) => n.role === 'outbox-relay').map((n) => n.label).sort(), ['TweetFeed Outbox Relay', 'UserFollows Outbox Relay', 'UserTimeline Outbox Relay']);
});

// #275: a relay line on a store that gets no relay, because nothing writes it, is warned about, once per store.
test('B16: a relay line on a store nothing writes is warned about', () => {
  const unwritten = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.filter((d) => d.rule === 'relay-unwritten');
  const targetOf = (doc, d) => doc.arch.split('\n')[d.source.line - 1].match(/^primary (\S+)/)[1];
  const ghost = '\nreadmodel Ghosts(id) = [ghost-seen(id)] => { id }\n\nmystery-happened { id }\n  -> ghost-worker -> [\n    ghost-seen { id }\n  ]\n';
  // Commands that record nothing write no store at all.
  const quiet = 'actor Customer { auth: session }\n\ncontext Orders {\n  boundary Order(orderId)\n\n  Customer -> placeOrder(orderId: id) in Order(orderId)\n    --[default]--> reject CLOSED\n}\n';
  const FIXTURES = ['twitter-pure', 'payment-webhook', 'rate-limiter', 'contexts', 'service-worker', 'keywords'];
  for (const [fixture, text] of [...FIXTURES.map((f) => [f, dsl(`${f}.dsl`)]), ['twitter-pure + ghost', dsl('twitter-pure.dsl') + ghost], ['quiet', quiet]]) {
    for (const topology of SPLIT) {
      const s = `${fixture} ${topology}`;
      const base = api.importInto(style('eda', 'state', topology), text, 'x');
      const doc = api.lines(base, ...['Core', ...base.draft.services.map((sv) => sv.label)].map((n) => `primary ${n} { relay: cdc }`));
      const v = view(doc);
      const idle = v.nodes.filter((n) => n.role === 'store' && !from(v, n.id).some((e) => roleOf(v, e.to) === 'outbox-relay')).map((n) => n.primary).sort();
      const warnings = unwritten(doc);
      assert.deepEqual(warnings.map((d) => serviceKey(targetOf(doc, d))).sort(), idle, s);
      assert(warnings.every((d) => d.severity === 'warn'), s);
    }
  }
  const tw = api.lines(imported('twitter-pure', { persistence: 'state', topology: 'microservices' }), 'primary Core { relay: cdc }', 'primary TweetFeed { relay: polling }');
  assert.deepEqual(unwritten(tw).map((d) => d.message), ['Core has no outbox relay: no command or policy writes its store']);
  // A unit's line configures its members' stores, which are written.
  assert.deepEqual(unwritten(api.lines(tw, 'unit Social { services: TweetFeed, UserTimeline }', 'primary Social { relay: cdc }')).map((d) => d.message), ['Core has no outbox relay: no command or policy writes its store']);
  // The baseline has no model to say what writes, so it keeps its relay (B16).
  assert.deepEqual(unwritten(api.lines(style('eda', 'state', 'microservices'), 'primary Core { relay: cdc }')), []);
  // Elsewhere the store has a relay, or relay-unused already names the line.
  for (const [mode, persistence, topology] of [['eda', 'state', 'monolith'], ['eda', 'event-sourced', 'microservices'], ['request-response', 'state', 'microservices']]) {
    assert.deepEqual(unwritten(api.lines(imported('twitter-pure', { mode, persistence, topology }), 'primary Core { relay: cdc }')), [], `${mode} ${persistence} ${topology}`);
  }
});

// #280: a policy triggered by an event only another policy records is owned by that policy's owners, in the view and in
// the rules, which share one ownership decision (writeOwnership).
test('#280: a policy chained on another policy writes the store of that policy\'s owner', () => {
  const chain = (ev, by, next) => `\nreadmodel Chained(id) = [${next}(id)] => { id }\n\n${ev} { id }\n  -> ${by} -> [\n    ${next} { id }\n  ]\n`;
  const warned = (doc, rule) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.filter((d) => d.rule === rule);
  // twitter-pure has a Core Service, for the worker's call, which records nothing: the chain must not write its store.
  // The deeper policy comes first, so its trigger's policy is met only later; the loop of two policies records only
  // what the other records, and falls back to the Core Service.
  const loop = '\nloop-a { id }\n  -> a-worker -> [\n    loop-b { id }\n  ]\n\nloop-b { id }\n  -> b-worker -> [\n    loop-a { id }\n  ]\n';
  const tw = dsl('twitter-pure.dsl') + chain('trend-archived', 'archive-notifier', 'archive-notified') + chain('trend-detected', 'trend-archiver', 'trend-archived').replace('Chained', 'Archived') + loop;
  for (const topology of SPLIT) {
    const base = api.importInto(style('eda', 'state', topology), tw, 'x');
    const v = view(api.lines(base, 'primary Core { relay: cdc }'));
    const holders = (ev) => v.nodes.filter((n) => n.role === 'store' && n.sourceRefs.includes(ev)).map((n) => n.primary);
    for (const ev of ['trend-archived', 'archive-notified']) assert.deepEqual(holders(ev), [serviceKey('UserTimeline')], `${ev} ${topology}`);
    for (const ev of ['loop-a', 'loop-b']) assert.deepEqual(holders(ev), ['el:microservice:core'], `${ev} ${topology}`);
    // Only the loop writes the Core Service's store, so it keeps its relay and nothing warns.
    const core = v.nodes.find((n) => n.role === 'store' && n.primary === 'el:microservice:core');
    assert(to(v, core.id).some((e) => e.label.split(', ').includes('write')), topology);
    assert.deepEqual(warned(api.lines(base, 'primary Core { relay: cdc }'), 'relay-unwritten'), [], topology);
    const quiet = api.importInto(style('eda', 'state', topology), tw.replace(loop, ''), 'x');
    assert.deepEqual(warned(api.lines(quiet, 'primary Core { relay: cdc }'), 'relay-unwritten').length, 1, topology);
    const qv = view(quiet);
    assert(!to(qv, qv.nodes.find((n) => n.role === 'store' && n.primary === 'el:microservice:core').id).some((e) => e.label.split(', ').includes('write')), topology);
  }
  // A draft without services, unbound commands or their events: the Core Service runs everything and nothing is written.
  assert.deepEqual([writeOwnership({}).core, [...writeOwnership({}).written]], [true, []]);
  assert.deepEqual(unwrittenStores({}), ['Core']);
  const sv = { key: 'k', label: 'K', commands: ['a'], events: ['e'] };
  assert.deepEqual(writeOwnership({ services: [sv], unboundCommands: ['b'] }).recordedBy('e'), ['k']);
  // payment-webhook has no Core Service: the chained event is recorded, so nothing warns it is not.
  const pw = dsl('payment-webhook.dsl') + chain('payment-fraud-detected', 'fraud-reviewer', 'payment-held');
  for (const topology of SPLIT) {
    const doc = api.importInto(style('request-response', 'state', topology), pw, 'x');
    const v = view(doc);
    assert(v.nodes.some((n) => n.role === 'store' && n.sourceRefs.includes('payment-held')), topology);
    assert.deepEqual(warned(doc, 'event-unrecorded').filter((d) => d.message.includes('payment-held')), [], topology);
  }
});

test('FR-010 (B2): state stores publish through their relay, event stores directly; no relay without a bus; workers hear only the bus', () => {
  for (const mode of ['eda', 'request-response']) {
    for (const persistence of ['event-sourced', 'state']) {
      for (const topology of SPLIT) {
        const s = `${mode} ${persistence} ${topology}`;
        const v = view(imported('contexts', { mode, persistence, topology }));
        const bus = v.nodes.find((n) => n.role === 'bus');
        const relays = v.nodes.filter((n) => n.role === 'outbox-relay');
        if (!bus) { assert.deepEqual(relays, [], s); continue; }
        for (const st of v.nodes.filter((n) => n.role === 'store')) {
          const out = from(v, st.id);
          if (persistence === 'state') assert(out.some((e) => roleOf(v, e.to) === 'outbox-relay'), `${st.label} ${s}`);
          else assert(out.some((e) => e.to === bus.id && e.label === 'publish'), `${st.label} ${s}`);
        }
        if (persistence === 'event-sourced') assert.deepEqual(relays, [], s);
        for (const w of v.nodes.filter((n) => ['worker', 'automation'].includes(n.role))) {
          assert(!to(v, w.id).some((e) => roleOf(v, e.from) === 'store'), `${w.label} ${s}`);
        }
      }
    }
  }
});

test('F2, FR-009: each event lives only in its recorder owner store; unrecorded events only on the bus', () => {
  for (const persistence of ['event-sourced', 'state']) {
    const v = micro('rate-limiter', { persistence });
    const listing = (ev) => v.nodes.filter((n) => n.role === 'store' && n.sourceRefs.includes(ev)).map((n) => n.label);
    assert.equal(listing('user-auth-failed').length, 1, persistence);
    for (const f of ['twitter-pure', 'contexts', 'rate-limiter']) {
      const w = micro(f, { persistence });
      const seen = new Map();
      for (const s of w.nodes.filter((n) => n.role === 'store')) for (const r of s.sourceRefs) { assert(!seen.has(r), `${f} ${r} in ${seen.get(r)} and ${s.label}`); seen.set(r, s.label); }
    }
    const t = micro('twitter-pure', { persistence });
    assert(t.nodes.find((n) => n.role === 'bus').sourceRefs.includes('user-created'), persistence);
    assert(!t.nodes.some((n) => n.role === 'store' && n.sourceRefs.includes('user-created')), persistence);
  }
});

test('Q7: each trigger reaches its consumer once', () => {
  const v = micro('rate-limiter');
  const keys = v.edges.filter((e) => ['worker', 'automation'].includes(roleOf(v, e.to))).map((e) => `${e.to}:${e.label}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('Q5, FR-010: a read model belongs to one service and is queried through it', () => {
  const v = micro('contexts');
  const status = node(v, 'OrderStatus');
  const orders = node(v, 'Orders Service');
  assert(edges(v, (e) => e.from === orders.id && e.to === status.id && e.label === 'query').length === 1);
  assert(!from(v, status.id).some((e) => roleOf(v, e.to) === 'api'));
  assert(edges(v, (e) => roleOf(v, e.from) === 'api' && e.to === orders.id).length >= 1);
});

test('Q14: a state database lists the events its service records', () => {
  const v = micro('contexts', { persistence: 'state' });
  assert(node(v, 'Orders Database').sourceRefs.includes('order-placed'));
  assert(node(v, 'Payments Database').sourceRefs.includes('payment-captured'));
});

test('Q4, FR-011 (B3): a unit keeps each member and store, groups them, and member scale wins', () => {
  let doc = api.importInto(style('eda', 'event-sourced', 'microservices'), dsl('contexts.dsl'), 'contexts');
  doc = api.scale(api.group(doc, 'Fulfilment', ['Payments', 'Shipping'], 'deployment'), 'og:fulfilment', 3);
  let v = view(doc);
  for (const name of ['Payments', 'Shipping']) {
    assert.equal(node(v, `${name} Service`).instances, 3, name);
    assert.equal(at(v, `${name} Event Store`).length, 1, name);
  }
  const unit = v.groups.find((g) => g.kind === 'unit');
  assert.deepEqual([...unit.members].sort(), [serviceKey('Payments'), serviceKey('Shipping')].sort());
  v = view(api.scale(doc, serviceKey('Payments'), 5));
  assert.equal(node(v, 'Payments Service').instances, 5);
  assert.equal(node(v, 'Shipping Service').instances, 3);
});

test('FR-011 (B3): run and primary lines naming a unit apply to each member, a member\'s own line winning; ungrouping removes them', () => {
  const unit = api.group(imported('contexts', { topology: 'microservices' }), 'Fulfilment', ['Payments', 'Shipping'], 'deployment');
  const doc = api.lines(unit, 'run Fulfilment on functions', 'run Shipping on containers', 'primary Fulfilment { kind: document }', 'primary Payments { kind: relational }');
  const v = view(doc);
  const on = Object.fromEntries(v.compute.map((c) => [c.name, c.on]));
  assert.deepEqual([on.Orders, on.Payments, on.Shipping], ['containers', 'functions', 'containers']);
  assert.match(node(v, 'Payments Event Store').detail, /^relational/);
  assert.match(node(v, 'Shipping Event Store').detail, /^document/);
  assert.doesNotMatch(node(v, 'Orders Event Store').detail ?? '', /document|relational/);
  const back = api.ungroup(api.scale(doc, 'og:fulfilment', 3), 'fulfilment');
  assert.doesNotMatch(back.arch, /Fulfilment/);
  assert.match(back.arch, /run Shipping on containers/);
  assert.match(back.arch, /primary Payments \{ kind: relational \}/);
});

test('FR-011 (B3): the rules read a unit\'s run line for each member without its own', () => {
  const doc = api.lines(imported('twitter-pure', { topology: 'microservices' }), 'unit Social { services: TweetFeed, UserTimeline }', 'run Social on functions', 'scale TweetFeed fixed 2', 'primary TweetFeed { kind: relational }');
  const rules = (d) => parseArch(d.arch, archReferences(d.draft)).diagnostics.map((x) => x.rule);
  assert.ok(rules(doc).includes('scale-ignored'));
  assert.ok(rules(doc).includes('function-connections'));
  const own = api.lines(doc, 'run TweetFeed on containers');
  assert.ok(!rules(own).includes('scale-ignored'));
  assert.ok(!rules(own).includes('function-connections'));
});

test('FR-011 (B3): a unit\'s members keep their own stores, so a step between them must be taken back; a shared store does not', () => {
  const base = imported('contexts', { topology: 'microservices' });
  const undo = (share) => Object.fromEntries(view(api.group(base, 'Fulfilment', ['Payments', 'Shipping'], share)).workflows[0].steps.map((s) => [s.command, s.needsUndo]));
  assert.equal(undo('deployment').capturePayment, true);
  assert.equal(undo('store').capturePayment, false);
});

test('core service exists only when something falls back to it', () => {
  assert.equal(at(micro('contexts'), 'Core Service').length, 0);
  assert.equal(at(micro('twitter-pure'), 'Core Service').length, 1);
  assert.equal(at(view(style('eda', 'event-sourced', 'microservices')), 'Core Service').length, 1);
});

// User Story 4
test('Q13: the baseline writes its store and the entry is API Server in both modes', () => {
  for (const mode of ['eda', 'request-response']) {
    for (const persistence of ['event-sourced', 'state']) {
      const v = view(style(mode, persistence));
      const writeLabel = persistence === 'event-sourced' ? 'append' : 'write';
      assert(v.edges.some((e) => roleOf(v, e.from) === 'api' && roleOf(v, e.to) === 'store' && e.label === writeLabel), `${mode} ${persistence}`);
      assert.equal(v.nodes.find((n) => n.role === 'api').label, 'API Server', `${mode} ${persistence}`);
    }
  }
});

// Second review of the new recordings
test('N2: a policy owner falls back to the service that records the same events before the core service', () => {
  const v = micro('rate-limiter');
  const auto = node(v, 'unavailable-shard-request-received policy');
  const target = from(v, auto.id).find((e) => e.label === 'append').to;
  assert(v.nodes.find((n) => n.id === target).sourceRefs.includes('request-logged'));
});

// Not a finding spec 009 Appendix E carries (spec 002's second review); spec 009 B13 (coordinator, 2026-12-23).
test('N3: the gateway arrow to the core service lists its own commands, or is absent; core writes only what it records', () => {
  const t = micro('twitter-pure');
  const core = node(t, 'Core Service');
  assert(!t.edges.some((e) => e.to === core.id && roleOf(t, e.from) === 'api' && e.label === 'route'));
  assert(!from(t, core.id).some((e) => e.label === 'append'));
  const r = micro('rate-limiter');
  const rcore = node(r, 'Core Service');
  assert(r.edges.some((e) => e.to === rcore.id && roleOf(r, e.from) === 'api' && e.label.split(', ').includes('authenticate')));
});

test('N4: projections are labelled project in both persistences', () => {
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of ['monolith', 'microservices']) {
      const v = view(imported('twitter-pure', { persistence, topology }));
      assert(!v.edges.some((e) => e.label === 'read' && roleOf(v, e.from) === 'store'), `${persistence} ${topology}`);
    }
  }
});

test('N6: a read model on a shared store projects all events in that store from it, not also from the bus', () => {
  const doc = api.group(imported('contexts', { topology: 'microservices' }), 'Everything', ['Orders', 'Payments', 'Shipping'], 'store');
  const v = view(doc);
  const sources = to(v, node(v, 'OrderStatus').id).filter((e) => e.label === 'project').map((e) => roleOf(v, e.from));
  assert.deepEqual(sources, ['store']);
});

// Spec 009 Appendix B, B12 (coordinator, 2026-12-23, reversible): without a bus, a read model's event that nothing in
// the model records feeds it from no store, where Dyad fed it from every service's store, and a warning names both.
const unfed = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.filter((d) => d.rule === 'event-unrecorded');
const projectedFrom = (v, label) => to(v, node(v, label).id).filter((e) => e.label === 'project').map((e) => v.nodes.find((n) => n.id === e.from).label).sort();
test('B12: an event nothing records feeds no read model in a request-response split design, and is warned about', () => {
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of SPLIT) {
      const s = `${persistence} ${topology}`;
      const store = persistence === 'state' ? 'Database' : 'Event Store';
      const tw = imported('twitter-pure', { mode: 'request-response', persistence, topology });
      const v = view(tw);
      assert.deepEqual(projectedFrom(v, 'UserProfile'), [], s);
      assert.deepEqual(projectedFrom(v, 'UserTimeline'), ['TweetFeed', 'UserFollows', 'UserTimeline'].map((n) => `${n} ${store}`), s);
      const warnings = unfed(tw);
      assert.deepEqual(warnings.map((d) => d.severity), ['warn', 'warn'], s);
      for (const ev of ['user-created', 'user-updated']) assert(warnings.some((d) => d.message.includes(ev) && d.message.includes('UserProfile')), `${ev} ${s}`);
      // An event of the Core Service's commands feeds from the Core Service's store.
      const r = view(imported('rate-limiter', { mode: 'request-response', persistence, topology }));
      assert.deepEqual(projectedFrom(r, 'TierLimit'), [], s);
      assert.deepEqual(projectedFrom(r, 'UserQuota'), [`Core ${store}`, `UserRateLimit ${store}`], s);
    }
  }
  for (const [mode, topology] of [['eda', 'microservices'], ['request-response', 'monolith']]) assert.deepEqual(unfed(imported('twitter-pure', { mode, topology })), [], `${mode} ${topology}`);
});

// B12 for workers (coordinator, 2026-12-23, reversible): without a bus, an event nothing records triggers its worker from
// no service and is listed on no store, where Dyad did both from every service; the warning names the worker.
const listedOn = (v, ev) => v.nodes.filter((n) => (n.sourceRefs || []).includes(ev) && ['store', 'bus'].includes(n.role)).map((n) => n.label);
test('B12: an event nothing records triggers no worker in a request-response split design, is listed on no store, and is warned about', () => {
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of SPLIT) {
      const s = `${persistence} ${topology}`;
      for (const [fixture, ev, worker] of [['rate-limiter', 'unavailable-shard-request-received', 'unavailable-shard-request-received policy']]) {
        const doc = imported(fixture, { mode: 'request-response', persistence, topology });
        const v = view(doc);
        assert.deepEqual(to(v, node(v, worker).id).filter((e) => e.label === ev).map((e) => e.from), [], `${fixture} ${s}`);
        assert.deepEqual(listedOn(v, ev), [], `${fixture} ${s}`);
        assert(unfed(doc).some((d) => d.severity === 'warn' && d.message.includes(ev) && d.message.includes(worker)), `${fixture} ${s}`);
      }
      const tw = view(imported('twitter-pure', { mode: 'request-response', persistence, topology }));
      assert.deepEqual(listedOn(tw, 'user-created'), [], s);
      // An event a policy records is recorded: it is listed on the store of the policy's owner, one store.
      assert.equal(listedOn(tw, 'trend-detected').length, 1, s);
    }
  }
});

// B12 for policies (coordinator, 2026-12-23, reversible): an event only a policy records is recorded by the policy's
// owner, so one whose policy has no owner is recorded by nothing; without a bus it is drawn nowhere, and warned about.
test('B12: an event only an ownerless policy records feeds no read model in a request-response split design, and is warned about', () => {
  const ghost = '\nreadmodel Ghosts(id) = [ghost-seen(id)] => { id }\n\nmystery-happened { id }\n  -> ghost-worker -> [\n    ghost-seen { id }\n  ]\n';
  const withGhost = (fixture, opts) => api.importInto(style(opts.mode, opts.persistence, opts.topology), dsl(`${fixture}.dsl`) + ghost, fixture);
  const ghostWarnings = (doc) => unfed(doc).filter((d) => d.message.includes('ghost-seen'));
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of SPLIT) {
      const s = `${persistence} ${topology}`;
      // contexts has no Core Service, so nothing owns the policy.
      const doc = withGhost('contexts', { mode: 'request-response', persistence, topology });
      const v = view(doc);
      assert.deepEqual(projectedFrom(v, 'Ghosts'), [], s);
      assert.deepEqual(listedOn(v, 'ghost-seen'), [], s);
      const warnings = ghostWarnings(doc);
      assert.equal(warnings.length, 1, s);
      assert.equal(warnings[0].severity, 'warn', s);
      assert(warnings[0].message.includes('Ghosts'), s);
      // twitter-pure has a Core Service, which owns the policy, so the event is recorded and not warned about.
      const tw = withGhost('twitter-pure', { mode: 'request-response', persistence, topology });
      assert.equal(projectedFrom(view(tw), 'Ghosts').length, 1, s);
      assert.deepEqual(ghostWarnings(tw), [], s);
    }
  }
  assert.deepEqual(ghostWarnings(withGhost('contexts', { mode: 'eda', topology: 'microservices' })), []);
});

// Coordinator, 2026-12-23, reversible: without a bus, a read model whose model lists no events projects from no store,
// and the read-model-unfed warning names it.
test('a read model with no events projects from no store in a request-response split design, and is warned about', () => {
  const text = dsl('twitter-pure.dsl') + '\nreadmodel Empty(userId) = [] => { name }\n';
  const unfedRm = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.filter((d) => d.rule === 'read-model-unfed');
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of SPLIT) {
      const s = `${persistence} ${topology}`;
      const doc = api.importInto(style('request-response', persistence, topology), text, 'x');
      assert.deepEqual(projectedFrom(view(doc), 'Empty'), [], s);
      const warnings = unfedRm(doc);
      assert.deepEqual(warnings.map((d) => d.severity), ['warn'], s);
      assert(warnings[0].message.includes('Empty'), s);
      assert(!unfed(doc).some((d) => d.message.includes('Empty')), s);
    }
  }
  for (const [mode, topology] of [['eda', 'microservices'], ['request-response', 'monolith']]) assert.deepEqual(unfedRm(api.importInto(style(mode, 'event-sourced', topology), text, 'x')), [], `${mode} ${topology}`);
});
