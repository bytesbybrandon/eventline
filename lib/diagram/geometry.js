'use strict';

/*
 * The board in pixels: where renderBoard draws every box, note, bracket, arrow and label.
 *
 * Boxes keep the columns and rows buildBoard gives them. Arrows run only in the gaps between columns
 * (vertical runs) and the channels between rows and lanes (horizontal runs), so they never cross a box,
 * and each arrow has its own track there. Work happens in index space first (which gap, which channel,
 * which side of a bracket), then gaps and channels get the width and height their tracks and labels need,
 * then everything becomes pixels.
 *
 * Index space: column c spans x 2c+0.6 .. 2c+1.4 and gap g sits at x 2g; slot s (a row of a lane) spans
 * y 2s+0.6 .. 2s+1.4 and channel k sits at y 2k. A bracket spans 2c0+0.15 .. 2c1+1.85 across and
 * 2s0+0.15 .. 2s1+1.85 down, so a track 0.3 from a gap's or channel's centre is inside a bracket whose
 * edge falls there, and a track at the centre is outside it.
 */

const { LANES } = require('./board');

const CW = 7.3; // monospace advance at 12px
const M = 28;
const LABEL_W = 128; // fits "COMMAND · READ MODEL"
const TOP = 56;
const BOX_H = 50; // a slot's height: the tallest box
const DOWN_X = 24; // a same-column arrow runs this far in from its column's left edge
const LABEL_X = 30; // a label over a column starts at least this far in, clear of DOWN_X
const TREE_NOTE = 20; // notes under a box with a tree line start this far in, clear of the line at 12 px
const TRACK = 8; // between two tracks
const EDGE = 12; // from a gap's or channel's edge to its first track
const LABELLED = 18; // above a track that carries a label
const PAD = 9; // a bracket's outline from the boxes it holds
const SIZE = 10; // arrow label font size

const textW = (s, size = 12) => s.length * CW * (size / 12);
const sansW = (s, size) => [...s].reduce((n, ch) => n + (/[A-Z0-9]/.test(ch) ? 0.7 : 0.6) * size, 0);

/* A text's box from its baseline start: its width by its font size, and 1.5 px all round for the 3 px halo. */
const textBox = (text, x, y, size, mono = false) => ({ text, x: x - 1.5, y: y - 0.8 * size - 1.5, w: (mono ? textW(text, size) : sansW(text, size)) + 3, h: size + 3, bx: x, by: y });

/* The lines under a box. A decision model's checks list wraps at about 40 characters, so a long one
   makes the note taller, not the column wider; "(assumed)" stays with its fact. */
function noteLines(n) {
  const out = [];
  const notes = n.notes || [];
  const head = notes.filter((x) => /^(translates from|checks) /.test(x)).length; // refusals sit where the rejects note did (#64)
  for (const note of [...notes.slice(0, head), ...(n.refusals || []), ...notes.slice(head)]) {
    if (!n.checks || !note.startsWith('checks ')) { out.push(note); continue; }
    let line = 'checks';
    n.checks.forEach((c, i) => {
      const part = c + (i < n.checks.length - 1 ? ',' : '');
      if (line.length > 6 && line.length + 1 + part.length > 40) { out.push(line); line = '  ' + part; } else line += ' ' + part;
    });
    out.push(line);
  }
  return out;
}

function nodeSize(n, minW = 96) {
  const w = Math.max(minW, textW(n.label) + 28, n.sub ? textW(n.sub, 10) * 0.9 + (n.repeatOf ? 52 : 28) : 0); // a repeat's centred sub-label clears its corner mark
  return { w: Math.ceil(w), h: n.sub ? 50 : 40 };
}

const noteW = (t) => Math.max(textW(t, 9.5), sansW(t, 9.5) + 3);

/* ---------- index space ---------- */

/* Slots, where each box sits, and brackets as index ranges. */
function gridOf(board) {
  const rows = Object.fromEntries(LANES.map((l) => [l, 1]));
  for (const n of board.nodes) rows[n.lane] = Math.max(rows[n.lane], n.row + 1);
  const slots = [];
  const slotOf = {};
  for (const lane of LANES) for (let r = 0; r < rows[lane]; r++) { slotOf[`${lane}:${r}`] = slots.length; slots.push({ lane, row: r }); }
  const at = new Map(board.nodes.map((n) => [n.id, { c: n.col, s: slotOf[`${n.lane}:${n.row}`] }]));
  const taken = new Set([...at.values()].map((p) => `${p.c}:${p.s}`));
  const brackets = [];
  for (const g of board.groups) {
    const ps = g.members.map((id) => at.get(id)).filter(Boolean);
    if (!ps.length) continue;
    const cs = ps.map((p) => p.c);
    const ss = ps.map((p) => p.s);
    const br = { id: g.id, group: g, c0: Math.min(...cs), c1: Math.max(...cs), s0: Math.min(...ss), s1: Math.max(...ss) };
    brackets.push(Object.assign(br, { rect: rectOf(br) }));
  }
  return { slots, at, taken, brackets, cols: board.cols, S: slots.length };
}

