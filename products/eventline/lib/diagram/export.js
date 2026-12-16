'use strict';

/* Mermaid and Graphviz DOT from the generic graph form. */

const SHAPES = {
  actor: { dot: 'ellipse', fill: '#e9eef7' },
  external: { dot: 'ellipse', fill: '#ffffff', style: 'dashed' },
  command: { dot: 'box', fill: '#ffffff' },
  process: { dot: 'box', fill: '#ffffff' },
  event: { dot: 'box', fill: '#ffd400' },
  view: { dot: 'box', fill: '#e9eef7' },
  store: { dot: 'cylinder', fill: '#e9eef7' },
  cache: { dot: 'box', fill: '#e9eef7' },
  policy: { dot: 'box', fill: '#ffffff', style: 'dashed,rounded' },
  worker: { dot: 'box', fill: '#ffffff', style: 'dashed,rounded' },
  system: { dot: 'box', fill: '#ffd400' },
};

const ids = (graph) => new Map(graph.nodes.map((n, i) => [n.id, `n${i}`]));
const q = (s) => String(s).replace(/"/g, '#quot;');
/* A label: Mermaid reads #name; as an entity, so # is written #35; first; <, > and & would be HTML, so they become #60; #62; #38; (#146). Click hrefs keep q alone. */
const ql = (s) => q(String(s).replace(/#/g, '#35;').replace(/</g, '#60;').replace(/>/g, '#62;').replace(/&/g, '#38;'));

/* links: the Map from diagram/index.js, boxId -> [{ href, title }]. Mermaid and DOT can link a box once, so the first target is used. */
/**
 * The diagram as Mermaid text.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + E + G·m·N + K·N) where N = boxes, E = arrows, G = groups, m = members per group (nodes.find per member), K = box kinds; budget O(N + E) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 23 derived by reading the code (+1 for the note and refusal lines, #64 #145); target <= 8, over budget
 * - Branch Coverage: 81.8% measured; target >= 90%
 * - CRAP Score: 26.2 derived; threshold <= 10, over budget
 * - Caching: none
 */
function toMermaid(graph, links) {
  const id = ids(graph);
  const lines = [`flowchart ${graph.direction || 'LR'}`];
  const inGroup = new Set((graph.groups || []).flatMap((g) => g.members));
  const decl = (n, pad) => `${pad}${id.get(n.id)}["${ql(n.label)}${n.sub ? `<br/><i>${ql(n.sub)}</i>` : ''}${(n.notes || []).map((r) => `<br/>${ql(r)}`).join('')}"]`;
  for (const n of graph.nodes) if (!inGroup.has(n.id)) lines.push(decl(n, '  '));
  (graph.groups || []).forEach((g, i) => {
    lines.push(`  subgraph g${i}["${ql(g.label)}"]`);
    for (const m of g.members) { const n = graph.nodes.find((x) => x.id === m); if (n) lines.push(decl(n, '    ')); }
    lines.push('  end');
  });
  const dotted = []; // positions among the edges written: Mermaid styles a link by its index
  let written = 0;
  for (const e of graph.edges) {
    if (!id.has(e.from) || !id.has(e.to)) continue;
    if (e.style === 'dotted') dotted.push(written);
    written++;
    const arrow = e.style === 'dashed' || e.style === 'dotted' ? '-.->' : '-->';
    lines.push(`  ${id.get(e.from)} ${arrow}${e.label ? `|"${ql(e.label)}"|` : ''} ${id.get(e.to)}`);
  }
  if (dotted.length) lines.push(`  linkStyle ${dotted.join(',')} stroke-dasharray:1.5 3`);
  if (links) for (const n of graph.nodes) { const t = links.get(n.id); if (t && t.length) lines.push(`  click ${id.get(n.id)} href "${q(t[0].href)}" "${q(t[0].title)}"`); }
  const kinds = [...new Set(graph.nodes.map((n) => n.kind))];
  for (const k of kinds) {
    const s = SHAPES[k] || SHAPES.actor;
    lines.push(`  classDef ${k} fill:${s.fill},stroke:#0a0e1a,color:#0a0e1a${s.style && s.style.includes('dashed') ? ',stroke-dasharray:5 3' : ''}`);
    lines.push(`  class ${graph.nodes.filter((n) => n.kind === k).map((n) => id.get(n.id)).join(',')} ${k}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * The diagram as Graphviz DOT text.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(N + E + G·m·N) where N = boxes, E = arrows, G = groups, m = members per group (nodes.find per member); budget O(N + E) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 14 derived by reading the code (+1 for the note and refusal lines, #64 #145); target <= 8, over budget
 * - Branch Coverage: 73.3% measured; target >= 90%
 * - CRAP Score: 17.7 derived; threshold <= 10, over budget
 * - Caching: none
 */
function toDot(graph, links) {
  const id = ids(graph);
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const lines = ['digraph eventline {', `  label="${esc(graph.title)}"; labelloc=t; fontname="Helvetica";`, `  rankdir=${graph.direction || 'LR'};`, '  node [fontname="Courier" fontsize=11];', '  edge [fontname="Helvetica" fontsize=9];'];
  const inGroup = new Set((graph.groups || []).flatMap((g) => g.members));
  const decl = (n, pad) => {
    const s = SHAPES[n.kind] || SHAPES.actor;
    const style = `filled${s.style ? ',' + s.style : ''}`;
    const t = links && links.get(n.id);
    const url = t && t.length ? ` URL="${esc(t[0].href)}" tooltip="${esc(t[0].title)}"` : '';
    return `${pad}${id.get(n.id)} [label="${esc(n.label)}${n.sub ? `\\n${esc(n.sub)}` : ''}${(n.notes || []).map((r) => `\\n${esc(r)}`).join('')}" shape=${s.dot} style="${style}" fillcolor="${s.fill}"${url}];`;
  };
  for (const n of graph.nodes) if (!inGroup.has(n.id)) lines.push(decl(n, '  '));
  (graph.groups || []).forEach((g, i) => {
    lines.push(`  subgraph cluster_${i} { label="${esc(g.label)}"; style=dashed;`);
    for (const m of g.members) { const n = graph.nodes.find((x) => x.id === m); if (n) lines.push(decl(n, '    ')); }
    lines.push('  }');
  });
  for (const e of graph.edges) {
    if (!id.has(e.from) || !id.has(e.to)) continue;
    const attrs = [e.label ? `label="${esc(e.label)}"` : '', e.style === 'dashed' || e.style === 'dotted' ? `style=${e.style}` : ''].filter(Boolean).join(' ');
    lines.push(`  ${id.get(e.from)} -> ${id.get(e.to)}${attrs ? ` [${attrs}]` : ''};`);
  }
  lines.push('}');
  return lines.join('\n') + '\n';
}

module.exports = { toMermaid, toDot };
