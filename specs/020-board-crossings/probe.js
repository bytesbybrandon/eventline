'use strict';

/* Measures issue #102 on the drawn board: for each model under each rule set, the arrows that cross a box other than
   their two ends, and the arrow labels that overlap an arrow or a box. Reads the SVG renderBoard draws, so it sees the
   same geometry a reader sees. Usage: node specs/020-board-crossings/probe.js [--detail] */
const fs = require('node:fs');
const path = require('node:path');
const { parse, render } = require('../../lib');
const { PROFILES } = require('../../lib/rules/catalogue');

const root = path.join(__dirname, '..', '..');
const ISSUE = `policy NotifyLiker = tweet-liked { tweetId, userId }
  -[userId != ownerId]-> notification-worker -> sendLikeNotification(tweetId, userId)
  -[default]-> audit-worker -> recordLike(tweetId)

readmodel OrdersToShip(cartId) = [order-placed*(cartId)] => { cartId }
policy ShipOrders = from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)
policy NightlyReport = every 1 days -> reporter -> buildReport()
`;

function models() {
  const out = { 'issue-102': ISSUE };
  for (const f of fs.readdirSync(path.join(root, 'examples')).filter((x) => x.endsWith('.dsl'))) out[`example-${f.slice(0, -4)}`] = fs.readFileSync(path.join(root, 'examples', f), 'utf8');
  const g = path.join(root, 'test', 'fixtures', 'guarantee');
  out.forms = fs.readFileSync(path.join(g, 'forms.dsl'), 'utf8');
  out.unscoped = 'system Plain {\n  region: a, b\n}\nuser -> go(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id }\nx-done { id } -> w -> other(id)\n';
  out.undrawable = 'user -> go(id) @link(to="deployment") @link(to="contextmap")\n  -[default]-> [x-done { id }]\n';
  out.stray = 'system Stray {\n  region: a\n}\nuser -> go(id) in Ghost(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id } @cache(key="v")\n';
  return out;
}

const num = (s) => s.match(/-?\d+(?:\.\d+)?/g).map(Number);
const attr = (s, k) => { const m = new RegExp(`\\b${k}="([^"]*)"`).exec(s); return m && m[1]; };

/* The box of each node: the last rect of its shape (a command's first rect is its shadow). */
function boxes(svg) {
  const out = new Map();
  for (const m of svg.matchAll(/<g class="nd"[^>]*data-id="([^"]*)"[^>]*>([\s\S]*?)<\/g>/g)) {
    const rects = [...m[2].split('<text')[0].matchAll(/<rect [^>]*>/g)].map((r) => r[0]);
    const r = rects[rects.length - 1];
    out.set(m[1], { x: +attr(r, 'x'), y: +attr(r, 'y'), w: +attr(r, 'width'), h: +attr(r, 'height') });
  }
  return out;
}

/* An SVG path of M, H, V and C as points: curves sampled at 24 steps. */
function points(d) {
  const pts = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, args] of d.matchAll(/([MHVC])([^MHVC]*)/g)) {
    const a = num(args);
    if (cmd === 'M') { [x, y] = a; pts.push([x, y]); } else if (cmd === 'H') { x = a[0]; pts.push([x, y]); } else if (cmd === 'V') { y = a[0]; pts.push([x, y]); } else {
      const [x1, y1, x2, y2, x3, y3] = a;
      for (let i = 1; i <= 24; i++) {
        const t = i / 24; const u = 1 - t;
        pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
      }
      x = x3; y = y3;
    }
  }
  return pts;
}

/* Whether segment p-q passes through the inside of rect r shrunk by `pad` (Liang-Barsky clip). */
function segHits(p, q, r, pad = 2) {
  const [x0, y0] = p; const dx = q[0] - x0; const dy = q[1] - y0;
  let t0 = 0; let t1 = 1;
  const lim = [[-dx, x0 - (r.x + pad)], [dx, r.x + r.w - pad - x0], [-dy, y0 - (r.y + pad)], [dy, r.y + r.h - pad - y0]];
  for (const [pp, qq] of lim) {
    if (pp === 0) { if (qq < 0) return false; continue; }
    const t = qq / pp;
    if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}
const pathHits = (pts, r, pad) => pts.some((p, i) => i > 0 && segHits(pts[i - 1], p, r, pad));

/* An arrow label's box: 10px sans, about 5.6px a character, baseline at y. */
function labelBox(t) {
  const x = +attr(t, 'x'); const y = +attr(t, 'y'); const text = t.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const w = text.length * 5.6;
  return { text, x: attr(t, 'text-anchor') === 'middle' ? x - w / 2 : x, y: y - 8, w, h: 10 };
}

function measure(svg) {
  const box = boxes(svg);
  const edges = [...svg.matchAll(/<g class="ed" data-from="([^"]*)" data-to="([^"]*)">([\s\S]*?)<\/g>/g)].map((m) => ({
    from: m[1], to: m[2], pts: points(attr(m[3].match(/<path [^>]*>/)[0], 'd')), label: (m[3].match(/<text [^>]*>[\s\S]*?<\/text>/) || [])[0],
  }));
  const crossings = [];
  for (const e of edges) for (const [id, r] of box) if (id !== e.from && id !== e.to && pathHits(e.pts, r, 2)) crossings.push(`${e.from} -> ${e.to} crosses ${id}`);
  const labels = [];
  for (const e of edges.filter((x) => x.label)) {
    const lb = labelBox(e.label);
    const own = pathHits(e.pts, lb, 0) ? ['its own arrow'] : [];
    const arrows = edges.filter((o) => o !== e && pathHits(o.pts, lb, 0)).map((o) => `arrow ${o.from} -> ${o.to}`);
    const hit = [...box].filter(([, r]) => lb.x < r.x + r.w && r.x < lb.x + lb.w && lb.y < r.y + r.h && r.y < lb.y + lb.h).map(([id]) => `box ${id}`);
    if (own.length + arrows.length + hit.length) labels.push({ other: arrows.length + hit.length > 0, line: `"${lb.text}" (${e.from} -> ${e.to}) overlaps ${[...own, ...arrows, ...hit].join(', ')}` });
  }
  const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  return { crossings, labels, edges: edges.length, labelled: edges.filter((x) => x.label).length, w, h };
}

const detail = process.argv.includes('--detail');
const rows = [];
for (const [name, text] of Object.entries(models())) {
  const model = parse(text);
  for (const profile of PROFILES) {
    const r = measure(render(model, 'eventmodel', 'svg', 'light', { profile }));
    const other = r.labels.filter((l) => l.other).length;
    rows.push(`| ${name} | ${profile} | ${r.w} x ${r.h} | ${r.edges} | ${r.crossings.length} | ${r.labelled} | ${r.labels.length - other} | ${other} |`);
    if (detail) for (const line of [...r.crossings, ...r.labels.map((l) => l.line)]) rows.push(`  - ${name}/${profile}: ${line}`);
  }
}
console.log('| Model | Rule set | Size (px) | Arrows | Arrows crossing a box | Arrow labels | Labels on their own arrow only | Labels on another arrow or a box |\n|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