const inBracket = (b, p) => p.c >= b.c0 && p.c <= b.c1 && p.s >= b.s0 && p.s <= b.s1;
const rectOf = (b) => ({ x1: 2 * b.c0 + 0.15, x2: 2 * b.c1 + 1.85, y1: 2 * b.s0 + 0.15, y2: 2 * b.s1 + 1.85 });

const between = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b);

/**
 * How many times an axis-aligned polyline crosses a rectangle's outline.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(p) where p = points, with no allocation per segment (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7 measured; threshold <= 10
 * - Caching: none
 */
function outlineCrossings(pts, r) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    if (p[0] === q[0]) { if (p[0] > r.x1 && p[0] < r.x2) n += between(r.y1, p[1], q[1]) + between(r.y2, p[1], q[1]); } else if (p[1] > r.y1 && p[1] < r.y2) n += between(r.x1, p[0], q[0]) + between(r.x2, p[0], q[0]);
  }
  return n;
}

/* The shapes an arrow may take, best first (FR-003). */
function candidates(grid, e, a, b) {
  if (e.kind === 'tree') return [{ shape: 'tree', runs: [] }];
  if (a.c === b.c) {
    const clear = b.s > a.s && ![...Array(b.s - a.s - 1)].some((_, i) => grid.taken.has(`${a.c}:${a.s + 1 + i}`));
    return [...(clear ? [{ shape: 'down', runs: [] }] : []), { shape: 'return', runs: [{ axis: 'v', at: a.c + 1, role: 'out' }] }];
  }
  const out = [];
  if (a.s === b.s && b.c === a.c + 1) out.push({ shape: 'straight', runs: [] });
  if (a.s !== b.s && b.c === a.c + 1 && !e.label) out.push({ shape: 'adjacent', runs: [{ axis: 'v', at: b.c, role: 'both' }] });
  const pref = b.s < a.s ? b.s + 1 : b.s > a.s ? b.s : a.s + 1;
  const ks = [...Array(grid.S + 1).keys()].sort((x, y) => Math.abs(x - pref) - Math.abs(y - pref) || Math.abs(x - a.s) - Math.abs(y - a.s));
  for (const k of ks) out.push({ shape: 'channel', runs: [{ axis: 'v', at: a.c + 1, role: 'out' }, { axis: 'h', at: k, labelled: !!e.label }, { axis: 'v', at: b.c, role: 'in' }] });
  return out;
}

/* A route's corner points and each run's extent along its gap or channel, from a provider of its end points and run positions
   (index space while routing, pixels when drawing). */
function polyline(route, p) {
  if (route.shape === 'tree') return { pts: p.tree(route), ext: [] };
  const start = p.start(route);
  const end = p.end(route, start);
  const pts = [start];
  const ext = [];
  let [x, y] = start;
  route.runs.forEach((r, i) => {
    const pos = p.runPos(route, i);
    if (r.axis === 'v') {
      const ny = i + 1 < route.runs.length ? p.runPos(route, i + 1) : end[1];
      pts.push([pos, y], [pos, ny]);
      ext.push([Math.min(y, ny), Math.max(y, ny)]);
      [x, y] = [pos, ny];
    } else {
      const nx = p.runPos(route, i + 1);
      pts.push([nx, pos]);
      ext.push([Math.min(x, nx), Math.max(x, nx)]);
      [x, y] = [nx, pos];
    }
  });
  pts.push(end);
  return { pts: pts.filter((q, i) => !i || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]), ext };
}

/* Index-space end points and run positions, with `offs` giving each run's offset from its gap's or channel's centre. */
const indexProvider = (offs) => ({
  start: (r) => (r.shape === 'down' ? [2 * r.a.c + 0.8, 2 * r.a.s + 1.4] : [2 * r.a.c + 1.4, 2 * r.a.s + 1]),
  end: (r, start) => (r.shape === 'down' ? [2 * r.b.c + 0.8, 2 * r.b.s + 0.6] : r.shape === 'return' ? [2 * r.b.c + 1.4, 2 * r.b.s + 1] : [2 * r.b.c + 0.6, r.shape === 'straight' ? start[1] : 2 * r.b.s + 1]),
  runPos: (r, i) => 2 * r.runs[i].at + offs[i],
  tree: (r) => [[2 * r.a.c + 0.7, 2 * r.a.s + 1.4], [2 * r.a.c + 0.7, 2 * r.b.s + 1], [2 * r.b.c + 0.65, 2 * r.b.s + 1]],
});

