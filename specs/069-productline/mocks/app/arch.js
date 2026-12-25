// Architecture as archline draws it: its engine works out the parts, and its own layout places and joins them.
// Both come from archline's dev server, which `npm run dev` runs on the same port, and the look is its theme.css.
// Only the SVG is written here, after DiagramCanvas.tsx, because this page has no React.
import { at, esc } from '../shared.js';

const from = (file) => import(/* @vite-ignore */ at(`../archline/src/lib/${file}`));
const KIND_MAX = 21; // letters of the bottom line that fit beside the count

let lib;
let place;
let traffic;
let engine;
let last = {}; // the design made last, because one redraw asks for it more than once

export async function loadArchline() {
  const [archline, layout, dots, { createEngine }] = await Promise.all([from('archline.ts'), from('layout.ts'), from('traffic.ts'), from('engine.ts')]);
  lib = archline;
  place = layout;
  traffic = dots;
  engine = createEngine();
}

function must(result) {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/* The three choices in archline's header, with its own names for them. */
export function styles() {
  const named = (values, labels) => values.map((v) => [v, labels[v]]);
  return [
    ['mode', 'Communication', named(lib.MODES, lib.MODE_LABELS)],
    ['persistence', 'Persistence', named(lib.PERSISTENCES, lib.PERSISTENCE_LABELS)],
    ['topology', 'Topology', named(lib.TOPOLOGIES, lib.TOPOLOGY_LABELS)],
  ];
}

/* The design archline makes of the text, in the chosen style and with the chosen caches. */
function design(text, { cached, style }) {
  const key = JSON.stringify([text, [...cached], style]);
  if (last.key === key) return last;
  let doc = must(engine.importDraft(engine.initialState(), must(lib.importEventline(text))));
  doc = must(engine.changeStyle(doc, style.mode));
  doc = must(engine.changePersistence(doc, style.persistence));
  doc = must(engine.changeTopology(doc, style.topology));
  for (const name of cached) {
    const found = lib.readModelsOf(doc.draft).find((rm) => rm.label === name);
    if (found) doc = must(engine.setCache(doc, { readModel: found.key, engine: 'redis', ttl: '5m' }));
  }
  const view = lib.project(doc);
  last = { key, view, traffic: traffic.trafficOf(view, lib.metrics(doc, view)) };
  return last;
}

/* The names of the parts that a name of the model runs in. */
export const partsFor = (text, choices, name) => [...new Set(design(text, choices).view.nodes.filter((n) => n.sourceRefs.includes(name)).map((n) => n.label))];

/* The lucide icons archline gives each kind. */
const path = (...ds) => ds.map((d) => `<path d="${d}"/>`).join('');
const ICONS = {
  client: `<rect width="20" height="14" x="2" y="3" rx="2"/>${path('M8 21h8', 'M12 17v4')}`,
  cdn: `<circle cx="12" cy="12" r="10"/>${path('M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20', 'M2 12h20')}`,
  lb: path('M16 3h5v5', 'M8 3H3v5', 'M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3', 'm15 9 6-6'),
  gateway: `<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/>${path('M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3', 'M12 12V8')}`,
  service: `<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/>${path('M6 6h.01', 'M6 18h.01')}`,
  worker: path('M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', 'M12 2v2', 'M12 22v-2', 'm17 20.66-1-1.73', 'M11 10.27 7 3.34', 'm20.66 17-1.73-1', 'm3.34 7 1.73 1', 'M14 12h8', 'M2 12h2', 'm20.66 7-1.73 1', 'm3.34 17 1.73-1', 'm17 3.34-1 1.73', 'm11 13.73-4 6.93'),
  function: `<rect width="18" height="18" x="3" y="3" rx="2"/>${path('M9 17c2 0 2.8-1 2.8-2.8V10c0-2 1-3.3 3.2-3', 'M9 11.2h5.7')}`,
  cache: path('M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z'),
  'read-model': `${path('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0')}<circle cx="12" cy="12" r="3"/>`,
  queue: path('M10 12h11', 'M10 18h11', 'M10 6h11', 'M4 10h2', 'M4 6h1v4', 'M6 18H4c0-1 2-2 2-3s-1-1.5-2-1'),
  'event-store': path('M15 12h-5', 'M15 8h-5', 'M19 17V5a2 2 0 0 0-2-2H4', 'M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3'),
  'event-bus': `${path('M4.9 19.1C1 15.2 1 8.8 4.9 4.9', 'M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5', 'M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5', 'M19.1 4.9C23 8.8 23 15.1 19.1 19')}<circle cx="12" cy="12" r="2"/>`,
  relay: path('M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z', 'm21.854 2.147-10.94 10.939'),
  database: `<ellipse cx="12" cy="5" rx="9" ry="3"/>${path('M3 5V19A9 3 0 0 0 21 19V5', 'M3 12A9 3 0 0 0 21 12')}`,
  ops: path('M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2'),
};

function nodeSvg(n, p, chosen, names) {
  const { NODE_W, NODE_H, wrapLabel } = place;
  const lines = wrapLabel(n.label);
  const kind = n.detail ?? lib.KIND_LABELS[n.kind] ?? n.kind;
  const traced = n.sourceRefs.includes(chosen);
  const press = names.length ? ` tabindex="0" role="button" aria-pressed="${traced}" aria-label="${esc(`${n.label}, ${kind}, stands for ${names.join(', ')}`)}" data-names="${esc(names.join('\n'))}"` : '';
  return `<g class="al-node al-kind-${n.kind}${traced ? ' is-traced' : ''}" data-node="${esc(n.id)}"${press}${traced ? ` data-el="${esc(chosen)}"` : ''}>
    <title>${esc(`${n.label} (${kind})${names.length ? `: ${names.join(', ')}` : ''}`)}</title>
    <rect x="${p.x}" y="${p.y}" width="${NODE_W}" height="${NODE_H}" rx="12" class="al-node-box"/>
    <rect x="${p.x + 1}" y="${p.y + 10}" width="4" height="${NODE_H - 20}" rx="2" class="al-node-stripe"/>
    <svg x="${p.x + NODE_W - 28}" y="${p.y + 10}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n.kind] || ''}</svg>
    ${lines.map((l, i) => `<text x="${p.x + 16}" y="${p.y + (lines.length === 1 ? 28 : 22) + i * 15}" class="al-node-label">${esc(l)}</text>`).join('')}
    <text x="${p.x + 16}" y="${p.y + NODE_H - 11}" class="al-node-kind">${esc(kind.length > KIND_MAX ? `${kind.slice(0, KIND_MAX - 1)}…` : kind)}</text>
    ${n.sourceRefs.length ? `<text x="${p.x + NODE_W - 12}" y="${p.y + NODE_H - 11}" text-anchor="end" class="al-node-refs">◆${n.sourceRefs.length}</text>` : ''}
  </g>`;
}

/* `known(name)` says whether a name can be selected. A part that stands for such names is something to press. */
export function archSvg(text, choices, chosen, known) {
  const { view, traffic: load } = design(text, choices);
  const partAt = new Map(view.nodes.map((n) => [n.id, traffic.partOf(n)]));
  const dots = (edge, d) => {
    const count = choices.animate ? traffic.dotsBetween(partAt.get(edge.from), partAt.get(edge.to), edge.pull, load) : 0;
    return Array.from({ length: count }, (_, i) => `<circle r="3" class="al-edge-dot"><animateMotion path="${d}" dur="2.4s" begin="${(-2.4 * i) / count}s" repeatCount="indefinite"/></circle>`).join('');
  };
  const { GRID, bounds, layoutNodes, routeEdges } = place;
  const at = layoutNodes(view.nodes, {});
  const box = bounds(at);
  const routed = routeEdges(view.edges, at);
  const lines = routed.map(({ edge, d }) => `<g class="al-edge${edge.pull ? ' is-pull' : ''}"><path d="${d}" class="al-edge-hit"><title>${esc(`${edge.label} (${edge.pull ? 'pulled by the receiver' : 'pushed by the sender'})`)}</title></path><path d="${d}" class="al-edge-line" marker-end="url(#al-arrow)"/>${dots(edge, d)}</g>`).join('');
  const labels = routed.filter((e) => e.label).map(({ label: { rect, text: words, full } }) => `<g class="al-edge al-edge-label"><title>${esc(full)}</title><rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="8"/><text x="${rect.x + rect.w / 2}" y="${rect.y + 11.5}" text-anchor="middle">${esc(words)}</text></g>`).join('');
  return `<div class="al-space"><svg class="al-diagram" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" data-w="${box.w}" data-h="${box.h}" role="group" aria-label="Architecture diagram with ${view.nodes.length} components">
    <defs>
      <pattern id="al-grid-minor" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><path d="M${GRID},0 L0,0 0,${GRID}" class="al-grid-minor"/></pattern>
      <pattern id="al-grid-major" width="${GRID * 5}" height="${GRID * 5}" patternUnits="userSpaceOnUse"><rect width="${GRID * 5}" height="${GRID * 5}" fill="url(#al-grid-minor)"/><path d="M${GRID * 5},0 L0,0 0,${GRID * 5}" class="al-grid-major"/></pattern>
      <marker id="al-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="al-arrow"/></marker>
    </defs>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="url(#al-grid-major)" aria-hidden="true"/>
    <g aria-hidden="true">${lines}</g>
    ${view.nodes.map((n) => nodeSvg(n, at.get(n.id), chosen, [...new Set(n.sourceRefs)].filter(known))).join('')}
    <g aria-hidden="true">${labels}</g>
  </svg></div>`;
}
