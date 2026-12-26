// The front namespace (contract 2.3, spec 080 FR-027 to FR-034): what the screens say and how they are laid out as annotations, and the five coverage checks as rules.
import kernel from '@productline/kernel';
import { ANNOTATIONS } from './annotations.js';
import { coverage } from './coverage.js';

const QUOTED = '"((?:[^"\\\\]|\\\\.)*)"';
const PAIR = `([A-Z][A-Z0-9_]*)\\s*=\\s*${QUOTED}`;
const MESSAGE = new RegExp(`^\\s*${PAIR}(?:\\s*,\\s*${PAIR})*\\s*$`);
const PAIRS = new RegExp(PAIR, 'g');
const TEXT = new RegExp(`^\\s*${QUOTED}\\s*$`);
const NAMES = /^\s*\w+(?:\s*,\s*\w+)*\s*$/;
const unquote = (s) => s.replace(/\\(.)/g, '$1');

// Each parser reports through ctx and return undefined for a malformed value, so the kernel records a finding and no fact; none throws.
function message(raw, ctx) {
  const text = String(raw ?? '');
  if (!MESSAGE.test(text)) return ctx.report({ message: 'Expected @front.message(CODE="text", ...)' });
  return Object.fromEntries([...text.matchAll(PAIRS)].map(([, code, words]) => [code, unquote(words)]));
}

const quoted = (form) => (raw, ctx) => {
  const m = TEXT.exec(String(raw ?? ''));
  return m ? unquote(m[1]) : ctx.report({ message: `Expected ${form}` });
};

const bare = (form) => (raw, ctx) => (raw === null ? true : ctx.report({ message: `Expected ${form} with no value` }));

const session = (raw, ctx) => (NAMES.test(String(raw ?? '')) ? raw.split(',').map((name) => name.trim()) : ctx.report({ message: 'Expected @front.session(parameter, ...)' }));

const PARSERS = { message, session, empty: quoted('@front.empty("text")'), opens: quoted('@front.opens("ScreenName")'), cards: bare('@front.cards'), aside: bare('@front.aside') };

export const RULES = [
  ['unoffered-command', 'A command a person starts that no screen offers', 'A person can only start a command from a screen.', 'Add @trigger(type=ui, name="...") to the command, or copy the line its suggested screen shows.'],
  ['unshown-read-model', 'A read model meant for people that no screen shows', 'A read model a person reads needs a screen; one that only code reads should say so.', 'Add @trigger(type=ui, name="...") to show it, @query to say how it is read, or @projection if no person reads it.'],
  ['unmessaged-refusal', 'A refusal code with no message', 'A person who is refused should be told why in words, not a code.', 'Add @front.message(CODE="text") to the command.'],
  ['list-without-empty', 'A list with no empty state', 'A list or page shown to a person needs words for when it has no rows.', 'Add @front.empty("text") to the read model.'],
  ['stale-front-fact', 'A screen element that names something the model no longer has', 'A front fact keyed by a name the model dropped is never shown.', 'Rename or remove the front fact so it names a code, screen or parameter the model has.'],
];

/**
 * The front extension. capture, when given, receives the overlay check() built for this call, so the engine reads @front only through check().
 * file names the model in finding messages. The first rule's check reports all five rules' findings; the kernel lets one check report several rules of its namespace.
 */
export function frontExtension(capture, { file } = {}) {
  const all = (view) => {
    const overlay = view.overlay('front');
    if (capture) capture(overlay);
    return coverage(view.model, overlay, { file }).flatMap((item) => item.findings.map((f) => ({ ...f, rule: item.id })));
  };
  return kernel.defineExtension({
    namespace: 'front',
    version: '0.0.1',
    annotations: Object.fromEntries(ANNOTATIONS.map(({ name, on }) => [name, { on, parse: PARSERS[name] }])),
    rules: RULES.map(([id, title, why, fix], i) => ({ id, tier: 'extension', severity: 'info', category: 'coverage', title, why, fix, check: i === 0 ? all : () => [] })),
  });
}

export const FRONT = frontExtension();
export const RULE_IDS = RULES.map(([id]) => id);
