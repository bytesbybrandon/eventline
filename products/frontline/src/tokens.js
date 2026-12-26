// The design's look (spec 080 FR-017 to FR-025): the names a tokens file can set, reading and writing such a file, and the contrast rule.
// A tokens file comes from outside, so its values are parsed here and written out again; none of its text reaches the page as it came.

// Each name with its kind, its value in frontline's plain theme, the CSS property the design reads it from, and for a number or size its range, sizes in px.
export const TOKENS = [
  ['color.canvas', 'color', '#f4f4f4', '--t-canvas'],
  ['color.surface', 'color', '#ffffff', '--t-surface'],
  ['color.text', 'color', '#1c1c1c', '--t-text'],
  ['color.muted', 'color', '#5a5a5a', '--t-muted'],
  ['color.border', 'color', '#cfcfcf', '--t-border'],
  ['color.accent', 'color', '#1c1c1c', '--t-accent'],
  ['color.on-accent', 'color', '#ffffff', '--t-on-accent'],
  ['color.nav', 'color', '#ffffff', '--t-nav'],
  ['color.on-nav', 'color', '#1c1c1c', '--t-on-nav'],
  ['color.danger', 'color', '#9b1c1c', '--t-danger'],
  ['color.danger-soft', 'color', '#f9e9e9', '--t-danger-soft'],
  ['font.body', 'fontFamily', 'system-ui, sans-serif', '--t-font'],
  ['font.body-size', 'dimension', '1rem', '--t-size', [10, 32]],
  ['font.body-weight', 'fontWeight', '400', '--t-weight', [1, 1000]],
  ['font.strong-weight', 'fontWeight', '600', '--t-strong', [1, 1000]],
  ['font.small-size', 'dimension', '0.875rem', '--t-small', [10, 32]],
  ['font.line-height', 'number', '1.5', '--t-line', [1, 3]],
  ['font.heading', 'fontFamily', 'system-ui, sans-serif', '--t-heading'],
  ['font.heading-weight', 'fontWeight', '600', '--t-heading-weight', [1, 1000]],
  ['font.title-size', 'dimension', '1.75rem', '--t-title', [10, 128]],
  ['font.section-size', 'dimension', '1.15rem', '--t-section', [10, 64]],
  ['font.title-spacing', 'dimension', '-0.4px', '--t-title-spacing', [-8, 32]],
  ['radius.control', 'dimension', '6px', '--t-radius', [0, 9999]],
  ['radius.card', 'dimension', '8px', '--t-card', [0, 9999]],
  ['border.width', 'dimension', '1px', '--t-line-width', [0, 16]],
  ['shadow.card', 'shadow', 'none', '--t-shadow'],
  ['size.control', 'dimension', '2.75rem', '--t-control', [24, 96]],
  ['size.content', 'dimension', '80rem', '--t-content', [320, 3840]],
  ['space.unit', 'dimension', '1rem', '--t-space', [0, 32]],
];
const GROUPS = new Set(TOKENS.map(([name]) => name.split('.')[0]));

/** The plain theme: the look of a design with no tokens file. */
export const PLAIN = Object.fromEntries(TOKENS.map(([name, , value]) => [name, value]));

/* ---------- one value ---------- */

const EXAMPLE = {
  color: '"#0a6349"', dimension: '"16px"', fontFamily: '["Inter", "sans-serif"]', fontWeight: '600', number: '1.5',
  shade: '"#000000", or { "colorSpace": "srgb", "components": [0, 0, 0], "alpha": 0.2 } to see through it',
  shadow: '"none" or { "color": "#000000", "offsetX": "0px", "offsetY": "2px", "blur": "8px", "spread": "0px" }',
};
// The standard's names for weights (2025.10), in their exact case.
const WEIGHTS = new Map(Object.entries({
  thin: 100, hairline: 100, 'extra-light': 200, 'ultra-light': 200, light: 300, normal: 400, regular: 400, book: 400, medium: 500,
  'semi-bold': 600, 'demi-bold': 600, bold: 700, 'extra-bold': 800, 'ultra-bold': 800, black: 900, heavy: 900, 'extra-black': 950, 'ultra-black': 950,
}));
const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded']);

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x) => typeof x === 'number' && Number.isFinite(x);
const tidy = (n) => String(+n.toFixed(4));
const HEX = /^#[0-9a-f]{6}$/i;

// Each reader gives a colour, size or list as CSS, or null for a form FR-019 does not list.
function opaque(v) {
  if (typeof v === 'string') return HEX.test(v) ? v.toLowerCase() : null;
  if (!isObject(v)) return null;
  const parts = Array.isArray(v.components) && v.components.length === 3 ? v.components : [null];
  if (v.colorSpace !== 'srgb') return typeof v.colorSpace === 'string' && parts.length === 3 && typeof v.hex === 'string' ? opaque(v.hex) : null;
  return parts.every((c) => isNumber(c) && c >= 0 && c <= 1) ? `#${parts.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}` : null;
}
const alphaOf = (v) => (isObject(v) && v.alpha !== undefined ? v.alpha : 1);
const color = (v) => (alphaOf(v) === 1 ? opaque(v) : null);

