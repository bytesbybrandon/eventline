'use strict';

const { layering } = require('./layout');
const { LANE_LABELS } = require('./board');
const { boardGeometry, nodeSize, textW } = require('./geometry');

/*
 * Dependency-free SVG output. Two renderers:
 *   renderBoard  the Event Modeling swimlane board
 *   renderGraph  a layered left-to-right graph, for the system diagrams
 * Text is monospace so box widths can be computed without a browser.
 */

const THEMES = {
  light: { bg: '#ffffff', ink: '#0a0e1a', soft: '#465170', line: '#7d87a3', band: '#f4f6fb', accent: '#ffd400', accentInk: '#0a0e1a', surface: '#e9eef7' },
  dark: { bg: '#0a0e1a', ink: '#f3f5fa', soft: '#c2cadd', line: '#8892ad', band: '#0f1630', accent: '#ffd400', accentInk: '#0a0e1a', surface: '#17244a' },
};
const MONO = "ui-monospace, 'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (n) => Math.round(n * 10) / 10;
/* One shape per kind. Shape and outline carry the meaning, colour only reinforces it. */
function shape(n, g, t) {
  const { x, y, w, h } = g;
  const dashed = n.declared === false || (n.kind === 'event' && n.declared) || n.assumed || n.planned || n.implied ? ' stroke-dasharray="5 3"' : '';
  const onAccent = n.kind === 'system' || (n.kind === 'event' && !n.assumed);
  const label = `<text x="${n1(x + w / 2)}" y="${n1(y + (n.sub ? h / 2 - 4 : h / 2 + 4))}" text-anchor="middle" font-family="${MONO}" font-size="12" font-weight="${n.kind === 'event' ? 600 : 500}" fill="${onAccent ? t.accentInk : t.ink}">${esc(n.label)}</text>`;
  const sub = n.sub ? `<text x="${n1(x + w / 2)}" y="${n1(y + h / 2 + 12)}" text-anchor="middle" font-family="${SANS}" font-size="10" fill="${onAccent ? t.accentInk : t.soft}">${esc(n.sub)}</text>` : '';
  let body;
  switch (n.kind) {
    case 'event':
      body = n.assumed
        ? `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="6" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.5" stroke-dasharray="5 3"/>`
        : `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="6" fill="${t.accent}" stroke="${t.ink}" stroke-width="1"${dashed}/>`;
      break;
    case 'command':
    case 'process':
      body = `<rect x="${n1(x + 3)}" y="${n1(y + 3)}" width="${w}" height="${h}" rx="6" fill="none" stroke="${t.line}" stroke-width="1"/><rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="6" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.5"${dashed}/>`;
      break;
    case 'view':
    case 'store':
    case 'cache':
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="6" fill="${t.surface}" stroke="${t.ink}" stroke-width="1.5"${dashed}/><line x1="${n1(x + 4)}" y1="${n1(y + h - 5)}" x2="${n1(x + w - 4)}" y2="${n1(y + h - 5)}" stroke="${t.ink}" stroke-width="1"/>`;
      break;
    case 'policy':
    case 'worker':
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${h / 2}" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      break;
    case 'timer':
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${h / 2}" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.5" stroke-dasharray="1 3"/>`;
      break;
    case 'external':
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${h / 2}" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.5" stroke-dasharray="2 3"/>`;
      break;
    case 'system':
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="10" fill="${t.accent}" stroke="${t.ink}" stroke-width="2.5"/>`;
      break;
    default: // actor and anything else
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${h / 2}" fill="${t.surface}" stroke="${t.ink}" stroke-width="1.5"/>`;
  }
  return body + label + sub;
}

/* Links between diagrams (see links.js). A box that leads somewhere is wrapped in a link to its first target,
   and carries one small arrow badge per target, each with its own tooltip. */
