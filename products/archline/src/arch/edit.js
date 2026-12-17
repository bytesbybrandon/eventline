// Edits made from the UI (header toggles, the Services tab) rewrite only the statements they change, so the rest of
// the text, comments included, stays as the user wrote it.
import { parseArch } from './index.js';
import { targetKey } from './modules/deploy.js';

const NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
export const quote = (name) => (NAME.test(name) ? name : `"${String(name).replace(/["\\]/g, '\\$&')}"`);

const styleLine = (s) => `style ${s.mode} ${s.persistence} ${s.topology}`;
const groupingLine = ({ label, share, names }) => `${share === 'store' ? 'group' : 'unit'} ${quote(label)} { services: ${names.map(quote).join(', ')} }`;
const scaleLine = (name, n) => `scale ${quote(name)} fixed ${n}`;

// changes: { at: 0-based line index, remove: line count, lines: replacement }. Applied bottom-up so indexes hold.
function edit(text, changes) {
  const ls = String(text).split('\n');
  for (const c of [...changes].sort((a, b) => b.at - a.at)) ls.splice(c.at, c.remove, ...c.lines);
  return ls.join('\n');
}
const replace = (st, lines) => ({ at: st.line - 1, remove: st.endLine - st.line + 1, lines });
const append = (text, line) => {
  const t = String(text).replace(/\s+$/, '');
  return `${t}${t ? '\n' : ''}${line}\n`;
};

const groupingsOf = (overlay) => [...overlay.style.groups, ...overlay.deploy.units];
const scalesFor = (overlay, key) => overlay.deploy.scales.filter((s) => targetKey(overlay.deploy.units, s.target) === key);

export function setStyle(text, style) {
  const { overlay } = parseArch(text);
  const current = overlay.style.style;
  if (current) return edit(text, [replace(current, [styleLine(style)])]);
  const after = overlay.core.uses ?? overlay.core.arch;
  return edit(text, [{ at: after ? after.endLine : 0, remove: 0, lines: [styleLine(style)] }]);
}

export const addGrouping = (text, grouping) => append(text, groupingLine(grouping));

// A unit's scale line goes with it.
export function removeGrouping(text, id) {
  const { overlay } = parseArch(text);
  const g = groupingsOf(overlay).find((x) => x.id === id);
  if (!g) return text;
  const gone = [g, ...(g.share === 'deployment' ? scalesFor(overlay, `og:${id}`) : [])];
  return edit(text, gone.map((st) => replace(st, [])));
}

export function setScale(text, key, name, instances) {
  const { overlay } = parseArch(text);
  const [current, ...extra] = scalesFor(overlay, key);
  if (!current) return append(text, scaleLine(name, instances));
  return edit(text, [replace(current, [scaleLine(current.target, instances)]), ...extra.map((st) => replace(st, []))]);
}

export function removeScale(text, key) {
  const { overlay } = parseArch(text);
  return edit(text, scalesFor(overlay, key).map((st) => replace(st, [])));
}

// A new model starts with no groupings or fixed counts; the style and any comments stay.
export function clearDeployment(text) {
  const { overlay } = parseArch(text);
  return edit(text, [...groupingsOf(overlay), ...overlay.deploy.scales].map((st) => replace(st, [])));
}

// The whole text for a document that had none (an upgrade from version 3).
export function printArch({ style, groupings, scales }) {
  const lines = ['arch 1', 'uses style, deploy', '', styleLine(style)];
  if (groupings.length || scales.length) lines.push('');
  lines.push(...groupings.map(groupingLine), ...scales.map((s) => scaleLine(s.name, s.instances)));
  return `${lines.join('\n')}\n`;
}