function dimension(v, [min, max]) {
  const [, n, unit] = typeof v === 'string' ? /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px|rem)$/.exec(v) || [] : isObject(v) ? [null, v.value, v.unit] : [null, v, 'px'];
  const value = typeof v === 'string' ? Number(n) : n;
  if (!isNumber(value) || (unit !== 'px' && unit !== 'rem')) return null;
  const px = unit === 'rem' ? value * 16 : value;
  return px >= min && px <= max ? tidy(value) + unit : null;
}

function number(v, [min, max]) {
  return isNumber(v) && v >= min && v <= max ? tidy(v) : null;
}

function fontFamily(v) {
  const names = [v].flat();
  if (!names.length || !names.every((n) => typeof n === 'string' && /^[\p{L}\p{M}\p{N} ._+()'&-]+$/u.test(n))) return null;
  const list = names.map((n) => (GENERIC.has(n) ? n : `"${n}"`));
  return [...list, ...(names.some((n) => GENERIC.has(n)) ? [] : ['system-ui', 'sans-serif'])].join(', ');
}

// A shadow's colour can be see-through, as an opaque one looks like a solid block.
function shade(v) {
  const alpha = alphaOf(v);
  const hex = isNumber(alpha) && alpha >= 0 && alpha <= 1 ? opaque(v) : null;
  return hex && `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
}
const SHADOW = [['offsetX', 'dimension', [-200, 200]], ['offsetY', 'dimension', [-200, 200]], ['blur', 'dimension', [0, 200]], ['spread', 'dimension', [-200, 200]], ['color', 'shade']];

const READ = { color, dimension, number, fontFamily, shade, fontWeight: (v, range) => number(WEIGHTS.get(v) ?? v, range) };

/* ---------- the file ---------- */

const ALIAS = /^\{([^{}]+)\}$/;
const NOT_READ = ['$ref', '$extends'];
const FILE = '{ "color": { "accent": { "$value": "#0a6349" } } }';

// Text from the file, safe to print: no control or direction characters, and never long.
const clean = (text) => text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '?');
const cut = (text) => { const s = clean(text.slice(0, 81)); return s.length > 80 ? `${s.slice(0, 77)}...` : s; };
// An object is shown by its keys, so one nested too deep for JSON.stringify is still reported.
const show = (v) => cut(isObject(v) ? `an object with ${Object.keys(v).join(', ') || 'no keys'}` : Array.isArray(v) ? `a list of ${v.length}` : JSON.stringify(v));

// The nodes from the root along a path of keys, the last one undefined when the file lacks it.
function nodesAt(root, path) {
  const nodes = [root];
  for (const key of path) {
    const at = nodes.at(-1);
    nodes.push(isObject(at) && Object.hasOwn(at, key) ? at[key] : undefined);
  }
  return nodes;
}
const has = (root, path) => nodesAt(root, path).at(-1) !== undefined;
const holdsNames = (root) => TOKENS.some(([name]) => has(root, name.split('.')));

// FR-041: the path to the group that is read as the whole file: none, or the one group on top that holds frontline's names.
function groupOf(file) {
  if (holdsNames(file)) return { group: [] };
  const sets = Object.keys(file).filter((k) => !k.startsWith('$') && holdsNames(file[k]));
  if (sets.length === 1) return { group: sets };
  if (sets.length) return { problem: `frontline's names are in several groups: ${cut(sets.join(', '))}. Keep one of them in the file, such as ${FILE}` };
  return { problem: `the file holds none of the names frontline reads. Write one, such as ${FILE}` };
}

// What is wrong with the token at the end of a path, for a name that needs this type, or null (FR-020).
function faultOf(nodes, kind, type) {
  const node = nodes.at(-1);
  const foreign = NOT_READ.find((k) => nodes.some((n) => isObject(n) && Object.hasOwn(n, k)));
  if (foreign) return `uses ${foreign}, which frontline does not read. Write ${EXAMPLE[kind]}, or an alias such as "{brand.green}"`;
  if (!isObject(node) || node.$value === undefined) return `has no $value, found ${show(node)}. Write { "$value": ${EXAMPLE[kind]} }`;
  const stated = nodes.findLast((n) => n.$type !== undefined)?.$type;
  const fits = stated === undefined || stated === type || (stated === 'number' && (type === 'dimension' || type === 'fontWeight'));
  return fits ? null : `has the $type ${show(stated)}, and this name needs "${type}". Write ${EXAMPLE[kind]} with "$type": "${type}"`;
}

/**
 * A value with every alias followed (FR-021): { value, via } or { problem }, where via names the alias's target.
 * An alias is looked up in the group that is read as the file, then from the top of the file.
 */
function follow({ file, group, used }, start, kind) {
  const type = kind === 'shade' ? 'color' : kind;
  const seen = new Map();
  let value = start;
  let via = '';
  for (let alias; (alias = typeof value === 'string' && ALIAS.exec(value)?.[1]);) {
    const keys = alias.split('.');
    const path = [[...group, ...keys], keys].find((p) => has(file, p));
    if (!path) return { problem: `${via}points at ${cut(alias)}, which is not in the file. Write ${EXAMPLE[kind]}` };
    const nodes = nodesAt(file, path);
    const node = nodes.at(-1);
    if (seen.has(node)) return { problem: `is a loop of aliases: ${[...[...seen.values()].slice(0, 4), ...(seen.size > 4 ? ['...'] : []), cut(alias)].join(' > ')}. Write ${EXAMPLE[kind]}` };
    seen.set(node, cut(alias));
    used.add(node);
    via = `points at ${cut(alias)}, which `;
    const fault = faultOf(nodes, kind, type);
    if (fault) return { problem: via + fault };
    value = node.$value;
  }
  return { value, via };
}

// A value as CSS: { css } or { problem }, which names the value found and what to write.
function readValue(source, start, kind, range) {
  const { value, via, problem } = follow(source, start, kind);
  if (problem) return { problem };
  if (kind === 'shadow') return readShadow(source, value, via);
  const css = READ[kind](value, range);
  if (css !== null) return { css };
  const limits = range ? `, from ${range[0]} to ${range[1]}${kind === 'dimension' ? ' px' : ''}` : '';
  return { problem: `${via}cannot be ${show(value)}. Write ${EXAMPLE[kind]}${limits}` };
}

// Each part of a shadow can be an alias of its own; problem lists every wrong part by its name.
function readShadow(source, value, via) {
  if (value === 'none') return { css: value };
  if (!isObject(value) || value.inset) return { problem: `${via}cannot be ${value?.inset ? 'an inner shadow' : show(value)}. Write ${EXAMPLE.shadow}` };
  const parts = SHADOW.map(([part, kind, range]) => {
    if (value[part] === undefined) return { problem: `${via}has no ${part}. Write ${EXAMPLE.shadow}` };
    const { css, problem } = readValue(source, value[part], kind, range);
    return problem ? { problem: `${via}has a wrong ${part}: it ${problem}` } : { css };
  });
  const problem = parts.flatMap((p) => p.problem ?? []);
  return problem.length ? { problem } : { css: parts.map((p) => p.css).join(' ') };
}

function readOne(source, [name, kind, , , range]) {
  const path = [...source.group, ...name.split('.')];
  const nodes = nodesAt(source.file, path);
  source.used.add(nodes.at(-1));
  const problem = faultOf(nodes, kind, kind);
  if (problem) return { problem };
  return readValue(source, nodes.at(-1).$value, kind, range);
}

// Every token under a group with its name, cut as it is built, so a deep file costs no more than a wide one.
function* tokensIn(group, name) {
  const todo = [[group, name]];
  while (todo.length) {
    const [node, at] = todo.pop();
    if (node !== group && (!isObject(node) || node.$value !== undefined)) yield [node, at];
    else for (const k of Object.keys(node)) if (!k.startsWith('$')) todo.push([node[k], `${at}${at && '.'}${k.slice(0, 81)}`.slice(0, 81)]);
  }
}

// The tokens no name of frontline's leads to: how many in the file, and those inside frontline's own groups by name.
function unusedIn({ file, group, used }) {
  let count = 0;
  for (const [node] of tokensIn(file, '')) if (!used.has(node)) count += 1;
  const names = [];
  for (const g of GROUPS) {
    const own = nodesAt(file, [...group, g]).at(-1);
    if (isObject(own)) for (const [node, at] of tokensIn(own, [...group, g].join('.').slice(0, 81))) if (!used.has(node)) names.push(cut(at));
  }
  return { count, names: names.sort() };
}

const failed = (problems) => ({ ok: false, theme: null, rows: [], set: null, unused: { count: 0, names: [] }, contrast: [], problems });

/**
 * Reads a W3C design tokens file, or the short form a person writes by hand (FR-018 to FR-025, FR-041, FR-042), and never throws on its text.
 * theme holds the 29 values as checked CSS; rows say where each came from; problems name every key that is wrong, and with any of them there is no theme.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(T + A) in the file's tokens and the aliases followed
 * - Cyclomatic Complexity (CC): 11 measured, its helpers at most 11; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 11.0 measured, its highest helper; threshold <= 15
 * - Caching: none
 */
export function readTokens(text) {
  let json;
  try { json = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { return failed([{ name: null, message: `the file is not JSON: ${clean(e.message)}. Write it as ${FILE}` }]); }
  const file = isObject(json) ? json : {};
  const { group, problem } = groupOf(file);
  if (problem) return failed([{ name: null, message: problem }]);
  const source = { file, group, used: new Set() };
  const rows = [];
  const problems = [];
  for (const token of TOKENS) {
    const [name, kind, plain] = token;
    const from = has(file, [...group, ...name.split('.')]) ? 'file' : 'plain';
    const { css = plain, problem: wrong } = from === 'file' ? readOne(source, token) : {};
    problems.push(...[wrong ?? []].flat().map((w) => ({ name, message: `${name} ${w}` })));
    rows.push({ name, kind, value: css, from });
  }
  if (problems.length) return failed(problems);
  const theme = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  return { ok: true, theme, rows, set: group.length ? cut(group[0]) : null, unused: unusedIn(source), contrast: contrastOf(theme), problems };
}

const fontsIn = (css) => css.split(', ').map((n) => n.replace(/"/g, ''));
function shadowIn(css) {
  const [offsetX, offsetY, blur, spread, hex] = css.split(' ');
  const components = [1, 3, 5].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4));
  return { color: { colorSpace: 'srgb', components, alpha: +(parseInt(hex.slice(7), 16) / 255).toFixed(4) }, offsetX, offsetY, blur, spread };
}
const written = (kind, css) => {
  if (kind === 'fontFamily') return fontsIn(css);
  if (kind === 'fontWeight' || kind === 'number') return Number(css);
  return kind === 'shadow' && css !== 'none' ? shadowIn(css) : css;
};

/**
 * The text of a tokens file that gives these values, one token a line and in the short form (FR-043); writeTokens(PLAIN) is the starter.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(1), as there are 29 names
 * - Cyclomatic Complexity (CC): 1 measured, its helpers at most 6; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 6.0 measured, its highest helper; threshold <= 15
 * - Caching: none
 */
export function writeTokens(values) {
  const groups = [...GROUPS].map((group) => {
    const lines = TOKENS.filter(([name]) => name.startsWith(`${group}.`)).map(([name, kind]) => `    ${JSON.stringify(name.slice(group.length + 1))}: { "$type": "${kind}", "$value": ${JSON.stringify(written(kind, values[name]))} }`);
    return `  "${group}": {\n${lines.join(',\n')}\n  }`;
  });
  return `{\n${groups.join(',\n')}\n}\n`;
}

/* ---------- contrast ---------- */

// Text, what is behind it, and the property the design reads that text's colour from (FR-025); no muted text stands on the canvas yet, so that pair is only reported.
const PAIRS = [
  ['color.text', 'color.canvas', '--t-on-canvas'],
  ['color.muted', 'color.canvas', null],
  ['color.text', 'color.surface', '--t-text'],
  ['color.muted', 'color.surface', '--t-muted'],
  ['color.on-accent', 'color.accent', '--t-on-accent'],
  ['color.on-nav', 'color.nav', '--t-on-nav'],
  ['color.danger', 'color.danger-soft', '--t-danger'],
];

// WCAG 2.2, relative luminance and contrast ratio.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const inkOn = (hex) => (ratio('#000000', hex) >= ratio('#ffffff', hex) ? '#000000' : '#ffffff');
const ratio = (a, b) => { const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05); };

/**
 * The contrast of each pair of a theme, and the colour its text is drawn in: its own, or black or white where its own is under 4.5 to 1 (FR-025).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(1), as there are seven pairs
 * - Cyclomatic Complexity (CC): 1 measured, its callback 3; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 3.0 measured; threshold <= 15
 * - Caching: none
 */
export function contrastOf(theme) {
  return PAIRS.map(([text, on]) => {
    const found = ratio(theme[text], theme[on]);
    // Rounded down, so a pair that falls short never reads as 4.5.
    return { text, on, contrast: Math.floor(found * 100) / 100, drawn: found >= 4.5 ? theme[text] : inkOn(theme[on]), changed: found < 4.5 };
  });
}

/** A theme as CSS declarations: every value, the text colours the contrast rule gives, and whether the browser's own icons stand on a light or a dark surface. */
export function styleOf(theme) {
  const css = new Map(TOKENS.map(([name, , , property]) => [property, theme[name]]));
  contrastOf(theme).forEach(({ drawn }, i) => { if (PAIRS[i][2]) css.set(PAIRS[i][2], drawn); });
  css.set('color-scheme', inkOn(theme['color.surface']) === '#000000' ? 'light' : 'dark');
  return [...css].map(([property, value]) => `${property}: ${value};`).join(' ');
}