const idAttr = (opts, id) => (opts.links ? ` id="${esc(id)}"` : '');
const rangesAttr = (r) => (r && r.length ? ` data-lines="${r.map(([a, b]) => `${a}-${b}`).join(',')}"` : '');
function anchored(body, targets) {
  if (!targets || !targets.length) return body;
  return `<a class="lnk" href="${esc(targets[0].href)}"><title>${esc(targets[0].title)}</title>${body}</a>`;
}
function badges(targets, g, t) {
  if (!targets || !targets.length) return '';
  return targets.slice(0, 3).map((k, i) => {
    const x = n1(g.x + g.w - 8 - i * 20);
    const y = n1(g.y - 9);
    return `<a class="lnk-badge" href="${esc(k.href)}"><title>${esc(k.title)}</title><rect x="${x}" y="${y}" width="17" height="15" rx="4" fill="${t.accent}" stroke="${t.ink}" stroke-width="1"/><path d="M${n1(x + 4.5)} ${n1(y + 10.5)}L${n1(x + 12)} ${n1(y + 4)}M${n1(x + 7)} ${n1(y + 4)}H${n1(x + 12)}V${n1(y + 9)}" fill="none" stroke="${t.ink}" stroke-width="1.5" stroke-linecap="round"/></a>`;
  }).join('');
}

function defs(t) {
  return `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${t.line}"/></marker></defs>`;
}

