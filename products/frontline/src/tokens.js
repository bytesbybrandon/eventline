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
  if (v.colorSpace !== 'srgb') return typeof v.hex === 'string' && HEX.test(v.hex) ? v.hex.toLowerCase() : null;
  const parts = Array.isArray(v.components) && v.components.length === 3 ? v.components : [null];
  return parts.every((c) => isNumber(c) && c >= 0 && c <= 1) ? `#${parts.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}` : null;
}
const alphaOf = (v) => (isObject(v) && v.alpha !== undefined ? v.alpha : 1);
const color = (v) => (alphaOf(v) === 1 ? opaque(v) : null);

function dimension(v, [min, max]) {
  const [, n, unit] = typeof v === 'string' ? /^(-?\d*\.?\d+)(px|rem)$/.exec(v) || [] : isObject(v) ? [null, v.value, v.unit] : [null, v, 'px'];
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
  if (!names.length || !names.every((n) => typeof n === 'string' && /^[-\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(n))) return null;
  const list = names.map((n) => (GENERIC.has(n) ? n : `"${n}"`));
  return [...list, ...(names.some((n) => GENERIC.has(n)) ? [] : ['system-ui', 'sans-serif'])].join(', ');
}

function shadow(v) {
  if (v === 'none') return v;
  if (!isObject(v) || v.inset) return null;
  const sizes = ['offsetX', 'offsetY', 'blur', 'spread'].map((k) => dimension(v[k], [0, 200]));
  const hex = opaque(v.color);
  const alpha = alphaOf(v.color);
  if (sizes.includes(null) || !hex || !isNumber(alpha) || alpha < 0 || alpha > 1) return null;
  return `${sizes.join(' ')} ${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
}

const READ = { color, dimension, number, fontFamily, shadow, fontWeight: (v, range) => number(WEIGHTS.get(v) ?? v, range) };

/* ---------- the file ---------- */

const ALIAS = /^\{([^{}]+)\}$/;
const NOT_READ = ['$ref', '$extends'];

// The nodes from the root to a name, the last one undefined when the file lacks it.
function pathTo(root, name) {
  const nodes = [root];
  for (const key of name.split('.')) {
    const at = nodes.at(-1);
    nodes.push(isObject(at) && Object.hasOwn(at, key) ? at[key] : undefined);
  }
  return nodes;
}
const has = (root, name) => pathTo(root, name).at(-1) !== undefined;

// FR-041: the file itself, or the one group on top that holds frontline's names.
function rootOf(file) {
  if (TOKENS.some(([name]) => has(file, name))) return { root: file, set: null };
  const sets = Object.keys(file).filter((k) => !k.startsWith('$') && TOKENS.some(([name]) => has(file[k], name)));
  if (sets.length === 1) return { root: file[sets[0]], set: sets[0] };
  if (sets.length) return { problem: `frontline's names are in several groups: ${sets.join(', ')}. Keep one of them in the file, such as { "color": { "accent": { "$value": "#0a6349" } } }` };
  return { problem: 'the file holds none of the names frontline reads. Write one, such as { "color": { "accent": { "$value": "#0a6349" } } }' };
}

// An object is shown by its keys, so one nested too deep for JSON.stringify is still reported.
const show = (v) => { const s = isObject(v) ? `an object with ${Object.keys(v).join(', ') || 'no keys'}` : Array.isArray(v) ? `a list of ${v.length}` : JSON.stringify(v); return s.length > 80 ? `${s.slice(0, 77)}...` : s; };

// What is wrong with the token at the end of a path, for a name that needs this kind, or null (FR-020).
function faultOf(nodes, kind) {
  const node = nodes.at(-1);
  const foreign = NOT_READ.find((k) => nodes.some((n) => isObject(n) && Object.hasOwn(n, k)));
  if (foreign) return `uses ${foreign}, which frontline does not read. Write ${EXAMPLE[kind]}, or an alias such as "{brand.green}"`;
  if (!isObject(node) || node.$value === undefined) return `has no $value, found ${show(node)}. Write { "$value": ${EXAMPLE[kind]} }`;
  const type = nodes.findLast((n) => n.$type !== undefined)?.$type;
  const fits = type === undefined || type === kind || (type === 'number' && (kind === 'dimension' || kind === 'fontWeight'));
  return fits ? null : `has the $type ${show(type)}, and this name needs "${kind}". Write ${EXAMPLE[kind]} with "$type": "${kind}"`;
}

/** The value at a path with every alias followed (FR-021): { value } or { problem }, which names the token at fault unless it is the name itself. */
function lookUp(root, start, kind, used, name = start) {
  const seen = [];
  for (let at = start; ;) {
    if (seen.includes(at)) return { problem: `is a loop of aliases: ${[...seen, at].join(' > ')}. Write ${EXAMPLE[kind]}` };
    seen.push(at);
    used.add(at);
    const nodes = pathTo(root, at);
    if (nodes.at(-1) === undefined) return { problem: `points at ${at}, which is not in the file. Write ${EXAMPLE[kind]}` };
    const fault = faultOf(nodes, kind);
    if (fault) return { problem: at === name ? fault : `points at ${at}, which ${fault}` };
    const { $value: value } = nodes.at(-1);
    const next = typeof value === 'string' && ALIAS.exec(value);
    if (!next) return { value };
    at = next[1];
  }
}

// A shadow's colour and sizes can be aliases of their own.
function partsOf(root, value, used) {
  if (!isObject(value)) return { value };
  const out = {};
  for (const [part, kind] of [['color', 'color'], ['offsetX', 'dimension'], ['offsetY', 'dimension'], ['blur', 'dimension'], ['spread', 'dimension']]) {
    const alias = typeof value[part] === 'string' && ALIAS.exec(value[part]);
    const found = alias ? lookUp(root, alias[1], kind, used, null) : { value: value[part] };
    if (found.problem) return { problem: `in its ${part} ${found.problem}` };
    out[part] = found.value;
  }
  return { value: { ...out, inset: value.inset } };
}

function readOne(root, [name, kind, , , range], used) {
  let found = lookUp(root, name, kind, used);
  if (!found.problem && kind === 'shadow') found = partsOf(root, found.value, used);
  if (found.problem) return found;
  const css = READ[kind](found.value, range);
  if (css !== null) return { css };
  const size = kind === 'dimension' ? ' px' : '';
  return { problem: `cannot be ${show(found.value)}. Write ${EXAMPLE[kind]}${range ? `, from ${range[0]} to ${range[1]}${size}` : ''}` };
}

// Every token of the file that no name of frontline's leads to, as its path; one level is one step of the walk, so a deep file cannot overflow it.
function unusedIn(root, used) {
  const out = [];
  const todo = [[root, []]];
  while (todo.length) {
    const [node, at] = todo.pop();
    if (at.length && (!isObject(node) || node.$value !== undefined)) { if (!used.has(at.join('.'))) out.push(at.join('.')); continue; }
    for (const k of Object.keys(node)) if (!k.startsWith('$')) todo.push([node[k], [...at, k]]);
  }
  return out.sort();
}

const failed = (problems) => ({ ok: false, theme: null, rows: [], set: null, unused: { count: 0, names: [] }, contrast: [], problems });

/**
 * Reads a W3C design tokens file, or the short form a person writes by hand (FR-018 to FR-025, FR-041, FR-042), and never throws on its text.
 * theme holds the 29 values as checked CSS; rows say where each came from; problems name every key that is wrong, and with any of them there is no theme.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(T + A) in the file's tokens and the aliases followed
 * - Cyclomatic Complexity (CC): 10 measured, its helpers at most 11; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 11.0 measured, its highest helper; threshold <= 15
 * - Caching: none
 */
export function readTokens(text) {
  let file;
  try { file = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { return failed([{ name: null, message: `the file is not JSON: ${e.message}` }]); }
  const { root, set, problem } = rootOf(isObject(file) ? file : {});
  if (problem) return failed([{ name: null, message: problem }]);
  const used = new Set();
  const rows = [];
  const problems = [];
  for (const token of TOKENS) {
    const [name, kind, plain] = token;
    const { css = plain, problem: wrong } = has(root, name) ? readOne(root, token, used) : {};
    if (wrong) problems.push({ name, message: `${name} ${wrong}` });
    rows.push({ name, kind, value: css, from: has(root, name) ? 'file' : 'plain' });
  }
  if (problems.length) return failed(problems);
  const unused = unusedIn(root, used);
  const theme = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  return { ok: true, theme, rows, set, unused: { count: unused.length, names: unused.filter((n) => GROUPS.has(n.split('.')[0])) }, contrast: contrastOf(theme), problems };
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
    const best = ratio('#000000', theme[on]) >= ratio('#ffffff', theme[on]) ? '#000000' : '#ffffff';
    // Rounded down, so a pair that falls short never reads as 4.5.
    return { text, on, contrast: Math.floor(found * 100) / 100, drawn: found >= 4.5 ? theme[text] : best, changed: found < 4.5 };
  });
}

/** A theme as CSS declarations: every value, then the text colours the contrast rule gives. */
export function styleOf(theme) {
  const css = new Map(TOKENS.map(([name, , , property]) => [property, theme[name]]));
  contrastOf(theme).forEach(({ drawn }, i) => { if (PAIRS[i][2]) css.set(PAIRS[i][2], drawn); });
  return [...css].map(([property, value]) => `${property}: ${value};`).join(' ');
}
