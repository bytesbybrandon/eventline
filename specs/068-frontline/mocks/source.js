// The model's text as numbered lines, each marked with whether a screen covers it.
import { checks, esc } from './render.js';

const paint = (line) => {
  if (/^\s*\/\//.test(line)) return `<span class="cm">${esc(line)}</span>`;
  return esc(line)
    .replace(/^(\s*)(system|actor|context|boundary|readmodel|flow|every|on|from|scenario)\b/, '$1<b>$2</b>')
    .replace(/(@[\w.]+)/g, '<span class="an">$1</span>');
};

/* Which element each line belongs to: from the line that names it down to the next blank or closing line. */
export function owners(m) {
  const starts = Object.entries(m.els);
  let owner = null;
  return m.lines.map((line) => {
    if (!line.trim() || line === '}') owner = null;
    const found = starts.find(([, e]) => line.includes(e.at));
    if (found) owner = found[0];
    return owner;
  });
}

/* only: an element's id, to show just its lines. */
export function sourceHtml(m, { only, added = [] } = {}) {
  const own = owners(m);
  const gaps = checks(m).filter((c) => !c.ok && c.kind !== 'stale');
  return m.lines.map((line, i) => {
    const id = own[i];
    if (only && id !== only) return '';
    const e = id && m.els[id];
    const code = /reject (\w+)/.exec(line)?.[1];
    const starts = e && line.includes(e.at);
    const gap = e && gaps.some((g) => g.el === id && (g.kind === e.kind || (g.kind === 'empty' && starts) || (g.kind === 'message' && g.code === code)));
    const mark = gap ? ' is-gap' : e?.screen ? ' is-ok' : '';
    const drawn = e && (e.screen || e.suggest);
    const act = drawn && (starts || code);
    const key = `l-${code || id}`;
    const text = act ? `<button type="button" class="tx" data-key="${key}" data-line="${id}"${code ? ` data-code="${code}"` : ''}>${paint(line)}</button>` : `<span class="tx">${paint(line) || ' '}</span>`;
    return `<li class="${mark}${added.includes(line) ? ' is-new' : ''}"${drawn ? ` data-el="${id}"` : ''}><span class="no">${i + 1}</span>${text}</li>`;
  }).join('');
}