/* The offsets a run may take: the centre (outside every bracket edge there), or just inside a bracket whose edge falls in its gap or channel. */
function runOptions(grid, r) {
  const opts = [{ off: 0, zone: 'O' }];
  for (const b of grid.brackets) {
    if (r.axis === 'v' && b.c0 === r.at) opts.push({ off: 0.3, zone: 'L', b });
    if (r.axis === 'v' && b.c1 + 1 === r.at) opts.push({ off: -0.3, zone: 'R', b });
    if (r.axis === 'h' && b.s0 === r.at) opts.push({ off: 0.3, zone: 'B', b });
    if (r.axis === 'h' && b.s1 + 1 === r.at) opts.push({ off: -0.3, zone: 'T', b });
  }
  return opts;
}

/* Every combination of run offsets, centre first. */
function combos(lists) {
  return lists.reduce((acc, l) => acc.flatMap((xs) => l.map((o) => [...xs, o])), [[]]);
}

/**
 * Crossings beyond what the bracket rule allows (FR-001): one when exactly one end is inside, else none.
 * A bracket the route cannot reach horizontally adds no crossing, so only those it can reach are counted (#127).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(B + p·b) where B = brackets, p = points, b = brackets within the route's horizontal extent (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6 measured; threshold <= 10
 * - Caching: each bracket's rectangle, once per grid (gridOf)
 */
function bracketExcess(grid, pts, a, b) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); }
  let n = 0;
  for (const br of grid.brackets) {
    if (br.rect.x2 > lo && br.rect.x1 < hi) n += outlineCrossings(pts, br.rect);
    if (inBracket(br, a) !== inBracket(br, b)) n--;
  }
  return n;
}

/**
 * A lower bound on the excess of every route from a to b (#133): 2 when a bracket h holds both ends and a bracket w spans
 * at least h's slots in columns strictly between the ends, else 0. Proof: each bracket adds at least 0 (an even number of
 * crossings when it holds neither or both ends, an odd one when it holds one). A route passes x = 2·w.c0 + 1, inside w across;
 * there it is either inside h, so inside w, which holds neither end (two crossings of w), or outside h, which holds both
 * (two crossings of h). Route points never lie on an outline, so each crossing is counted.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(B + h·B) where B = brackets, h = brackets that hold both ends; O(B²) at worst (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured (walled 3, its test of w 4); target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2 measured (walled 3, its test of w 4); threshold <= 10
 * - Caching: none; routeEdges calls it at most once per arrow, only when the arrow's first try breaks the rule
 */
function excessFloor(grid, a, b) {
  const lo = Math.min(a.c, b.c);
  const hi = Math.max(a.c, b.c);
  const walled = (h) => inBracket(h, a) && inBracket(h, b) && grid.brackets.some((w) => w.c0 > lo && w.c1 < hi && w.s0 <= h.s0 && w.s1 >= h.s1);
  return grid.brackets.some(walled) ? 2 : 0;
}

/**
 * Each arrow's route: the first shape and run offsets that keep the bracket rule, else the one that breaks it least.
 * The search stops early once a route reaches the arrow's floor (excessFloor), since no later try can do better.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(E·K·3^r·(B + p·b)) where E = arrows, K = channels tried, r <= 3 runs, B = brackets (listing offsets and the end-inside test still visit every bracket), p = route points, b = brackets within a route's horizontal extent; the K·3^r factor is paid only by arrows whose first try breaks the rule and whose floor is below their least excess (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured (its per-arrow callback 8, was 6 before #133); target <= 8
 * - Branch Coverage: 100% measured (its per-arrow callback 93.3%); target >= 90%
 * - CRAP Score: 1 measured (its per-arrow callback 8); threshold <= 10
 * - Caching: none
 */
function routeEdges(board, grid) {
  return board.edges.map((e) => {
    const a = grid.at.get(e.from);
    const b = grid.at.get(e.to);
    let best = null;
    let floor = -1;
    for (const c of candidates(grid, e, a, b)) {
      for (const choice of combos(c.runs.map((r) => runOptions(grid, r)))) {
        const excess = bracketExcess(grid, polyline({ ...c, a, b }, indexProvider(choice.map((o) => o.off))).pts, a, b);
        if (!best || excess < best.excess) best = { e, a, b, shape: c.shape, runs: c.runs.map((r, i) => ({ ...r, zone: choice[i].zone, bracket: choice[i].b })), excess };
        if (!excess) return best;
        if (floor < 0) floor = excessFloor(grid, a, b);
        if (best.excess <= floor) return best;
      }
    }
    return best;
  });
}

/* ---------- tracks ---------- */

