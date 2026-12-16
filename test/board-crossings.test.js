'use strict';

/* Issue #102: on the board an arrow touches only its two ends, and no label sits on a line, a box, a note, a bracket or
 * another label. Checked on the geometry renderBoard draws from (boardGeometry), for the issue's model, every example and
 * every guarantee model, under every rule set, with unused read models shown and hidden. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');
const { boardGeometry, gridOf, routeEdges, excessFloor } = require('../lib/diagram/geometry');
const { PROFILES } = require('../lib/rules/catalogue');

const root = path.join(__dirname, '..');
const ISSUE = `policy NotifyLiker = tweet-liked { tweetId, userId }
  -[userId != ownerId]-> notification-worker -> sendLikeNotification(tweetId, userId)
  -[default]-> audit-worker -> recordLike(tweetId)

readmodel OrdersToShip(cartId) = [order-placed*(cartId)] => { cartId }
policy ShipOrders = from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)
policy NightlyReport = every 1 days -> reporter -> buildReport()
`;
const MODELS = {
  'issue-102': ISSUE,
  ...Object.fromEntries(fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [`example-${f.slice(0, -4)}`, fs.readFileSync(path.join(root, 'examples', f), 'utf8')])),
  forms: fs.readFileSync(path.join(__dirname, 'fixtures', 'guarantee', 'forms.dsl'), 'utf8'),
  unscoped: 'system Plain {\n  region: a, b\n}\nuser -> go(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id }\nx-done { id } -> w -> other(id)\n',
  undrawable: 'user -> go(id) @link(to="deployment") @link(to="contextmap")\n  -[default]-> [x-done { id }]\n',
  stray: 'system Stray {\n  region: a\n}\nuser -> go(id) in Ghost(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id } @cache(key="v")\n',
};

/* Whether segment p-q enters rectangle r shrunk by `pad` (Liang-Barsky clip). */
function segHits(p, q, r, pad = 0) {
  const [x0, y0] = p;
  const dx = q[0] - x0;
  const dy = q[1] - y0;
  let t0 = 0;
  let t1 = 1;
  for (const [pp, qq] of [[-dx, x0 - (r.x + pad)], [dx, r.x + r.w - pad - x0], [-dy, y0 - (r.y + pad)], [dy, r.y + r.h - pad - y0]]) {
    if (pp === 0) { if (qq <= 0) return false; continue; }
    const t = qq / pp;
    if (pp < 0) { if (t >= t1) return false; if (t > t0) t0 = t; } else { if (t <= t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-9;
}
const segs = (pts) => pts.slice(1).map((q, i) => [pts[i], q]);
const pathHits = (pts, r, pad = 0) => segs(pts).some(([p, q]) => segHits(p, q, r, pad));
const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (p, r) => p[0] > r.x && p[0] < r.x + r.w && p[1] > r.y && p[1] < r.y + r.h;
const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const outline = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y]];
const crossings = (pts, r) => pts.reduce((n, p, i) => n + (i > 0 && inside(pts[i - 1], r) !== inside(p, r) ? 1 : 0), 0);
const name = (e) => `${e.edge.from} -> ${e.edge.to}`;

/* Every way the geometry breaks FR-001, FR-002 or FR-014, as messages. */
function problems(geo) {
  const out = [];
  const labels = [...geo.edges.filter((e) => e.label).map((e) => ({ of: `label "${e.label.text}" (${name(e)})`, box: e.label })), ...geo.brackets.filter((b) => b.label).map((b) => ({ of: `bracket label "${b.text}"`, box: b.label }))];
  for (const e of geo.edges) {
    for (const [id, r] of geo.boxes) if (id !== e.edge.from && id !== e.edge.to && pathHits(e.points, r, 2)) out.push(`${name(e)} crosses box ${id}`);
    for (const n of geo.notes) if (pathHits(e.points, n)) out.push(`${name(e)} crosses note "${n.text}" of ${n.of}`);
    for (const b of geo.brackets) {
      const want = inside(centre(geo.boxes.get(e.edge.from)), b) !== inside(centre(geo.boxes.get(e.edge.to)), b) ? 1 : 0;
      const got = crossings(e.points, b);
      if (got !== want) out.push(`${name(e)} crosses bracket ${b.id} ${got} times, allowed ${want}`);
      if (b.label && pathHits(e.points, b.label)) out.push(`${name(e)} crosses bracket label "${b.text}"`);
    }
  }
  for (const [i, l] of labels.entries()) {
    for (const e of geo.edges) if (pathHits(e.points, l.box)) out.push(`${l.of} meets arrow ${name(e)}`);
    for (const [id, r] of geo.boxes) if (meets(l.box, r)) out.push(`${l.of} meets box ${id}`);
    for (const n of geo.notes) if (meets(l.box, n)) out.push(`${l.of} meets note "${n.text}"`);
    for (const b of geo.brackets) if (pathHits(outline(b), l.box)) out.push(`${l.of} meets bracket ${b.id}`);
    for (const o of labels.slice(i + 1)) if (meets(l.box, o.box)) out.push(`${l.of} meets ${o.of}`);
  }
  return out;
}

for (const [model, text] of Object.entries(MODELS)) {
  test(`board crossings: ${model} has no arrow through a box, note or bracket label, and no label on a line or box`, () => {
    const parsed = parse(text);
    const found = [];
    for (const profile of PROFILES) for (const showUnused of [true, false]) found.push(...problems(boardGeometry(buildBoard(parsed, { profile, showUnused }))).map((p) => `${profile}${showUnused ? '' : ' (unused hidden)'}: ${p}`));
    assert.deepEqual(found, []);
  });
}

test('board crossings: the check names an arrow through a box and a label on a line', () => {
  const box = (x, y) => ({ x, y, w: 100, h: 40 });
  const geo = {
    boxes: new Map([['a', box(0, 0)], ['b', box(150, 0)], ['c', box(300, 0)]]),
    notes: [],
    brackets: [],
    edges: [{ edge: { from: 'a', to: 'c' }, points: [[100, 20], [300, 20]], label: { text: 'g', x: 120, y: 14, w: 20, h: 13 } }],
  };
  assert.deepEqual(problems(geo), ['a -> c crosses box b', 'label "g" (a -> c) meets arrow a -> c']);
});


/* Issue #133: on the 2x bench model (scripts/bench.js's copy rule, built here) one arrow cannot keep the bracket rule:
 * both its ends are inside TweetFeed, and UserFollowsX1 walls the columns between them at TweetFeed's full height. */
function benchCopies(n) {
  const src = fs.readFileSync(path.join(root, 'examples', 'twitter-pure.dsl'), 'utf8');
  const body = src.replace(/^system[\s\S]*?^}\n?/m, '');
  const names = [...new Set(parse(src).boundaries.map((b) => b.name))];
  let text = src;
  for (let i = 1; i < n; i++) text += `\n${names.reduce((t, b) => t.replace(new RegExp(`\\b${b}\\b`, 'g'), `${b}X${i}`), body.replace(/\b([a-z]+(?:-[a-z]+)+)\b/g, `$1-x${i}`).replace(/\b([a-z][A-Za-z]+)\(/g, `$1X${i}(`))}`;
  return text;
}

test('board crossings: an arrow walled in by brackets keeps its least-bad route, at the proven floor of 2 (#133)', () => {
  const parsed = parse(benchCopies(2));
  const board = buildBoard(parsed, { showUnused: true });
  const grid = gridOf(board);
  const broken = routeEdges(board, grid).filter((r) => r.excess > 0);
  assert.deepEqual(broken.map((r) => [r.e.from, r.e.to, r.excess, excessFloor(grid, r.a, r.b)]), [['evt:tweet-created-x1', 'view:UserTimelineX1', 2, 2]]);
  const found = [];
  for (const profile of PROFILES) found.push(...problems(boardGeometry(buildBoard(parsed, { profile, showUnused: false }))).map((p) => `${profile}: ${p}`));
  assert.deepEqual(found, []);
});