function edgePath(a, b, back, bump = 0) {
  if (back) {
    const sx = a.x + a.w / 2;
    const tx = b.x + b.w / 2;
    const sy = a.y + a.h;
    const ty = b.y + b.h;
    const d = 44 + bump;
    return { d: `M${n1(sx)} ${n1(sy)} C${n1(sx)} ${n1(sy + d)} ${n1(tx)} ${n1(ty + d)} ${n1(tx)} ${n1(ty)}`, mx: (sx + tx) / 2, my: (sy + ty) / 2 + d * 0.75 };
  }
  if (b.x > a.x + a.w - 1) {
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const dx = Math.max(24, (x2 - x1) / 2);
    return { d: `M${n1(x1)} ${n1(y1)} C${n1(x1 + dx)} ${n1(y1)} ${n1(x2 - dx)} ${n1(y2)} ${n1(x2)} ${n1(y2)}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
  }
  // same column: connect top and bottom
  const down = b.y > a.y;
  const x1 = a.x + a.w / 2;
  const x2 = b.x + b.w / 2;
  const y1 = down ? a.y + a.h : a.y;
  const y2 = down ? b.y : b.y + b.h;
  return { d: `M${n1(x1)} ${n1(y1)} C${n1(x1)} ${n1((y1 + y2) / 2)} ${n1(x2)} ${n1((y1 + y2) / 2)} ${n1(x2)} ${n1(y2)}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
}

function edgeSvg(e, p, t) {
  const dash = e.style === 'dashed' ? ' stroke-dasharray="5 4"' : e.style === 'dotted' ? ' stroke-dasharray="1.5 3"' : '';
  const path = `<path d="${p.d}" fill="none" stroke="${t.line}" stroke-width="1.4"${dash} marker-end="url(#arr)"/>`;
  const label = e.label
    ? `<text x="${n1(p.mx)}" y="${n1(p.my - 4)}" text-anchor="middle" font-family="${SANS}" font-size="10" fill="${t.soft}" stroke="${t.bg}" stroke-width="3" paint-order="stroke">${esc(e.label)}</text>`
    : '';
  return path + label;
}

function wrap(width, height, title, desc, t, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" width="${Math.ceil(width)}" height="${Math.ceil(height)}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>
<rect width="100%" height="100%" fill="${t.bg}"/>
${defs(t)}
${inner}
</svg>
`;
}

/* A repeat names its original and gets no DOM id, so ids stay unique; any other box gets its id when links are on. */
const originalOf = (n) => n.repeatOf || n.id;
const boxAttr = (opts, n) => (n.repeatOf ? ` data-of="${esc(n.repeatOf)}"` : idAttr(opts, n.id));

/* A repeat's mark, inside its bottom-right corner, clear of the link badges (top right) and the playground's issue badge (top left). */
const repeatMark = (n, g, t) => (n.repeatOf ? `<text x="${n1(g.x + g.w - 9)}" y="${n1(g.y + g.h - 8)}" text-anchor="middle" font-family="${SANS}" font-size="11" fill="${n.kind === 'event' && !n.assumed ? t.accentInk : t.soft}">↻</text>` : ''); // above a read model's underline; ink like the sub-label

/* A boundary bracket: its dashed outline and its label, placed by boardGeometry. */
function bracketSvg(b, opts, t) {
  const gt = opts.links && opts.links.get(b.id);
  let gs = `<rect x="${n1(b.x)}" y="${n1(b.y)}" width="${n1(b.w)}" height="${n1(b.h)}" rx="10" fill="${t.accent}" fill-opacity="0.12" stroke="${t.ink}" stroke-width="1.3" stroke-dasharray="7 4"/>`;
  if (b.label) gs += `<text x="${n1(b.label.bx)}" y="${n1(b.label.by)}" font-family="${MONO}" font-size="10.5" font-weight="700" fill="${t.ink}" stroke="${t.bg}" stroke-width="3" paint-order="stroke">${esc(b.text)}</text>`;
  return `<g class="gp"${idAttr(opts, b.id)} data-id="${esc(b.id)}">${gs}${badges(gt, { x: b.x, y: b.y + 9, w: b.w }, t)}</g>`;
}

/* One board arrow: its straight runs as routed by boardGeometry, dashed for a read and dotted for a decision, and its label. */
function arrowSvg(e, t) {
  const d = e.points.map(([x, y], i) => (i === 0 ? `M${n1(x)} ${n1(y)}` : x === e.points[i - 1][0] ? `V${n1(y)}` : y === e.points[i - 1][1] ? `H${n1(x)}` : `L${n1(x)} ${n1(y)}`)).join(' ');
  const dash = e.edge.kind === 'reads' ? ' stroke-dasharray="5 4"' : e.edge.kind === 'decides' ? ' stroke-dasharray="1.5 3"' : '';
  const label = e.label ? `<text x="${n1(e.label.bx)}" y="${n1(e.label.by)}" font-family="${SANS}" font-size="10" fill="${t.soft}" stroke="${t.bg}" stroke-width="3" paint-order="stroke">${esc(e.label.text)}</text>` : '';
  return `<path d="${d}" fill="none" stroke="${t.line}" stroke-width="1.4"${dash} marker-end="url(#arr)"/>${label}`;
}

/* The legend's boxes and arrow notes; the conditional ones only when the board has them. */
function legendItems(board) {
  const has = (f) => board.nodes.some(f);
  const legend = [
    ['command', 'command'], ['event', 'event'], ['view', 'read model'], ...(has((n) => n.implied) ? [['implied', 'implied read model']] : []), ['policy', 'processor'], ['assumed', 'assumed event (nothing records it)'],
    ...(has((n) => n.kind === 'event' && n.declared) ? [['declared', 'declared event (nothing records it yet)']] : []),
  ];
  const arrows = [
    'dashed arrow = read model read',
    ...(board.edges.some((e) => e.kind === 'decides') ? ['dotted arrow = decides from (on [...])'] : []),
    ...(board.edges.some((e) => e.kind === 'triggers' && e.from.startsWith('evt:')) ? ['solid arrow from an event = starts an automation'] : []),
    ...(has((n) => n.repeatOf) ? ['↻ = repeat of an element drawn elsewhere'] : []),
  ];
  return { legend, arrows };
}

/**
 * Draws the board as SVG, from the geometry boardGeometry works out (lib/diagram/geometry.js).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(geometry + N + E + G) where N = boxes and note lines, E = arrows, G = boundary groups (derived by reading the code)
 * - Cyclomatic Complexity (CC): 17 measured; target <= 8, over budget
 * - Branch Coverage: 89.5% measured; target >= 90%, under target
 * - CRAP Score: 17.3 measured; threshold <= 10, over budget
 * - Caching: none
 */
function renderBoard(board, opts = {}) {
  const t = THEMES[opts.theme] || THEMES.light;
  const M = 28;
  const geo = boardGeometry(board);
  const width = geo.width;
  const ty = geo.lanesEnd;
  const height = geo.height;

  let inner = '';
  inner += `<text x="${M}" y="30" font-family="${SANS}" font-size="16" font-weight="700" fill="${t.ink}">${esc(board.title)} · event model</text>`;
  geo.lanes.forEach(({ lane, y, h }, i) => {
    if (i % 2 === 0) inner += `<rect x="${M}" y="${n1(y)}" width="${n1(width - 2 * M)}" height="${n1(h)}" fill="${t.band}"/>`;
    inner += `<text x="${M + 10}" y="${n1(y + h / 2 + 4)}" font-family="${MONO}" font-size="9" letter-spacing="0.5" fill="${t.soft}">${esc(LANE_LABELS[lane])}</text>`;
  });
  for (const b of geo.brackets) inner += bracketSvg(b, opts, t);
  for (const e of geo.edges) inner += `<g class="ed" data-from="${esc(e.edge.from)}" data-to="${esc(e.edge.to)}">${arrowSvg(e, t)}</g>`;
  const notes = new Map();
  for (const nt of geo.notes) (notes.get(nt.of) || notes.set(nt.of, []).get(nt.of)).push(nt);
  for (const n of board.nodes) {
    const g = geo.boxes.get(n.id);
    const tip = n.fullNotes && n.fullNotes.length ? `<title>${esc(n.fullNotes.join(' | '))}</title>` : '';
    const nt = opts.links && opts.links.get(originalOf(n)); // a repeat leads where its original leads
    inner += `<g class="nd"${boxAttr(opts, n)} data-id="${esc(n.id)}" data-kind="${esc(n.kind)}" data-label="${esc(n.label)}"${rangesAttr(n.ranges)}>${tip}${anchored(shape(n, g, t) + repeatMark(n, g, t), nt)}${badges(nt, g, t)}</g>`;
    for (const line of notes.get(n.id) || []) inner += `<text x="${n1(line.bx)}" y="${n1(line.by)}" font-family="${SANS}" font-size="9.5" fill="${t.soft}">${esc(line.text)}</text>`;
  }

  const ly = ty + 26;
  const { legend, arrows } = legendItems(board);
  let lx = M;
  for (const [kind, text] of legend) {
    const n = kind === 'assumed' ? { kind: 'event', assumed: true, label: '' } : kind === 'implied' ? { kind: 'view', implied: true, label: '' } : kind === 'declared' ? { kind: 'event', declared: true, label: '' } : { kind, label: '' };
    inner += shape(n, { x: lx, y: ly - 9, w: 26, h: 16 }, t);
    inner += `<text x="${lx + 34}" y="${ly + 3}" font-family="${SANS}" font-size="11" fill="${t.soft}">${esc(text)}</text>`;
    lx += 34 + textW(text, 11) * 0.88 + 26;
  }
  arrows.forEach((text, i) => {
    if (i) lx += textW(arrows[i - 1], 11) * 0.88 + 26;
    inner += `<text x="${lx}" y="${ly + 3}" font-family="${SANS}" font-size="11" fill="${t.soft}">${esc(text)}</text>`;
  });

  const plural = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  const count = (f, one) => plural(board.nodes.filter((n) => !n.repeatOf && f(n)).length, one); // a repeat is not a new element
  const counts = [count((n) => n.kind === 'command', 'command'), count((n) => n.kind === 'event', 'event'), count((n) => n.kind === 'view', 'read model'), count((n) => n.kind === 'policy', 'processor')].join(', ');
  return wrap(Math.max(width, lx + 330), height, `${board.title} event model`, `Event Modeling board with rows for actor, command and read model, and event. ${counts}; ${plural(board.edges.length, 'link')}, ${plural(board.groups.length, 'consistency boundary', 'consistency boundaries')}.`, t, inner);
}

/* Places nodes in layers, left to right. Coordinates start at 0,0.
   A node outside every group but inside a group's layer span would be swallowed by the
   dashed box, so it moves past the group (if the group feeds it) or before it. */
/**
 * Lays out one layered graph: columns, crossing reduction, coordinates.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + E + G·N·d·m + L·N + N log N) where N = boxes, E = arrows, G = groups, d = predecessors, m = members per group, L = layers; each of the 4 crossing sweeps computes a barycenter once per distinct box per layer sort (O(E)), sorts (O(N log N)) and reindexes all layers per layer (O(L·N)) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: barycenters per layer sort, in a Map keyed by box id
 */
function layoutLayered(nodes, edges, groups) {
  const LGAP = 150;
  const VGAP = 26;
  const GAP_GROUP = 44;
  const size = new Map(nodes.map((n) => [n.id, nodeSize(n, 110)]));
  const groupOf = new Map();
  groups.forEach((g, i) => g.members.forEach((id) => groupOf.set(id, i)));
  const gi = (id) => (groupOf.has(id) ? groupOf.get(id) : -1);

  const { col, back, preds, succs } = layering(nodes.map((n) => n.id), edges);
  groups.forEach((g) => {
    const cols = g.members.map((id) => col.get(id)).filter((c) => c !== undefined);
    if (!cols.length) return;
    const lo = Math.min(...cols);
    const hi = Math.max(...cols);
    const right = Math.max(...col.values()) + 1;
    let usedRight = false;
    for (const n of nodes) {
      const c = col.get(n.id);
      if (gi(n.id) !== -1 || c < lo || c > hi) continue;
      if (preds.get(n.id).some((p) => g.members.includes(p))) { col.set(n.id, right); usedRight = true; } else col.set(n.id, 0);
    }
    return usedRight;
  });

  const rightmost = (skipSide) => Math.max(0, ...nodes.filter((n) => !skipSide || n.side !== 'right').map((n) => col.get(n.id)));
  for (const n of nodes) if (n.side === 'right') col.set(n.id, rightmost(true) + 1);
  const layerCount = Math.max(...col.values()) + 1;
  const layers = Array.from({ length: layerCount }, () => []);
  nodes.forEach((n) => layers[col.get(n.id)].push(n.id));

  const pos = new Map();
  const reindex = () => layers.forEach((l) => l.forEach((id, i) => pos.set(id, i)));
  reindex();
  const bary = (id, nbrs) => {
    const ps = nbrs.get(id).filter((p) => pos.has(p));
    return ps.length ? ps.reduce((s, p) => s + pos.get(p), 0) / ps.length : pos.get(id);
  };
  // Each id's barycenter is computed once per sort: pos only changes in reindex(), after the sort, so the order is today's.
  const sortBy = (l, nbrs) => {
    const key = new Map();
    for (const id of layers[l]) if (!key.has(id)) key.set(id, bary(id, nbrs));
    layers[l].sort((a, b) => gi(a) - gi(b) || key.get(a) - key.get(b));
    reindex();
  };
  for (let iter = 0; iter < 4; iter++) {
    for (let l = 1; l < layerCount; l++) sortBy(l, preds);
    for (let l = layerCount - 2; l >= 0; l--) sortBy(l, succs);
  }

  const layerW = layers.map((l) => Math.max(0, ...l.map((id) => size.get(id).w)));
  const layerH = layers.map((l) => l.reduce((s, id, i) => s + size.get(id).h + (i ? VGAP + (gi(l[i - 1]) !== gi(id) ? GAP_GROUP : 0) : 0), 0));
  const maxH = Math.max(0, ...layerH);
  const geo = new Map();
  let x = 0;
  layers.forEach((l, li) => {
    let y = (maxH - layerH[li]) / 2;
    l.forEach((id, i) => {
      const s = size.get(id);
      if (i) y += VGAP + (gi(l[i - 1]) !== gi(id) ? GAP_GROUP : 0);
      geo.set(id, { x: x + (layerW[li] - s.w) / 2, y, w: s.w, h: s.h });
      y += s.h;
    });
    x += layerW[li] + LGAP;
  });
  return { geo, back, width: x - LGAP, height: maxH };
}

/* Layered left-to-right graph. Groups are dashed boxes; with graph.stack each group is
   laid out on its own and the groups are stacked top to bottom (regions). */
/**
 * Draws a system diagram as SVG.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(G·(N + E) + L·N + N·d·m + E) where N = boxes, E = arrows, G = groups (each group filters every box and arrow), L = layers (each crossing sweep in layoutLayered reindexes all layers per layer sort), d = predecessors, m = members per group, and E for the barycenters, computed once per distinct box per layer sort; superlinear only in one diagram, which the budget allows (derived by reading the code)
 * - Cyclomatic Complexity (CC): 18 measured; target <= 8, over budget
 * - Branch Coverage: 82.4% measured; target >= 90%
 * - CRAP Score: 19.8 measured; threshold <= 10, over budget
 * - Caching: none
 */
function renderGraph(graph, opts = {}) {
  const t = THEMES[opts.theme] || THEMES.light;
  const M = 28;
  const nodes = graph.nodes;
  const groups = graph.groups || [];
  const GROUP_PAD_TOP = 34;
  const GROUP_PAD_BOTTOM = 18;
  const geo = new Map();
  const back = new Set();
  let width = 0;
  let height = 0;

  if (graph.stack) {
    let y = 0;
    for (const g of groups) {
      const set = new Set(g.members);
      const sub = layoutLayered(nodes.filter((n) => set.has(n.id)), graph.edges.filter((e) => set.has(e.from) && set.has(e.to)), []);
      for (const [id, r] of sub.geo) geo.set(id, { ...r, y: r.y + y + GROUP_PAD_TOP });
      sub.back.forEach((k) => back.add(k));
      width = Math.max(width, sub.width);
      y += GROUP_PAD_TOP + sub.height + GROUP_PAD_BOTTOM + 28;
    }
    height = y;
  } else {
    const l = layoutLayered(nodes, graph.edges, groups);
    l.geo.forEach((r, id) => geo.set(id, r));
    l.back.forEach((k) => back.add(k));
    width = l.width;
    height = l.height + GROUP_PAD_TOP;
  }
  const dx = M + 28;
  const dy = 96;
  for (const [id, r] of geo) geo.set(id, { ...r, x: r.x + dx, y: r.y + dy });

  let inner = `<text x="${M}" y="32" font-family="${SANS}" font-size="16" font-weight="700" fill="${t.ink}">${esc(graph.title)}</text>`;
  if (graph.subtitle) inner += `<text x="${M}" y="50" font-family="${SANS}" font-size="11" fill="${t.soft}">${esc(graph.subtitle)}</text>`;

  groups.forEach((g) => {
    const boxes = g.members.map((id) => geo.get(id)).filter(Boolean);
    if (!boxes.length) return;
    const x1 = Math.min(...boxes.map((b) => b.x)) - 20;
    const y1 = Math.min(...boxes.map((b) => b.y)) - GROUP_PAD_TOP;
    const x2 = Math.max(...boxes.map((b) => b.x + b.w)) + 20;
    const y2 = Math.max(...boxes.map((b) => b.y + b.h)) + GROUP_PAD_BOTTOM;
    const gt = opts.links && opts.links.get(g.id);
    let gs = `<rect x="${n1(x1)}" y="${n1(y1)}" width="${n1(x2 - x1)}" height="${n1(y2 - y1)}" rx="12" fill="${t.band}" stroke="${t.line}" stroke-width="1.3" stroke-dasharray="7 4"/>`;
    gs += `<text x="${n1(x1 + 12)}" y="${n1(y1 + 20)}" font-family="${SANS}" font-size="12" font-weight="700" fill="${t.ink}">${esc(g.label)}</text>`;
    inner += `<g class="gp"${idAttr(opts, g.id)} data-id="${esc(g.id)}">${gs}${badges(gt, { x: x1, y: y1 + 9, w: x2 - x1 }, t)}</g>`;
  });

  let bump = 0;
  for (const e of graph.edges) {
    if (!geo.has(e.from) || !geo.has(e.to)) continue;
    const isBack = back.has(`${e.from}>${e.to}`);
    inner += `<g class="ed" data-from="${esc(e.from)}" data-to="${esc(e.to)}">${edgeSvg(e, edgePath(geo.get(e.from), geo.get(e.to), isBack, isBack ? (bump += 6) : 0), t)}</g>`;
  }
  for (const n of nodes) {
    const g = geo.get(n.id);
    const nt = opts.links && opts.links.get(n.id);
    inner += `<g class="nd"${idAttr(opts, n.id)} data-id="${esc(n.id)}" data-kind="${esc(n.kind)}" data-label="${esc(n.label)}"${rangesAttr(opts.ranges && opts.ranges.get(n.id))}>${anchored(shape(n, g, t), nt)}${badges(nt, g, t)}</g>`;
  }

  const w = Math.max(dx + width + M + 28, M + (graph.subtitle ? textW(graph.subtitle, 11) * 0.82 : 0) + M);
  const h = dy + height + 60;
  return wrap(w, h, graph.title, graph.desc || `${graph.title}: ${nodes.length} elements, ${graph.edges.length} flows.`, t, inner);
}

module.exports = { renderBoard, renderGraph, THEMES };