/* Tracks of one group: runs that do not overlap along the gap or channel share one (greedy by start). */
function shareTracks(runs) {
  const tracks = [];
  for (const r of [...runs].sort((x, y) => x.lo - y.lo)) {
    const t = r.keep ? null : tracks.find((tr) => !tr.keep && tr.hi + 0.9 < r.lo);
    if (t) { t.runs.push(r); t.hi = Math.max(t.hi, r.hi); t.labelled = t.labelled || !!r.labelled; } else tracks.push({ runs: [r], hi: r.hi, labelled: !!r.labelled, keep: !!r.keep });
  }
  return tracks;
}

/**
 * The runs in every gap and channel, grouped by zone, with the labels that need a row of their own.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(E + T log T) where T = runs (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6 measured; threshold <= 10
 * - Caching: none
 */
function assignTracks(routes, grid) {
  const gaps = Array.from({ length: grid.cols + 1 }, () => ({ R: [], O: [], L: [] }));
  const chans = Array.from({ length: grid.S + 1 }, () => ({ T: [], O: [], B: [], rows: { T: [], O: [], B: [] } }));
  for (const route of routes) {
    const { ext } = polyline(route, indexProvider(route.runs.map(() => 0)));
    const special = route.shape === 'channel' && route.b.c === route.a.c + 1 && !!route.e.label; // its label needs room in the one gap
    route.runs.forEach((r, i) => {
      Object.assign(r, { lo: ext[i][0], hi: ext[i][1], route, keep: special && r.axis === 'v' });
      (r.axis === 'v' ? gaps : chans)[r.at][r.zone].push(r);
    });
    besideRow(route, grid, chans);
  }
  for (const g of gaps) {
    const out = g.O.filter((r) => r.role !== 'in');
    const inn = g.O.filter((r) => r.role === 'in');
    // a run whose label needs the gap keeps its own track, at the inner end of its group, so the gap's slack lies between its two tracks
    g.groups = { R: shareTracks(g.R), out: [...shareTracks(out.filter((r) => !r.keep)), ...shareTracks(out.filter((r) => r.keep))], in: [...shareTracks(inn.filter((r) => r.keep)), ...shareTracks(inn.filter((r) => !r.keep))], L: shareTracks(g.L) };
  }
  for (const ch of chans) ch.groups = { T: shareTracks(ch.T), O: shareTracks(ch.O), B: shareTracks(ch.B) };
  return { gaps, chans };
}

/* A same-column arrow's label row, in the first channel its vertical run crosses, inside a bracket when both ends are. */
function besideRow(route, grid, chans) {
  if (!route.e.label || (route.shape !== 'down' && route.shape !== 'return')) return;
  const k = route.shape === 'down' ? route.a.s + 1 : Math.min(route.a.s, route.b.s) + 1;
  const both = grid.brackets.find((b) => inBracket(b, route.a) && inBracket(b, route.b) && (b.s0 === k || b.s1 + 1 === k));
  const zone = !both ? 'O' : both.s0 === k ? 'B' : 'T';
  route.besideAt = k;
  chans[k].rows[zone].push(route);
}

/* ---------- pixels ---------- */

/* Positions along a gap or channel: walk its items in order, each placed `gap` past the last thing. */
function stack(items, from, firstGap = EDGE) {
  let cur = from;
  let first = true;
  const pos = [];
  for (const it of items) {
    if (it.row) { const base = cur + (first ? firstGap : TRACK) + 9.5; pos.push(base); cur = base + 3.5; } else { cur += it.labelled ? Math.max(LABELLED, first ? firstGap : 0) : first ? firstGap : TRACK; pos.push(cur); }
    first = false;
  }
  return { pos, end: cur, any: items.length > 0 };
}

/**
 * One gap's width and the x of each of its tracks and bracket edges: tracks inside brackets that end here, their shared edge,
 * outside tracks (leaving ones, then any label slack, then entering ones), the edge of brackets that start here, their tracks.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(t) where t = tracks in the gap (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6 measured; threshold <= 10
 * - Caching: none
 */
function layoutGap(gap, start, hasR, hasL, minW, slack) {
  const pos = new Map();
  const place = (tracks, xs) => tracks.forEach((t, i) => t.runs.forEach((r) => pos.set(r, xs[i])));
  const r = stack(gap.groups.R, start);
  const rEdge = hasR ? Math.max(start + PAD, r.any ? r.end + TRACK : 0) : start;
  const outs = stack(gap.groups.out, rEdge);
  const lay = (extra) => {
    const mid = (outs.any ? outs.end : rEdge) + slack + extra;
    const ins = stack(gap.groups.in, mid, outs.any ? TRACK : EDGE);
    const afterO = ins.any ? ins.end : mid;
    const lEdge = afterO + (outs.any || ins.any || hasR ? EDGE : 0);
    const l = stack(gap.groups.L, lEdge);
    const colLeft = hasL ? Math.max(lEdge + PAD, l.any ? l.end + EDGE : 0) : afterO + (outs.any || ins.any ? EDGE : 0);
    return { ins, lEdge, l, colLeft };
  };
  let out = lay(0);
  if (out.colLeft - start < minW) out = lay(minW - (out.colLeft - start));
  place(gap.groups.R, r.pos);
  place(gap.groups.out, outs.pos);
  place(gap.groups.in, out.ins.pos);
  place(gap.groups.L, out.l.pos);
  return { pos, rEdge, lEdge: out.lEdge, colLeft: out.colLeft, slackAt: [outs.any ? outs.end : rEdge, (outs.any ? outs.end : rEdge) + slack] };
}

/* A channel's tracks and label rows as one ordered list of items. */
const chanItems = (groups, rows) => [...groups.map((t) => ({ t, labelled: t.labelled })), ...rows.map((route) => ({ row: true, route }))];

/**
 * One channel's height and the y of each of its tracks, label rows and bracket edges: the notes of the row above,
 * tracks inside brackets that end above, their shared bottom edge, outside tracks and rows, the label row and top edge
 * of brackets that start below, their tracks and rows.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(t) where t = tracks and rows in the channel (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 80% measured; target >= 90%, under target
 * - CRAP Score: 4.1 measured; threshold <= 10
 * - Caching: none
 */
function layoutChannel(ch, start, notes, hasT, hasB, minH) {
  const pos = new Map();
  const rowAt = new Map();
  const place = (items, ys) => items.forEach((it, i) => (it.row ? rowAt.set(it.route, ys[i]) : it.t.runs.forEach((r) => pos.set(r, ys[i]))));
  const tItems = chanItems(ch.groups.T, ch.rows.T);
  const t = stack(tItems, start + notes);
  const tEdge = hasT ? Math.max(start + PAD, start + notes + 4, t.any ? t.end + TRACK : 0) : start + notes;
  const oItems = chanItems(ch.groups.O, ch.rows.O);
  const o = stack(oItems, tEdge);
  const bItems = chanItems(ch.groups.B, ch.rows.B);
  const lay = (extra) => {
    const from = o.end + extra;
    const bLabel = hasB ? from + (o.any || hasT ? EDGE : 0) + 9.5 : null;
    const bEdge = hasB ? bLabel + 5 : from;
    const b = stack(bItems, bEdge);
    const end = hasB ? Math.max(bEdge + PAD, b.any ? b.end + EDGE : 0) : from + (o.any || (hasT && t.any) ? EDGE : 0);
    return { bLabel, bEdge, b, end };
  };
  let out = lay(0);
  if (out.end - start < minH) out = lay(minH - (out.end - start));
  place(tItems, t.pos);
  place(oItems, o.pos);
  place(bItems, out.b.pos);
  return { pos, rowAt, tEdge, bEdge: out.bEdge, bLabel: out.bLabel, end: out.end };
}

/* The space a channel needs today, before tracks: above the first row, between rows of a lane, between lanes, below the last. */
function minChannel(grid, k) {
  if (k === 0) return 14;
  if (k === grid.S) return 44;
  return grid.slots[k].lane === grid.slots[k - 1].lane ? 28 : 58;
}

/* How far a box's notes reach below its slot. */
const notesBelow = (n, size, lines) => (lines ? size.h + 12 + 11 * (lines - 1) + 3.4 - BOX_H : 0);

/* Column widths: boxes, notes (20 px in under a tree line), and any width a label asked for. */
function columnWidths(board, info, colMin) {
  const colW = Array(board.cols).fill(0);
  for (const n of board.nodes) {
    const { size, lines, shift } = info.get(n.id);
    colW[n.col] = Math.max(colW[n.col], (n.indent || 0) + size.w, ...lines.map((t) => (n.indent || 0) + shift + noteW(t)));
  }
  return colW.map((w, c) => Math.max(w, colMin[c] || 0));
}

/**
 * Pixels for columns, gaps, slots and channels, given the routes and tracks.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + G·t) where N = boxes, G = gaps and channels, t = tracks in each (derived by reading the code)
 * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over budget
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 12 measured; threshold <= 10, over budget
 * - Caching: none
 */
function toPixels(board, grid, tracks, info, widen) {
  const colW = columnWidths(board, info, widen.col);
  const colLeft = [];
  const gapAt = [];
  let x = M + LABEL_W;
  for (let g = 0; g <= grid.cols; g++) {
    const hasR = grid.brackets.some((b) => b.c1 + 1 === g);
    const hasL = g < grid.cols && grid.brackets.some((b) => b.c0 === g);
    const lay = layoutGap(tracks.gaps[g], x, hasR, hasL, g === 0 ? 16 : g === grid.cols ? 0 : 48, widen.gap[g] || 0);
    gapAt.push(lay);
    if (g < grid.cols) { colLeft.push(lay.colLeft); x = lay.colLeft + colW[g]; } else x = lay.colLeft;
  }
  const width = x + M;
  const reach = Array(grid.S).fill(0);
  for (const n of board.nodes) { const { size, lines } = info.get(n.id); const s = grid.at.get(n.id).s; reach[s] = Math.max(reach[s], notesBelow(n, size, lines.length)); }
  const slotTop = [];
  const chanAt = [];
  let y = TOP;
  for (let k = 0; k <= grid.S; k++) {
    const hasT = grid.brackets.some((b) => b.s1 + 1 === k);
    const hasB = k < grid.S && grid.brackets.some((b) => b.s0 === k);
    const lay = layoutChannel(tracks.chans[k], y, k ? reach[k - 1] : 0, hasT, hasB, minChannel(grid, k));
    chanAt.push(lay);
    if (k < grid.S) { slotTop.push(lay.end); y = lay.end + BOX_H; } else y = lay.end;
  }
  return { colW, colLeft, gapAt, slotTop, chanAt, width, lanesEnd: y };
}

/* Pixel end points and run positions. */
function pixelProvider(px, boxes, entries) {
  return {
    start: (r) => { const a = boxes.get(r.e.from); return r.shape === 'down' ? [px.colLeft[r.a.c] + DOWN_X, a.y + a.h] : [a.x + a.w, a.y + a.h / 2]; },
    end: (r, start) => {
      const b = boxes.get(r.e.to);
      if (r.shape === 'down') return [px.colLeft[r.b.c] + DOWN_X, b.y];
      if (r.shape === 'straight') return [b.x, start[1]];
      return [r.shape === 'return' ? b.x + b.w : b.x, entries.get(r)];
    },
    runPos: (r, i) => { const run = r.runs[i]; return run.axis === 'v' ? px.gapAt[run.at].pos.get(run) : px.chanAt[run.at].pos.get(run); },
    tree: (r) => { const a = boxes.get(r.e.from); const b = boxes.get(r.e.to); return [[a.x + 12, a.y + a.h], [a.x + 12, b.y + b.h / 2], [b.x, b.y + b.h / 2]]; },
  };
}

/* Entry points: arrows into one side of a box get their own points, 8 px apart around its middle, in the order they arrive from above. */
function entryPoints(routes, boxes) {
  const sides = new Map();
  for (const r of routes) {
    if (r.shape === 'down' || r.shape === 'tree' || r.shape === 'straight') continue;
    const key = `${r.e.to}|${r.shape === 'return' ? 'r' : 'l'}`;
    (sides.get(key) || sides.set(key, []).get(key)).push(r);
  }
  const at = new Map();
  for (const [key, list] of sides) {
    const b = boxes.get(key.split('|')[0]);
    const arrive = (r) => { const last = r.runs[r.runs.length - 1]; const prev = r.runs[r.runs.length - 2]; return prev ? 2 * prev.at : 2 * r.a.s + 1; };
    list.sort((p, q) => arrive(p) - arrive(q) || p.a.c - q.a.c);
    const sp = list.length > 1 ? Math.min(TRACK, (b.h - 12) / (list.length - 1)) : 0;
    list.forEach((r, i) => at.set(r, b.y + b.h / 2 + (i - (list.length - 1) / 2) * sp));
  }
  return at;
}

/* ---------- labels ---------- */

const BAND = 64;

/**
 * Adds index k to every BAND-px band that [lo, hi] reaches.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(h / BAND) where h = the item's height (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3 measured; threshold <= 10
 * - Caching: none
 */
function indexBands(bands, lo, hi, k) {
  for (let i = Math.floor(lo / BAND); i <= Math.floor(hi / BAND); i++) { if (!bands.has(i)) bands.set(i, []); bands.get(i).push(k); }
}

/**
 * Label obstacles: rectangles and segments, each indexed by the bands it reaches; add() appends a rectangle.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(R + S) where R = rectangles, S = segments, each over the bands it reaches (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1 measured; threshold <= 10
 * - Caching: none
 */
function obstacles(rects, segs) {
  const obs = { rects: [], segs, rb: new Map(), sb: new Map() };
  obs.add = (r) => { indexBands(obs.rb, r.y, r.y + r.h, obs.rects.length); obs.rects.push(r); };
  segs.forEach(([p, q], k) => indexBands(obs.sb, Math.min(p[1], q[1]) - 0.7, Math.max(p[1], q[1]) + 0.7, k));
  rects.forEach(obs.add);
  return obs;
}

/**
 * Indices in the bands [y0, y1] reaches, in ascending order, so callers see items in the order they were added.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k log k) where k = items in those bands (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4 measured; threshold <= 10
 * - Caching: none
 */
function inBands(bands, y0, y1) {
  const ks = new Set();
  for (let i = Math.floor(y0 / BAND); i <= Math.floor(y1 / BAND); i++) for (const k of bands.get(i) || []) ks.add(k);
  return [...ks].sort((x, y) => x - y);
}

/**
 * The x-intervals that block a band [y0, y1]: rectangles and segments that reach into it, in the order they were added
 * (freeStart can depend on that order), sorted by start.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(k log k) where k = obstacles in the bands [y0, y1] reaches, not every obstacle on the board (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7 measured; threshold <= 10
 * - Caching: the band index of obstacles()
 */
function blockers(obs, y0, y1) {
  const out = [];
  for (const k of inBands(obs.rb, y0, y1)) { const o = obs.rects[k]; if (o.y < y1 && o.y + o.h > y0) out.push([o.x, o.x + o.w]); }
  for (const k of inBands(obs.sb, y0, y1)) {
    const [[ax, ay], [bx, by]] = obs.segs[k];
    if (Math.max(ay, by) + 0.7 > y0 && Math.min(ay, by) - 0.7 < y1) out.push([Math.min(ax, bx) - 0.7, Math.max(ax, bx) + 0.7]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/* The first start, from xlo in 4 px steps, where a text box of width w (halo included) meets no blocker; null past xhi. */
function freeStart(ivs, w, xlo, xhi) {
  let s = xlo;
  for (let moved = true; moved;) {
    moved = false;
    for (const [a, b] of ivs) {
      if (a < s - 1.5 + w && b > s - 1.5) { s = xlo + 4 * Math.ceil((b + 1.5 + 0.01 - xlo) / 4); moved = true; }
    }
  }
  return s > xhi ? null : s;
}

/* Places one label at the first free spot of its band and adds it to the obstacles; returns null when none is free before xhi. */
function placeText(obs, text, baseline, xlo, xhi, size, mono) {
  const probe = textBox(text, 0, baseline, size, mono);
  const s = freeStart(blockers(obs, probe.y, probe.y + probe.h), probe.w, xlo, xhi);
  if (s === null) return null;
  const box = textBox(text, s, baseline, size, mono);
  obs.add(box);
  return box;
}

/* Where an arrow's label goes: its band's baseline and the range its start may slide over, and what grows when it does not fit. */
function labelSpot(route, pts, px, boxes) {
  if (route.shape === 'straight') {
    const a = boxes.get(route.e.from);
    const b = boxes.get(route.e.to);
    return { baseline: pts[0][1] - 6, xlo: a.x + a.w + 6, xhi: b.x - 6, grow: { gap: route.b.c } };
  }
  if (route.shape === 'down' || route.shape === 'return') {
    const vx = route.shape === 'down' ? pts[0][0] : pts[1][0];
    return { baseline: px.chanAt[route.besideAt].rowAt.get(route), xlo: vx + 4, xhi: Infinity };
  }
  const run = route.runs.find((r) => r.axis === 'h');
  const y = px.chanAt[run.at].pos.get(run);
  const xs = pts.filter((q) => q[1] === y).map((q) => q[0]);
  const [x1, x2] = [Math.min(...xs), Math.max(...xs)];
  const c = px.colLeft.findIndex((l, i) => l >= x1 && l + px.colW[i] <= x2);
  return { baseline: y - 6, xlo: x1 + 6, xhi: x2 - 6, grow: c >= 0 ? { col: c } : { gap: route.a.c + 1 } };
}

/**
 * Bracket labels, then arrow labels, each at the first free place along its band (FR-002, FR-014); records what must grow
 * for a label that finds none.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(R + S + L·k log k) where L = labels, R = rectangles, S = arrow segments, k = obstacles in a label's bands (derived by reading the code)
 * - Cyclomatic Complexity (CC): 11 measured; target <= 8, over budget
 * - Branch Coverage: 85.7% measured; target >= 90%, under target
 * - CRAP Score: 11.4 measured; threshold <= 10, over budget
 * - Caching: none
 */
function placeLabels(routes, lines, brackets, boxes, notes, px, widen) {
  const segs = [];
  for (const pts of lines.values()) for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
  for (const b of brackets) {
    const { x, y, w, h } = b;
    segs.push([[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x, y + h], [x + w, y + h]], [[x, y], [x, y + h]]);
  }
  const obs = obstacles([...boxes.values(), ...notes], segs);
  let grew = false;
  for (const b of brackets) {
    // a label that does not fit inside its bracket, past what crosses it there, widens the bracket's last column
    const probe = textBox(b.text, 0, b.y - 5, 10.5, true);
    const within = blockers(obs, probe.y, probe.y + probe.h).filter(([x0]) => x0 < b.x + b.w);
    const over = freeStart(within, probe.w, b.x + 8, Infinity) - 1.5 + probe.w - (b.x + b.w - 8);
    if (over > 0) grew = growFor({ col: b.c1, min: px.colW[b.c1] + over + 4 }, 0, widen) || grew;
    b.label = placeText(obs, b.text, b.y - 5, b.x + 8, Infinity, 10.5, true);
  }
  const labels = new Map();
  for (const r of routes) {
    if (!r.e.label) continue;
    const spot = labelSpot(r, lines.get(r), px, boxes);
    const w = textBox(r.e.label, 0, 0, SIZE).w;
    let box = placeText(obs, r.e.label, spot.baseline, spot.xlo, spot.xhi - w + 1.5, SIZE);
    if (!box) {
      grew = growFor(spot.grow, w, widen) || grew;
      box = textBox(r.e.label, spot.xlo, spot.baseline, SIZE);
      obs.add(box);
    }
    labels.set(r, box);
  }
  return { labels, grew };
}

/* Widens the column or gap a label needs; false when it is already that wide, so the label cannot be helped. */
function growFor(grow, w, widen) {
  if ('col' in grow) {
    const need = grow.min || LABEL_X + w + 6;
    if ((widen.col[grow.col] || 0) >= need) return false;
    widen.col[grow.col] = need;
    return true;
  }
  const need = (widen.gap[grow.gap] || 0) + w + 12;
  if ((widen.gap[grow.gap] || 0) >= w + 12) return false;
  widen.gap[grow.gap] = need;
  return true;
}

/* ---------- the board ---------- */

/* Sizes, note lines and note indent of every box. */
function boxInfo(board) {
  const tree = new Set(board.edges.filter((e) => e.kind === 'tree').map((e) => e.from));
  return new Map(board.nodes.map((n) => [n.id, { size: nodeSize(n), lines: noteLines(n), shift: tree.has(n.id) ? TREE_NOTE : 0 }]));
}

/* Boxes, notes and bracket outlines in pixels. */
function placeBoxes(board, grid, px, info) {
  const boxes = new Map();
  const notes = [];
  for (const n of board.nodes) {
    const { size, lines, shift } = info.get(n.id);
    const p = grid.at.get(n.id);
    const box = { x: px.colLeft[p.c] + (n.indent || 0), y: px.slotTop[p.s], w: size.w, h: size.h };
    boxes.set(n.id, box);
    lines.forEach((t, i) => notes.push({ of: n.id, ...textBox(t, box.x + shift, box.y + box.h + 12 + 11 * i, 9.5) }));
  }
  const brackets = grid.brackets.map((b) => {
    const x = px.gapAt[b.c0].lEdge;
    const y = px.chanAt[b.s0].bEdge;
    return { id: b.id, group: b.group, c1: b.c1, text: `${b.group.label}${b.group.sub ? ` · ${b.group.sub}` : ''}`, x, y, w: px.gapAt[b.c1 + 1].rEdge - x, h: px.chanAt[b.s1 + 1].tEdge - y };
  });
  return { boxes, notes, brackets };
}

/**
 * Everything renderBoard draws, in pixels: boxes, note lines, brackets with their labels, arrows with their labels, lanes and size.
 * Routes and tracks are worked out once; labels that find no room widen a column or gap, and the pixels are worked out again.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(route + tracks + I·(pixels + labels)) where I <= 4 widening rounds (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4 measured; threshold <= 10
 * - Caching: none
 */
function boardGeometry(board) {
  const grid = gridOf(board);
  const routes = routeEdges(board, grid);
  const tracks = assignTracks(routes, grid);
  const info = boxInfo(board);
  const widen = { col: [], gap: [] };
  for (let round = 0; ; round++) {
    const px = toPixels(board, grid, tracks, info, widen);
    const { boxes, notes, brackets } = placeBoxes(board, grid, px, info);
    const entries = entryPoints(routes, boxes);
    const prov = pixelProvider(px, boxes, entries);
    const lines = new Map(routes.map((r) => [r, polyline(r, prov).pts]));
    const { labels, grew } = placeLabels(routes, lines, brackets, boxes, notes, px, widen);
    if (grew && round < 4) continue;
    const lanes = LANES.map((lane) => {
      const first = grid.slots.findIndex((sl) => sl.lane === lane);
      return { lane, y: first === 0 ? TOP : px.slotTop[first] - 14 };
    }).map((l, i, all) => ({ ...l, h: (i + 1 < all.length ? all[i + 1].y : px.lanesEnd) - l.y }));
    return {
      width: px.width, height: px.lanesEnd + 52, lanesEnd: px.lanesEnd, lanes, boxes, notes, brackets,
      edges: routes.map((r) => ({ edge: r.e, shape: r.shape, points: lines.get(r), label: labels.get(r) || null, excess: r.excess })),
    };
  }
}

module.exports = { boardGeometry, gridOf, routeEdges, excessFloor, assignTracks, polyline, noteLines, nodeSize, textW, sansW, textBox, noteW, outlineCrossings, inBracket, rectOf,
  M, LABEL_W, TOP, BOX_H, DOWN_X, LABEL_X, TREE_NOTE, TRACK, EDGE, LABELLED, PAD, SIZE };
