/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */
(function () {
'use strict';
var defs = [
function (module, exports, __r) {
'use strict';

const { parse, ParseError } = __r(1);
const { check, RULES } = __r(3);
const { render, KINDS } = __r(13);
const { linkMap } = __r(6);
const { KEYWORDS, SERVICE_KINDS, declarationPattern } = __r(11);
const { responseOf } = __r(2);

module.exports = { parse, ParseError, check, RULES, render, linkMap, KINDS, KEYWORDS, SERVICE_KINDS, declarationPattern, responseOf };

},
function (module, exports, __r) {
'use strict';


const Model = __r(2);

class ParseError extends Error {
  constructor(msg, line) {
    super(`${msg} (line ${line})`);
    this.line = line;
  }
}

const IDENT = /[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y;

class Scanner {
  constructor(src, lineOffset = 0) {
    this.s = src;
    this.i = 0;
    this.lineOffset = lineOffset;
    this.declared = new Map();
    this.starts = [0];
    for (let k = 0; k < src.length; k++) if (src.charCodeAt(k) === 10) this.starts.push(k + 1);
  }

  lineAt(at = this.i) {
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= at) lo = mid; else hi = mid - 1;
    }
    return lo + 1 + this.lineOffset;
  }

  endLine() {
    const text = (k) => this.s.slice(this.starts[k], k + 1 < this.starts.length ? this.starts[k + 1] - 1 : this.s.length).trim();
    let k = this.lineAt() - 1 - this.lineOffset;
    if (this.s.slice(this.starts[k], this.i).trim() === '') k--;
    while (k > 0 && (text(k) === '' || text(k).startsWith('//'))) k--;
    return k + 1 + this.lineOffset;
  }

  fail(msg, at = this.i) {
    const rest = this.s.slice(at).split('\n')[0].trim().slice(0, 40);
    throw new ParseError(rest ? `${msg}, found "${rest}"` : `${msg}, found end of input`, this.lineAt(at));
  }

  ws() {
    for (;;) {
      while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
      if (this.s.startsWith('//', this.i)) {
        while (this.i < this.s.length && this.s[this.i] !== '\n') this.i++;
      } else {
        return;
      }
    }
  }

  get eof() { this.ws(); return this.i >= this.s.length; }

  peek(str) { this.ws(); return this.s.startsWith(str, this.i); }

  keywordBracket(word) {
    this.ws();
    if (!this.s.startsWith(word, this.i) || /[\w-]/.test(this.s[this.i + word.length] || '')) return false;
    let j = this.i + word.length;
    while (/\s/.test(this.s[j] || '')) j++;
    return this.s[j] === '[';
  }

  eat(str) {
    if (this.peek(str)) { this.i += str.length; return true; }
    return false;
  }

  expect(str, what) {
    if (!this.eat(str)) this.fail(`Expected ${what || `"${str}"`}`);
  }

  tryIdent() {
    this.ws();
    IDENT.lastIndex = this.i;
    const m = IDENT.exec(this.s);
    if (!m) return null;
    this.i += m[0].length;
    return m[0];
  }

  ident(what = 'a name') {
    const id = this.tryIdent();
    if (id === null) this.fail(`Expected ${what}`);
    return id;
  }

  balanced() {
    this.ws();
    const open = this.s[this.i];
    const close = { '(': ')', '{': '}', '[': ']' }[open];
    if (!close) this.fail('Expected "(", "{" or "["');
    const start = this.i;
    this.i++;
    let depth = 1;
    let out = '';
    while (this.i < this.s.length) {
      const ch = this.s[this.i];
      if (ch === '"') {
        let j = this.i + 1;
        while (j < this.s.length && this.s[j] !== '"') j += this.s[j] === '\\' ? 2 : 1;
        out += this.s.slice(this.i, j + 1);
        this.i = j + 1;
        continue;
      }
      if (this.s.startsWith('//', this.i) && (this.i === 0 || /[\s({[,]/.test(this.s[this.i - 1]))) {
        while (this.i < this.s.length && this.s[this.i] !== '\n') this.i++;
        continue;
      }
      if (ch === '(' || ch === '{' || ch === '[') depth++;
      else if (ch === ')' || ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) { this.i++; return out; }
      }
      out += ch;
      this.i++;
    }
    this.fail(`Unclosed "${open}"`, start);
  }
}

function splitTop(text, sep = ',') {
  const parts = [];
  let depth = 0;
  let cur = '';
  let inStr = false;
  let esc = false;
  for (const ch of text) {
    if (inStr && esc) { esc = false; cur += ch; continue; }
    if (inStr && ch === '\\') { esc = true; cur += ch; continue; }
    if (ch === '"') inStr = !inStr;
    if (!inStr) {
      if (ch === '(' || ch === '{' || ch === '[') depth++;
      else if (ch === ')' || ch === '}' || ch === ']') depth--;
      else if (ch === sep && depth === 0) { parts.push(cur.trim()); cur = ''; continue; }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.filter(Boolean);
}

const squash = (s) => s.replace(/\s+/g, ' ').trim();
const unquote = (s) => {
  const t = s.trim();
  if (!(t.length > 1 && t.startsWith('"') && t.endsWith('"'))) return t;
  return t.slice(1, -1).replace(/\\(["\\n])/g, (_, c) => (c === 'n' ? '\n' : c));
};

function parseKeyValues(text) {
  const out = {};
  const positional = [];
  for (const part of splitTop(text)) {
    const eq = part.indexOf('=');
    if (eq > 0 && /^[A-Za-z_][\w-]*$/.test(part.slice(0, eq).trim())) out[part.slice(0, eq).trim()] = unquote(part.slice(eq + 1));
    else positional.push(unquote(part));
  }
  if (positional.length) out._ = positional;
  return out;
}

function parseAnnotations(sc) {
  const out = {};
  const put = (name, value) => { out[name] = name in out ? [].concat(out[name], value) : value; };
  while (sc.peek('@')) {
    sc.i++;
    const name = sc.ident('an annotation name');
    if (sc.s[sc.i] === '(') {
      const raw = sc.balanced();
      put(name, Object.defineProperty(parseKeyValues(raw), 'raw', { value: raw }));
    }
    else if (sc.s[sc.i] === '<') {
      const end = sc.s.indexOf('>', sc.i);
      if (end < 0) sc.fail('Unclosed "<"');
      put(name, sc.s.slice(sc.i + 1, end).trim());
      sc.i = end + 1;
    } else put(name, true);
  }
  return out;
}

function notesFrom(ann) {
  return [].concat(ann.note || []).map((n) => (n && n._ ? n._[0] : '')).filter(Boolean);
}

function sourceFrom(ann) {
  const s = [].concat(ann.source || [])[0];
  return s && typeof s === 'object' ? { system: s.system || null, version: s.version || null } : null;
}

function queryFrom(ann) {
  const q = [].concat(ann.query || [])[0];
  return q && typeof q === 'object' ? { returns: q.returns || null, spec: q.spec || null } : null;
}

function triggersFrom(ann) {
  return [].concat(ann.trigger || []).map((t) => {
    const v = t && typeof t === 'object' ? t : {};
    return { type: v.type || null, name: v.name || (v._ && v._[0]) || null, part: v.part || null, route: v.route || null };
  });
}

function parseParams(text) {
  return splitTop(text).map((p) => {
    const m = p.match(/^([A-Za-z_][\w-]*)(\?)?\s*(?::\s*(.+))?$/);
    return m ? { name: m[1], optional: !!m[2], type: m[3] ? squash(m[3]) : null } : { name: p, optional: false, type: null };
  });
}
const paramNames = (defs) => defs.map((d) => d.name + (d.optional ? '?' : ''));

function parseFields(inner) {
  return splitTop(inner).map((p) => {
    const colon = p.indexOf(':');
    return colon > 0 ? { name: p.slice(0, colon).trim(), expr: squash(p.slice(colon + 1)) } : { name: p };
  });
}

function readTagQueries(fact, line, queries) {
  if (!fact.args.includes('#')) return;
  const parts = splitTop(fact.args);
  const isTag = (p) => p.startsWith('#');
  if (!parts.some(isTag)) return;
  const bad = (msg) => { throw new ParseError(msg, line); };
  if (!queries) bad(`"${fact.name}" queries a tag; tags are queried only in a command's on [...]`);
  const seen = new Set();
  fact.tags = parts.filter(isTag).map((p) => {
    const colon = p.indexOf(':');
    if (colon < 0) bad(`Tag query ${p} has no value; write ${p}: value`);
    return tagEntry(p.slice(1, colon).trimEnd(), squash(p.slice(colon + 1)), seen, (n) => `Tag ${n} is queried twice in "${fact.name}"; a tag is queried once per fact`, bad);
  });
  fact.args = parts.filter((p) => !isTag(p)).join(', ');
}

function parseFact(text, line, queries) {
  const sc = new Scanner(text, line - 1);
  const name = sc.ident('an event or read model name');
  const wildcard = sc.s[sc.i] === '*';
  if (wildcard) sc.i++;
  const args = sc.s[sc.i] === '(' ? squash(sc.balanced()) : '';
  const ann = parseAnnotations(sc);
  const fact = { name, wildcard, args };
  readTagQueries(fact, line, queries);
  const fresh = ann.fresh || (ann.eventual && 'eventual') || (ann.strong && 'strong') || null;
  if (fresh) fact.freshness = fresh === true ? null : fresh;
  if (ann.optional) fact.optional = true;
  if (sc.eat('as')) fact.alias = sc.ident('an alias');
  if (!sc.eof) sc.fail('Unexpected text in fact');
  return fact;
}

function parseFactList(inner, line, queries) {
  return splitTop(inner).map((p) => parseFact(p, line, queries));
}

function parseEmissions(sc) {
  sc.expect('[', '"["');
  const emits = [];
  while (!sc.peek(']')) {
    const event = sc.ident('an event name');
    const em = { event, fields: [] };
    if (sc.peek('{')) {
      em.payload = squash(sc.balanced());
      em.fields = parseFields(em.payload);
    }
    const ann = parseAnnotations(sc);
    if (Object.keys(ann).length) em.annotations = ann;
    emits.push(em);
    if (!sc.eat(',')) break;
  }
  sc.expect(']', '"]" to close the event list');
  return emits;
}

const atGuard = (sc) => sc.peek('--[') || sc.peek('-[');

function parseGuard(sc) {
  const long = sc.peek('--[');
  sc.expect(long ? '--[' : '-[', '"--[" or "-["');
  sc.i--;
  const guard = squash(sc.balanced());
  if (!sc.eat(long ? '-->' : '->')) throw new ParseError(`A guard opens and closes with the same arrow: --[guard]--> or -[guard]-> (this one opened with "${long ? '--[' : '-['}")`, sc.lineAt());
  return guard;
}

const ALWAYS_WORD = /(^|[^\w-])always(?![\w-])/;

function parseAlways(sc, cmd, rej, line) {
  if (cmd.always) throw new ParseError(`Command "${cmd.name}" has a second always edge; a command has at most one`, line);
  if (rej) throw new ParseError('An always edge records events and cannot refuse; write the refusal as its own --[guard]--> reject CODE branch', line);
  const emits = parseEmissions(sc);
  if (!emits.length) throw new ParseError('An always edge needs at least one event: --[always]--> [event-name { id }]', line);
  return { emits, line };
}

function parseSystem(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('a system name');
  const body = sc.balanced();
  const sys = { name, externals: [], slo: [], regions: [], dataClassification: [], constraints: [], attrs: {}, line };
  for (const raw of body.split('\n')) {
    const m = raw.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const [, key, val] = m;
    if (key === 'external') {
      sys.externals = splitTop(val).map((p) => {
        const e = p.match(/^([\w-]+)\s*(?:\((.*)\))?$/);
        return e ? { name: e[1], role: e[2] ? e[2].trim() : '' } : { name: p, role: '' };
      });
    } else if (key === 'slo') sys.slo = splitTop(val);
    else if (key === 'region') sys.regions = splitTop(val);
    else if (key === 'data-classification') sys.dataClassification = splitTop(val);
    else if (key === 'constraint') sys.constraints.push(val);
    else sys.attrs[key] = val;
  }
  if (model.system) throw new ParseError('Only one system block is allowed', line);
  model.system = sys;
}

function parseActor(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('an actor name');
  const attributes = {};
  for (const part of sc.peek('{') ? splitTop(sc.balanced()) : []) {
    const colon = part.indexOf(':');
    if (colon > 0) attributes[part.slice(0, colon).trim()] = part.slice(colon + 1).trim();
    else attributes[part] = true;
  }
  model.actors.push({ name, attributes, line });
}

function parseService(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('a service name');
  const attributes = {};
  for (const part of sc.peek('{') ? splitTop(sc.balanced()) : []) {
    const colon = part.indexOf(':');
    if (colon > 0) attributes[part.slice(0, colon).trim()] = part.slice(colon + 1).trim();
    else attributes[part] = true;
  }
  model.services.push({ name, attributes, line });
}

function parseBoundary(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('a boundary name');
  const params = splitTop(sc.balanced());
  model.boundaries.push({ name, params, annotations: parseAnnotations(sc), line });
}

function parseView(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('a read model name');
  const paramDefs = parseParams(sc.balanced());
  sc.expect('=', '"=" after the read model name');
  const sources = parseFactList(sc.balanced(), line);
  sc.expect('=>', '"=>" before the read model shape');
  const shape = parseFields(sc.balanced());
  const annotations = parseAnnotations(sc);
  const update = updateFrom(annotations, line);
  const awaits = awaitsFrom(annotations, line);
  const view = { name, params: paramNames(paramDefs), paramDefs, sources, shape, annotations, notes: notesFrom(annotations), triggers: triggersFrom(annotations), query: queryFrom(annotations), ...awaits, scenarios: [], line, endLine: 0 };
  view.endLine = sc.endLine();
  Object.assign(view, update);
  model.views.push(view);
  sc.last = view;
}

function parseCommand(sc, model, actor, line) {
  const name = sc.ident('a command name');
  const paramDefs = parseParams(sc.balanced());
  const cmd = { actor, name, params: paramNames(paramDefs), paramDefs, boundary: null, on: [], from: [], branches: [], always: null, annotations: {}, notes: [], scenarios: [], line, endLine: 0 };
  sc.ws();
  const inClause = /^in\s+([A-Za-z_][\w-]*)\s*\(/.exec(sc.s.slice(sc.i, sc.i + 120));
  if (inClause) {
    sc.i += inClause[0].length - 1;
    cmd.boundary = { name: inClause[1], args: squash(sc.balanced()) };
  }
  cmd.annotations = parseAnnotations(sc);
  cmd.notes = notesFrom(cmd.annotations);
  cmd.triggers = triggersFrom(cmd.annotations);
  cmd.source = sourceFrom(cmd.annotations);
  Object.assign(cmd, appendFrom(cmd.annotations, line), conflictFrom(cmd.annotations, line), returnsFrom(cmd.annotations, line), positionFrom(cmd.annotations, line));
  for (;;) {
    if (sc.keywordBracket('on')) {
      sc.i += 2;
      cmd.on.push(...parseFactList(sc.balanced(), line, true));
    } else if (sc.keywordBracket('from')) {
      sc.i += 4;
      cmd.from.push(...parseFactList(sc.balanced(), line));
    } else break;
  }
  while (atGuard(sc)) {
    const bline = sc.lineAt();
    const guard = parseGuard(sc);
    let emits = [];
    let reject = null;
    sc.ws();
    const rej = /^reject\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(sc.s.slice(sc.i, sc.i + 80));
    if (guard === 'always') { cmd.always = parseAlways(sc, cmd, rej, bline); continue; }
    if (ALWAYS_WORD.test(guard)) throw new ParseError('always stands alone in its guard: --[always]--> [events]', bline);
    if (rej) { sc.i += rej[0].length; reject = rej[1]; } else emits = parseEmissions(sc);
    cmd.branches.push({ guard: guard === 'default' ? null : guard, default: guard === 'default', emits, reject, line: bline });
  }
  if (!cmd.branches.length && cmd.always) throw new ParseError(`Command "${name}" has only an always edge; always events accompany an outcome, so add at least one --[guard]--> branch`, line);
  if (!cmd.branches.length) throw new ParseError(`Command "${name}" needs at least one --[guard]--> [events] or --[guard]--> reject CODE branch (or the short form -[guard]->)`, line);
  cmd.endLine = sc.endLine();
  model.commands.push(cmd);
  sc.last = cmd;
}

const APPEND_NAME = /^#?[A-Za-z_][\w-]*$/;

function takeOnce(ann, name, form, line) {
  const v = ann[name];
  delete ann[name];
  if (Array.isArray(v)) throw new ParseError(`${form}; @${name} is written more than once`, line);
  return v;
}

const positional = (v) => (v && typeof v === 'object' && Object.keys(v).join() === '_' ? v._ : null);

function appendFrom(ann, line) {
  const form = 'Write the append condition once as @append(name, ...): #tag, an alias, an event or the boundary';
  const a = takeOnce(ann, 'append', form, line);
  if (a === undefined) return {};
  const names = positional(a);
  if (!names) throw new ParseError(form, line);
  const bad = names.find((n) => !APPEND_NAME.test(n));
  if (bad !== undefined) throw new ParseError(`${form}; "${bad}" is not one`, line);
  return { append: names };
}

function conflictFrom(ann, line) {
  const form = 'Write conflict handling once as @conflict(retry=N), with N a positive whole number, or @conflict(fail)';
  const c = takeOnce(ann, 'conflict', form, line);
  if (c === undefined) return {};
  if (String(positional(c)) === 'fail') return { conflict: { action: 'fail' } };
  const retry = c && typeof c === 'object' && Object.keys(c).join() === 'retry' && /^[1-9]\d*$/.test(c.retry);
  if (retry) return { conflict: { action: 'retry', limit: Number(c.retry) } };
  throw new ParseError(form, line);
}

const RETURNS_FORM = 'Write the response once as @returns(event | Shape { field, ... } from event), alternatives separated by |';
const RETURN_NAME = /^[A-Za-z_][\w-]*$/;
const RETURN_SHAPE = /^([A-Za-z_][\w-]*)\s*\{([^{}]*)\}\s*from\s+([A-Za-z_][\w-]*)$/;

function returnsFrom(ann, line) {
  const r = takeOnce(ann, 'returns', RETURNS_FORM, line);
  if (r === undefined) return {};
  const raw = typeof r === 'object' && typeof r.raw === 'string' ? r.raw : '';
  if (raw.includes('"')) throw new ParseError(`${RETURNS_FORM}; write names without quotes`, line);
  if (splitTop(raw).length > 1) throw new ParseError(`${RETURNS_FORM}; separate alternatives with |, not ,`, line);
  if (/^[^{]*=/.test(raw)) throw new ParseError(`${RETURNS_FORM}; @returns takes no key=value`, line);
  return { returns: raw.split('|').map((alt) => returnsAlternative(alt.trim(), line)) };
}

const POSITION_FORM = 'Write @position once, with no arguments, to return the position of the write';

function positionFrom(ann, line) {
  const p = takeOnce(ann, 'position', POSITION_FORM, line);
  if (p === undefined) return {};
  if (p !== true) throw new ParseError(`${POSITION_FORM}; @position takes no arguments`, line);
  return { position: true };
}

const AWAITS_FORM = 'Write the wait once as @awaits(command, ...), plain command names separated by ,';

const rawOf = (v) => (v && typeof v === 'object' && typeof v.raw === 'string' ? v.raw.trim() : '');

function awaitsFrom(ann, line) {
  const a = takeOnce(ann, 'awaits', AWAITS_FORM, line);
  return a === undefined ? {} : { awaits: awaitsNames(rawOf(a), line) };
}

function awaitsNames(raw, line) {
  if (!raw) throw new ParseError(`${AWAITS_FORM}; name at least one command`, line);
  if (raw.includes('"')) throw new ParseError(`${AWAITS_FORM}; write names without quotes`, line);
  if (raw.includes('=')) throw new ParseError(`${AWAITS_FORM}; @awaits takes no key=value`, line);
  const names = raw.split(',').map((n) => n.trim());
  const bad = names.find((n) => !RETURN_NAME.test(n));
  if (bad !== undefined) throw new ParseError(`${AWAITS_FORM}; ${bad ? `"${bad}" is not a plain name` : 'a name is empty'}`, line);
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) throw new ParseError(`${AWAITS_FORM}; "${twice}" is named twice`, line);
  return names;
}

function returnsAlternative(alt, line) {
  if (!alt) throw new ParseError(`${RETURNS_FORM}; an alternative is empty`, line);
  if (RETURN_NAME.test(alt)) return { event: alt };
  const m = RETURN_SHAPE.exec(alt);
  if (!m) throw new ParseError(`${RETURNS_FORM}; "${alt}" is not one`, line);
  const fields = m[2].split(',').map((f) => f.trim());
  const bad = fields.find((f) => !RETURN_NAME.test(f));
  if (bad !== undefined) throw new ParseError(`${RETURNS_FORM}; shape ${m[1]} has field "${bad}", which is not a plain name`, line);
  const twice = fields.find((f, i) => fields.indexOf(f) !== i);
  if (twice) throw new ParseError(`${RETURNS_FORM}; shape ${m[1]} lists "${twice}" twice`, line);
  return { shape: m[1], fields, event: m[3] };
}

const UPDATE_FORM = 'Write the update mode once as @update(inline) or @update(async)';

function updateFrom(ann, line) {
  const u = takeOnce(ann, 'update', UPDATE_FORM, line);
  if (u === undefined) return {};
  const raw = u && typeof u === 'object' && typeof u.raw === 'string' ? u.raw.trim() : '';
  if (raw !== 'inline' && raw !== 'async') throw new ParseError(UPDATE_FORM, line);
  return { update: raw };
}

function parsePolicy(sc, model, trigger, line) {
  if (trigger.event && sc.peek('{')) { trigger.payload = squash(sc.balanced()); trigger.fields = parseFields(trigger.payload); }
  const annotations = parseAnnotations(sc);
  const policy = { name: null, trigger, annotations, notes: notesFrom(annotations), from: [], rules: [], line, endLine: 0 };
  if (sc.keywordBracket('from')) { sc.i += 4; policy.from = parseFactList(sc.balanced(), line); }
  if (trigger.readModels && !policy.from.length) throw new ParseError('An automation that starts from read models names at least one: from [ReadModel] -> worker -> command()', line);
  const what = trigger.event ? `on "${trigger.event}"` : trigger.readModels ? 'from read models' : `on "${trigger.schedule}"`;
  while (atGuard(sc) || sc.peek('->')) {
    const rline = sc.lineAt();
    const rule = { guard: null, worker: null, command: null, emits: [], line: rline };
    if (atGuard(sc)) rule.guard = parseGuard(sc);
    else sc.expect('->');
    if (rule.guard && ALWAYS_WORD.test(rule.guard)) throw new ParseError('always applies to commands; a policy runs one rule at a time, so list the event in that rule', rline);
    if (rule.guard === 'default') rule.guard = null;
    if (sc.peek('[')) {
      rule.emits = parseEmissions(sc);
    } else {
      rule.worker = sc.ident('a worker name, or "[" to list events');
      sc.expect('->', '"->" after the worker');
      if (sc.peek('[')) rule.emits = parseEmissions(sc);
      else {
        const cname = sc.ident('a command name');
        rule.command = { name: cname, args: squash(sc.balanced()) };
      }
    }
    if (!rule.command && rule.emits.length === 0) throw new ParseError(`Policy ${what} needs a command or at least one event after ->`, rline);
    policy.rules.push(rule);
  }
  if (!policy.rules.length) throw new ParseError(`Policy ${what} needs a rule such as -> worker -> command()`, line);
  policy.endLine = sc.endLine();
  model.policies.push(policy);
}

function parseContext(sc, model) {
  const line = sc.lineAt();
  const name = sc.ident('a context name');
  sc.expect('{', '"{" after the context name');
  const ctx = { name, description: '', role: 'core', publishes: [], attrs: {}, line };
  model.contexts.push(ctx);
  for (;;) {
    sc.ws();
    if (sc.i >= sc.s.length) throw new ParseError(`Unclosed "{" for context ${name}`, line);
    if (sc.eat('}')) { sc.last = null; return; }
    const attr = /^([a-z][a-z-]*)[ \t]*:[ \t]*([^\n]*)/.exec(sc.s.slice(sc.i));
    if (attr) {
      sc.i += attr[0].length;
      const val = attr[2].replace(/(^|\s)\/\/.*$/, '').trim();
      if (attr[1] === 'description') ctx.description = val;
      else if (attr[1] === 'role') ctx.role = val;
      else if (attr[1] === 'publishes') ctx.publishes = splitTop(val);
      else ctx.attrs[attr[1]] = val;
      continue;
    }
    parseStatement(sc, model, name);
  }
}

const STEP_START = /^\s*(given\s*\[|when\s+[A-Za-z_][\w-]*\s*\(|then\s*\[|then\s+reject\s)/;
function parseSteps(raw, firstLine, name) {
  if (!raw.some((l) => STEP_START.test(l))) return null;
  const steps = { given: [], when: null, then: null };
  raw.forEach((text, i) => {
    const at = firstLine + i;
    const t = text.trim();
    if (!t) return;
    const word = /^(given|when|then)\b/.exec(t);
    if (!word) throw new ParseError(`Scenario "${name}" mixes steps with other text. A step is given [...], when command(...), or then [...] / then reject CODE`, at);
    const rest = t.slice(word[1].length);
    const sub = new Scanner(rest.trim(), at - 1);
    if (word[1] === 'when') {
      if (steps.when) throw new ParseError(`Scenario "${name}" has two when steps; a scenario checks one command`, at);
      const cname = sub.ident('a command name');
      const args = sub.peek('(') ? squash(sub.balanced()) : '';
      steps.when = { name: cname, args, fields: parseFields(args), line: at };
    } else if (word[1] === 'given') {
      for (const e of parseEmissions(sub)) steps.given.push({ event: e.event, fields: e.fields, payload: e.payload || '', line: at });
    } else {
      if (steps.then) throw new ParseError(`Scenario "${name}" has two then steps`, at);
      const rej = /^reject\s+([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(rest.trim());
      steps.then = rej ? { reject: rej[1], events: [], line: at } : { reject: null, events: parseEmissions(sub).map((e) => ({ event: e.event, fields: e.fields, payload: e.payload || '' })), line: at };
    }
  });
  return steps;
}

function parseScenario(sc, target, line) {
  const head = /^\s*"((?:[^"\\]|\\.)*)"[ \t]*\{[ \t]*\n/.exec(sc.s.slice(sc.i));
  if (!head) throw new ParseError('A scenario is: scenario "name" {, then its lines, then } on a line of its own', line);
  if (!target) throw new ParseError('A scenario goes right after the command or read model it checks', line);
  const name = unquote(`"${head[1]}"`);
  sc.i += head[0].length;
  const lines = [];
  const raw = [];
  for (;;) {
    if (sc.i >= sc.s.length) throw new ParseError(`Unclosed "{" for scenario "${name}"`, line);
    let end = sc.s.indexOf('\n', sc.i);
    if (end < 0) end = sc.s.length;
    const text = sc.s.slice(sc.i, end);
    sc.i = Math.min(end + 1, sc.s.length);
    if (text.trim() === '}') break;
    raw.push(text);
    lines.push(text);
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length), Infinity);
  const steps = parseSteps(raw, line + 1, name);
  target.scenarios.push({ name, text: lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0).replace(/\s+$/, '')).join('\n'), line, steps });
  sc.last = target;
}

function parseStatement(sc, model, ctx) {
  const before = { actors: model.actors.length, services: model.services.length, boundaries: model.boundaries.length, views: model.views.length, commands: model.commands.length, policies: model.policies.length };
  sc.prev = sc.last;
  sc.last = null;
  parseOne(sc, model, ctx);
  if (ctx) for (const k of Object.keys(before)) for (let i = before[k]; i < model[k].length; i++) model[k][i].context = ctx;
}

const eventPolicy = (sc, model, word, line) => parsePolicy(sc, model, { event: word, readModels: false, fields: [] }, line);

function parseNamedPolicy(sc, model, ctx, line) {
  const name = sc.ident('a policy name');
  sc.expect('=');
  const n = model.policies.length;
  parseOne(sc, model, ctx);
  const p = model.policies[n];
  if (model.policies.length !== n + 1 || p.name) throw new ParseError(`policy ${name} = needs an event, timer or from [ReadModel] trigger with a rule`, line);
  p.name = name;
}

const TAG_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const TAG_VALUE = /^(?:([A-Za-z_][A-Za-z0-9_]*)|sorted\((.*)\))$/;

function tagName(name, seen, twice, bad) {
  if (!TAG_NAME.test(name)) bad(`"${name}" is not a tag name; use letters, digits and _`);
  if (name === 'window') bad('The tag name window is reserved, because a fact uses window: for its time window');
  if (seen.has(name)) bad(twice(name));
  seen.add(name);
}

function tagEntry(name, value, seen, twice, bad) {
  tagName(name, seen, twice, bad);
  const wrong = () => bad(`Tag ${name} has the value "${value}"; a tag value is one field or sorted(field, field, ...)`);
  const m = TAG_VALUE.exec(value) || wrong();
  if (m[1]) return { name, expr: value, fields: [m[1]] };
  const args = splitTop(m[2]);
  if (args.length < 2 || !args.every((a) => TAG_NAME.test(a))) wrong();
  return { name, expr: `sorted(${args.join(', ')})`, fields: [...new Set(args)] };
}

function parseTags(ann, line) {
  const bad = (msg) => { throw new ParseError(msg, line); };
  if (Array.isArray(ann)) bad('@tags is written once per event; list every tag in it');
  const entries = (ann && ann._) || [];
  if (ann && Object.keys(ann).some((k) => k !== '_')) bad('Write each tag as name: value, not name=value');
  if (!entries.length) bad('@tags is empty; list at least one tag, such as @tags(swiper: swiperId)');
  const seen = new Set();
  return entries.map((entry) => {
    const colon = entry.indexOf(':');
    const name = (colon < 0 ? entry : entry.slice(0, colon)).trim();
    const value = squash(colon < 0 ? entry : entry.slice(colon + 1));
    return tagEntry(name, value, seen, (n) => `Tag ${n} is named twice; a tag is named once per event`, bad);
  });
}

function parseEventDeclaration(sc, model, ctx, line, decl) {
  const name = decl[1];
  sc.i += decl[0].length;
  const fields = sc.peek('{') ? parseFields(sc.balanced()) : null;
  const annotations = parseAnnotations(sc);
  const twice = sc.declared.get(name);
  if (twice) throw new ParseError(`event ${name} is declared twice (first on line ${twice.line}); an event is declared once across the model`, line);
  const d = { name, fields, line, context: ctx || null };
  if ('tags' in annotations) {
    if (!fields) throw new ParseError(`Tags need the event's field list; write event ${name} { fields } @tags(...)`, line);
    d.tags = parseTags(annotations.tags, line);
    delete annotations.tags;
  }
  if (Object.keys(annotations).length) d.annotations = annotations;
  sc.declared.set(name, d);
  model.declarations.push(d);
}

function parseArrow(sc, model, word, line) {
  const save = sc.i;
  sc.i += 2;
  sc.ident('a command or worker name');
  const isCommand = sc.s[sc.i] === '(' || /^\s*\(/.test(sc.s.slice(sc.i));
  sc.i = save;
  if (!isCommand) return eventPolicy(sc, model, word, line);
  sc.i += 2;
  return parseCommand(sc, model, word, line);
}

function parseFromAutomation(sc, model, rest, line) {
  if (!/^\s*\[/.test(rest)) throw new ParseError('An automation reads read models: write from [ReadModel] -> worker -> command(), or event from [ReadModel] -> worker -> command()', line);
  sc.i = sc.s.lastIndexOf('from', sc.i);
  return parsePolicy(sc, model, { event: null, schedule: null, readModels: true, fields: [] }, line);
}

const timer = (sc, model, line, m, schedule) => {
  sc.i += m[0].length;
  return parsePolicy(sc, model, { event: null, schedule, readModels: false, fields: [] }, line);
};

const startsEventPolicy = (sc) => sc.peek('{') || atGuard(sc) || sc.peek('@') || sc.keywordBracket('from');

const NAMED = /^\s*[A-Za-z_]/;

const FORMS = [
  { match: (w, rest) => w === 'context' && NAMED.test(rest), parse: (sc, model, ctx, line) => {
    if (ctx) throw new ParseError('A context cannot contain another context', line);
    return parseContext(sc, model);
  } },
  { match: (w, rest) => w === 'system' && NAMED.test(rest), parse: (sc, model, ctx, line) => {
    if (ctx) throw new ParseError('The system block goes at the top level, outside any context', line);
    return parseSystem(sc, model);
  } },
  { match: (w, rest) => w === 'policy' && /^\s*[A-Za-z_][\w-]*\s*=(?![=>])/.test(rest), parse: (sc, model, ctx, line) => parseNamedPolicy(sc, model, ctx, line) },
  { match: (w, rest) => {
    const decl = w === 'event' && /^[ \t]+([A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*)[ \t]*(?=\{|\/\/|\n|$|@tags\b)/.exec(rest);
    return decl && decl[1] !== 'from' ? decl : null;
  }, parse: (sc, model, ctx, line, m) => parseEventDeclaration(sc, model, ctx, line, m) },
  { match: (w, rest) => w === 'scenario' && /^\s*"/.test(rest), parse: (sc, model, ctx, line) => parseScenario(sc, sc.prev, line) },
  { match: (w, rest) => w === 'actor' && NAMED.test(rest), parse: (sc, model) => parseActor(sc, model) },
  { match: (w, rest) => w === 'service' && NAMED.test(rest), parse: (sc, model) => parseService(sc, model) },
  { match: (w, rest) => w === 'boundary' && NAMED.test(rest), parse: (sc, model) => parseBoundary(sc, model) },
  { match: (w, rest) => (w === 'view' || w === 'readmodel') && NAMED.test(rest) && !(w === 'readmodel' && /^\s*from\s*\[/.test(rest)), parse: (sc, model) => parseView(sc, model) },
  { match: (w, rest) => w === 'every' && /^\s*(\d+)\s+(seconds?|minutes?|hours?|days?)\b/.exec(rest), parse: (sc, model, ctx, line, m) => timer(sc, model, line, m, `every ${m[1]} ${m[2]}`) },
  { match: (w, rest) => w === 'cron' && /^\s*"([^"]*)"/.exec(rest), parse: (sc, model, ctx, line, m) => timer(sc, model, line, m, `cron "${m[1]}"`) },
  { match: (w, rest, sc) => sc.peek('->'), parse: (sc, model, ctx, line, m, word) => parseArrow(sc, model, word, line) },
  { match: (w, rest, sc) => startsEventPolicy(sc), parse: (sc, model, ctx, line, m, word) => eventPolicy(sc, model, word, line) },
  { match: (w) => w === 'from', parse: (sc, model, ctx, line, m, word, rest) => parseFromAutomation(sc, model, rest, line) },
];

function parseOne(sc, model, ctx) {
  const line = sc.lineAt();
  const word = sc.ident('a statement');
  const rest = sc.s.slice(sc.i);
  for (const form of FORMS) {
    const m = form.match(word, rest, sc);
    if (m) return form.parse(sc, model, ctx, line, m, word, rest);
  }
  throw new ParseError(`Unexpected "${word}". A statement starts with system, context, actor, service, boundary, view or readmodel, "actor -> command(...)", "event { ... }", "from [ReadModel] -> worker -> command()", "every 5 minutes", "policy Name = ...", or "event name { fields }"`, line);
}

const eventLine = (model, name) => [
  ...model.commands.flatMap((c) => c.branches.filter((b) => b.emits.some((e) => e.event === name)).map((b) => b.line)),
  ...model.policies.flatMap((p) => p.rules.filter((r) => r.emits.some((e) => e.event === name)).map((r) => r.line)),
  ...model.commands.filter((c) => c.on.some((f) => f.name === name)).map((c) => c.line),
  ...model.views.filter((v) => v.sources.some((s) => s.name === name)).map((v) => v.line),
  ...model.policies.filter((p) => p.trigger.event === name).map((p) => p.line),
][0];

function parse(content) {
  const model = new Model();
  const sc = new Scanner(content.replace(/\r\n?/g, '\n'));
  while (!sc.eof) parseStatement(sc, model, null);
  model.finalize();
  const taken = new Map([...model.commands.map((x) => [x.name, `a command on line ${x.line}`]), ...model.views.map((x) => [x.name, `a read model on line ${x.line}`])].reverse());
  const seen = new Set();
  for (const p of model.policies) {
    if (!p.name) continue;
    if (seen.has(p.name)) throw new ParseError(`policy ${p.name} is named twice; policy names are unique across the model`, p.line);
    const e = model.events.get(p.name);
    const clash = taken.get(p.name) || (e && (e.declared ? `an event declared on line ${e.declared.line}` : `an event on line ${eventLine(model, p.name)}`));
    if (clash) throw new ParseError(`Policy "${p.name}" has the same name as ${clash}; give the policy another name`, p.line);
    seen.add(p.name);
  }
  return model;
}

module.exports = { parse, ParseError, splitTop };

},
function (module, exports, __r) {
'use strict';

class Model {
  constructor() {
    this.system = null;
    this.contexts = [];
    this.actors = [];
    this.services = [];
    this.boundaries = [];
    this.views = [];
    this.commands = [];
    this.policies = [];
    this.declarations = [];
    this.events = new Map();
  }

  finalize() {
    this.events = new Map();
    const ev = (name) => {
      if (!this.events.has(name)) this.events.set(name, { name, emittedBy: [], consumedBy: [], fields: [], declared: null });
      return this.events.get(name);
    };
    const emitted = (em, by) => {
      const e = ev(em.event);
      e.emittedBy.push(by);
      if (em.fields.length > e.fields.length) e.fields = em.fields;
    };

    for (const cmd of this.commands) {
      for (const fact of cmd.on) ev(fact.name).consumedBy.push({ kind: 'command', name: cmd.name, context: cmd.context });
      for (const br of Model.recordings(cmd)) {
        for (const em of br.emits) emitted(em, { kind: 'command', name: cmd.name, branch: br.default ? 'default' : br.guard, context: cmd.context });
      }
    }
    for (const view of this.views) {
      for (const src of view.sources) ev(src.name).consumedBy.push({ kind: 'view', name: view.name, context: view.context });
    }
    for (const pol of this.policies) {
      const who = Model.policyLabel(pol);
      if (pol.trigger.event) {
        const t = ev(pol.trigger.event);
        t.consumedBy.push({ kind: 'policy', name: pol.trigger.event, context: pol.context });
        if (pol.trigger.fields.length > t.fields.length) t.fields = pol.trigger.fields;
      }
      for (const rule of pol.rules) {
        for (const em of rule.emits) emitted(em, { kind: 'policy', name: who, worker: rule.worker, context: pol.context });
      }
    }
    for (const d of this.declarations) {
      const e = ev(d.name);
      e.declared = { fields: d.fields && d.fields.map((f) => f.name), line: d.line, context: d.context };
      if (d.tags) e.declared.tags = d.tags;
      if (d.fields) e.fields = d.fields;
    }
  }

  actorKind(name) {
    const n = name.toLowerCase();
    if (this.actors.some((a) => a.name.toLowerCase() === n)) return 'actor';
    if ((this.services || []).some((a) => a.name.toLowerCase() === n)) return 'service';
    const ext = (this.system ? this.system.externals : []).map((e) => e.name.toLowerCase());
    if (ext.some((e) => n === e || n.startsWith(e + '-'))) return 'external';
    return 'unknown';
  }

  assumedEvents() {
    return [...this.events.values()].filter((e) => e.emittedBy.length === 0 && !e.declared).map((e) => e.name);
  }

  toJSON() {
    return {
      system: this.system,
      contexts: this.contexts,
      actors: this.actors,
      services: this.services,
      boundaries: this.boundaries,
      views: this.views,
      commands: this.commands,
      policies: this.policies,
      events: [...this.events.values()],
    };
  }
}

Model.tagText = (e) => (e.declared && e.declared.tags ? e.declared.tags.map((t) => `${t.name}: ${t.expr}`).join(', ') : '');

Model.recordings = (cmd) => (cmd.always ? cmd.branches.concat({ guard: 'always', default: false, always: true, emits: cmd.always.emits, reject: null, line: cmd.always.line }) : cmd.branches);

Model.boundaryEvents = (model) => {
  const out = new Map();
  for (const cmd of model.commands) {
    if (!cmd.boundary) continue;
    const set = out.get(cmd.boundary.name) || out.set(cmd.boundary.name, new Set()).get(cmd.boundary.name);
    for (const br of Model.recordings(cmd)) for (const em of br.emits) set.add(em.event);
  }
  return out;
};

Model.appendCoverage = (cmd, boundaryEvents) => {
  if (!cmd.append) return null;
  const out = { covered: new Set(), unknown: [], shared: [] };
  for (const name of cmd.append) {
    const sel = appendSelect(cmd, name, boundaryEvents);
    if (sel === 'shared') out.shared.push(name);
    else if (sel === 'none') out.unknown.push(name);
    else for (const f of sel) out.covered.add(f);
  }
  return out;
};

function appendSelect(cmd, name, boundaryEvents) {
  if (name.startsWith('#')) return orNone(cmd.on.filter((f) => (f.tags || []).some((t) => t.name === name.slice(1))));
  if (cmd.boundary && cmd.boundary.name === name) return cmd.on.filter((f) => (boundaryEvents.get(name) || new Set()).has(f.name));
  const aliased = cmd.on.filter((f) => f.alias === name);
  if (aliased.length > 1) return 'shared';
  return orNone(aliased.length ? aliased : cmd.on.filter((f) => f.name === name));
}

const orNone = (facts) => (facts.length ? facts : 'none');

const positionPart = (cmd, branch, always) => (cmd.position && (branch.emits.length > 0 || always.length > 0) ? { position: true } : null);

Model.responseOf = (cmd, branch) => {
  if (branch.reject) return { reject: branch.reject };
  const always = cmd.always ? cmd.always.emits : [];
  const pos = positionPart(cmd, branch, always);
  for (const alternative of cmd.returns || []) {
    const emission = branch.emits.find((e) => e.event === alternative.event) || always.find((e) => e.event === alternative.event);
    if (emission) return { alternative, emission, ...pos };
  }
  return pos;
};

Model.returnsText = (cmd) => (cmd.returns ? cmd.returns.map((a) => a.shape || a.event).join(' | ') : '');

Model.responseText = (cmd, alternatives = Model.returnsText(cmd)) => {
  if (!cmd.position) return alternatives;
  return alternatives ? `${alternatives} + position` : 'position';
};

Model.showsReturns = (model) => model.commands.some((c) => c.returns || c.position);

Model.recordedEvents = (cmd) => {
  const live = cmd.branches.filter((b) => !b.reject);
  return new Set([...live, ...(live.length && cmd.always ? [cmd.always] : [])].flatMap((b) => b.emits.map((e) => e.event)));
};

Model.returnsPosition = (cmd) => !!cmd.position && Model.recordedEvents(cmd).size > 0;

Model.policyLabel = (p) => p.trigger.event || p.trigger.schedule || `from [${p.from.map((f) => f.name).join(', ')}]`;

Model.policyName = (p) => (p.name ? `policy ${p.name}` : Model.policyLabel(p));

Model.isUsed = (model, name) => {
  const e = model.events.get(name);
  return !!e && (e.emittedBy.length > 0 || e.consumedBy.length > 0);
};

module.exports = Model;

},
function (module, exports, __r) {
'use strict';

const Model = __r(2);
const { RULES, BY_ID, CATEGORIES, PROFILES } = __r(4);
const { coreIssues } = __r(5);
const { scheduleIssues, scenarioStepIssues, hotspotIssues, acceptIssues, eventmodelingIssues, slicermIssues, sliceOf } = __r(12);

const DOCS = 'https://bytesbybrandon.github.io/eventline/docs/rules/#';

function statements(model) {
  const list = [];
  const add = (kind, name, s, slice) => list.push({ kind, name, line: s.line, endLine: s.endLine || s.line, slice: slice || null });
  for (const c of model.commands) add('command', c.name, c, sliceOf(c.annotations));
  for (const v of model.views) add('view', v.name, v, sliceOf(v.annotations));
  for (const p of model.policies) add('policy', Model.policyName(p), p, sliceOf(p.annotations));
  for (const b of model.boundaries) add('boundary', b.name, b);
  for (const c of model.contexts) add('context', c.name, c);
  for (const a of model.actors) add('actor', a.name, a);
  return list.filter((s) => Number.isInteger(s.line));
}

function enrich(found, list, profile) {
  const meta = BY_ID.get(found.rule);
  if (!meta) throw new Error(`Rule "${found.rule}" is not in the catalogue (lib/rules/catalogue.js)`);
  const line = Number.isInteger(found.line) ? found.line : null;
  const inside = line === null ? [] : list.filter((s) => line >= s.line && line <= s.endLine).sort((a, b) => (a.endLine - a.line) - (b.endLine - b.line));
  const subject = inside[0] || null;
  return {
    severity: profile === 'slicerm' && meta.slicerm ? meta.slicerm : found.severity,
    rule: found.rule,
    category: meta.category,
    profile: meta.profile,
    message: found.message,
    line: found.line,
    endLine: subject && line === subject.line ? subject.endLine : line,
    subject: subject ? { kind: subject.kind, name: subject.name, line: subject.line, endLine: subject.endLine } : null,
    slice: subject ? subject.slice : null,
    docs: DOCS + found.rule,
  };
}

function accepted(model, issues, list) {
  const marks = new Map();
  for (const x of [...model.commands, ...model.views, ...model.policies, ...model.boundaries]) {
    const rules = [].concat((x.annotations && x.annotations.accept) || []).filter((a) => a && typeof a === 'object' && a.rule && BY_ID.has(a.rule) && String(a.reason || '').trim());
    if (rules.length) marks.set(x.line, rules);
  }
  const used = new Set();
  for (const i of issues) {
    const hit = i.subject && (marks.get(i.subject.line) || []).find((a) => a.rule === i.rule);
    if (hit) { i.accepted = { reason: hit.reason }; used.add(`${i.subject.line}:${i.rule}`); }
  }
  for (const [line, rules] of marks) for (const a of rules) {
    if (used.has(`${line}:${a.rule}`)) continue;
    const s = list.find((x) => x.line === line);
    const meta = BY_ID.get('accept-unused');
    issues.push({ severity: meta.severity, rule: 'accept-unused', category: meta.category, profile: meta.profile, message: `The @accept of ${a.rule} on "${s ? s.name : 'this statement'}" accepts nothing: that rule reports nothing there`, line, endLine: s ? s.endLine : line, subject: s ? { kind: s.kind, name: s.name, line: s.line, endLine: s.endLine } : null, slice: s ? s.slice : null, docs: DOCS + 'accept-unused' });
  }
  return issues;
}

function check(model, opts = {}) {
  const profile = opts.profile || 'core';
  if (!PROFILES.includes(profile)) throw new Error(`Unknown profile "${profile}". Choose one of: ${PROFILES.join(', ')}`);
  const guidelines = profile !== 'core';
  const found = [...coreIssues(model), ...scheduleIssues(model), ...scenarioStepIssues(model), ...hotspotIssues(model, guidelines), ...acceptIssues(model, BY_ID)];
  if (guidelines) found.push(...eventmodelingIssues(model));
  if (profile === 'slicerm') found.push(...slicermIssues(model));
  const list = statements(model);
  const issues = found.map((f) => enrich(f, list, profile));
  if (profile === 'workshop') for (const i of issues) if (i.profile !== 'core') i.severity = 'info';
  return accepted(model, issues, list);
}

module.exports = { check, RULES, CATEGORIES, PROFILES };

},
function (module, exports, __r) {
'use strict';


const CATEGORIES = {
  structure: 'A statement is missing something it needs',
  order: 'Things depend on each other in a way no order can satisfy',
  boundary: 'Consistency scopes and the edges between contexts',
  fields: 'Information that appears from nowhere',
  references: 'A name points at something that is not there',
  naming: 'Names that break the project convention',
  routes: 'How triggers reach commands and read models',
  schedule: 'When timers fire',
  scenarios: 'Given, when, then examples',
  triggers: 'What a person or system uses to reach a command or read model',
  links: 'Links between diagrams',
  slices: 'What belongs together in one unit of delivery',
  attributes: 'What an actor or service attribute says',
  hints: 'Allowed, but often worth a second look',
};

const R = (id, profile, severity, category, title, why, fix, extra = {}) => ({ id, profile, severity, category, title, why, fix, ...extra });

const RULES = [
  R('on-facts', 'core', 'error', 'references', 'A read model listed in on [...]', 'on [...] lists the events a command needs. A read model is read with from [...], not on.', 'Move the read model to from [...], or list the event the read model is built from.'),
  R('from-facts', 'core', 'warn', 'references', 'Reads a read model that is not declared', 'from [...] names a read model that no declaration defines, so nothing says what it holds.', 'Declare the read model, or fix the name.'),
  R('unknown-boundary', 'core', 'error', 'boundary', 'Command is in a boundary that is not declared', 'in Name(key) scopes a command to a boundary, and no boundary statement defines it.', 'Add boundary Name(key), or fix the name.'),
  R('view-from-view', 'core', 'error', 'references', 'A read model projects from a read model', 'Read models are folds over events. A read model cannot be built from another read model.', 'List the events the second read model needs, not the read model.'),
  R('view-sources', 'core', 'warn', 'structure', 'A read model has no source events', 'A read model with no events folds nothing.', 'List the events it projects from between the brackets.'),
  R('no-events', 'core', 'warn', 'structure', 'A command never records an event', 'Every command records at least one event on its happy path, or nothing happened.', 'Add events to the --[default]--> branch.'),
  R('missing-default', 'core', 'warn', 'structure', 'A command has no default branch', 'The default branch is the happy path. Without it a reader cannot tell what success looks like.', 'Add --[default]--> [ ... ] as the last branch.'),
  R('default-rejects', 'core', 'warn', 'structure', 'The default branch refuses', 'The default branch should record events. A refusal belongs on a guarded branch.', 'Put the refusal on a --[guard]--> reject CODE branch.'),
  R('rejection-as-event', 'core', 'info', 'structure', 'A rejection written as an event', 'An event named ...-rejected usually means nothing was recorded, and then it is a refusal, not an event.', 'Write --[guard]--> reject CODE when nothing is recorded.'),
  R('optional-on', 'core', 'warn', 'references', 'An on fact marked optional', 'A plain fact in on [...], written without *, must have happened. A * fact reads every matching event and may read none, so it needs no @optional either.', 'To decide on something that may not have happened, read it as a * fact and branch on its count, as in username-claimed*(username) with --[count(username-claimed) > 0]-->. Or read a read model with from [...]. On a * fact, drop @optional.'),
  R('command-inputs', 'core', 'info', 'structure', 'A command lists no facts it needs', 'Fine for a command that starts something. Worth a look for one that should depend on what happened before.', 'Add on [...] or from [...], or leave it if the command creates something.'),
  R('command-boundary', 'core', 'info', 'boundary', 'A command states no boundary, tag query or append condition', 'When the model has boundaries, each command should state the consistency scope of its decision: a boundary, a tag query, which in a dynamic consistency boundary is the decision\'s boundary, or an append condition.', 'Add in BoundaryName(key), query the events it decides from by tag: on [event*(#tag: value)], or state @append(...).'),
  R('boundaries', 'core', 'info', 'boundary', 'No boundary, tag query or append condition declared', 'Commands have no stated consistency scope: no boundary is declared, no command queries events by tag and none states an append condition.', 'Add boundary Name(key) and put commands in it, query the events a decision reads by tag: on [event*(#tag: value)], or state @append(...).'),
  R('unknown-actor', 'core', 'info', 'references', 'A command actor is not declared', 'The actor is neither a declared actor nor a system external.', 'Declare it with actor Name { ... } or list it under external in the system block.'),
  R('lagging-guard', 'core', 'warn', 'references', 'A rule guarded by a read model that may lag', 'A guard that decides from a read model value alone, read without @strong, can let two requests both pass, because the read model may not have caught up with the events. A guard that also counts events the command reads in on [...] is reference data and stays quiet.', 'Read the events with a * fact in on [...] and branch on count(...), as in Absence checks. Or, if the read model is updated in the same write, declare it @update(inline), or mark the read @strong.'),
  R('freshness', 'core', 'info', 'references', 'A read model is read without a freshness stance', 'A command that reads a read model decides on something that may be stale.', 'Add @fresh<10s>, @eventual or @strong to the fact.'),
  R('policy-guard', 'core', 'info', 'structure', 'A policy rule has no guard', 'An event-triggered rule with no guard runs on every occurrence.', 'Add --[condition]--> or leave it if that is intended.'),
  R('unpublished-event', 'core', 'warn', 'boundary', 'An event crosses a context without being published', 'A context reads an event another context records but does not list in publishes.', 'Add the event to publishes of the context that records it, or stop reading it.'),
  R('assumed-events', 'core', 'info', 'references', 'Events nothing records', 'No command or policy records these, so the model assumes the facts exist.', 'Fine for facts from outside. Otherwise add the command that records them.'),
  R('event-naming', 'core', 'warn', 'naming', 'An event name breaks the convention', 'The system block sets event-naming (kebab or pascal) and this event does not follow it.', 'Rename the event, or set event-naming: none.'),
  R('query-returns', 'core', 'warn', 'structure', '@query returns is not one, list or page', 'The cardinality of a query has three values.', 'Use returns=one, list or page.'),
  R('projection-trigger', 'core', 'warn', 'triggers', 'A projection with a trigger', 'A @projection is never shown, so nothing reaches it through a screen or endpoint.', 'Remove @trigger or @projection.'),
  R('source-system', 'core', 'warn', 'structure', '@source has no system', 'A translation says where it comes from.', 'Add system="Name" to @source.'),
  R('command-trigger', 'core', 'info', 'triggers', 'A command does not say what is used to reach it', 'Other commands in the model say. This one does not, and no policy calls it.', 'Add @trigger(type=ui, name="...").'),
  R('trigger-name', 'core', 'warn', 'triggers', 'A trigger has no name', 'A @trigger names the screen, endpoint, command or agent.', 'Add name="..."'),
  R('service-kind', 'core', 'warn', 'attributes', 'A service kind is not one of the allowed values', 'A service kind says what sort of component it is, and only api, worker, scheduler and gateway are defined, so the diagrams cannot show any other value.', 'Use one of api, worker, scheduler or gateway, or remove kind.'),
  R('trigger-type', 'core', 'warn', 'triggers', 'A trigger has an unknown type', 'Types are ui, endpoint, cli and agent.', 'Use one of them.'),
  R('trigger-route', 'core', 'warn', 'routes', 'A trigger route is not METHOD /path', 'Only ui and endpoint triggers have a route, written as METHOD /path.', 'Write route="POST /audits/{id}/fail", or drop it.'),
  R('scenario-name', 'core', 'warn', 'scenarios', 'A scenario has no name', 'Names make scenarios findable.', 'Name it: scenario "name" {'),
  R('scenario-empty', 'core', 'warn', 'scenarios', 'A scenario has no lines', 'An empty scenario checks nothing.', 'Add its Given, When and Then lines.'),
  R('scenario-duplicate', 'core', 'warn', 'scenarios', 'Two scenarios share a name under one command or read model', 'Names must tell scenarios apart.', 'Rename one.'),
  R('link-target', 'core', 'warn', 'links', 'An @link cannot work', 'It names a diagram or box that is not there, or none at all, or a diagram this model cannot draw yet.', 'Check to= and node= against the diagram.'),
  R('link-url', 'core', 'warn', 'links', 'An @link url is not an address', 'A url is an http(s) address or a path.', 'Write https://... or a path.'),
  R('scenario-steps', 'core', 'warn', 'scenarios', 'A scenario with steps is not complete', 'A scenario written as steps has any number of given steps, exactly one when naming the command it sits under, and one then. Read models and policies take prose scenarios for now.', 'Add the missing step, or point when at the command above.'),
  R('scenario-unknown-event', 'core', 'warn', 'scenarios', 'A scenario names an event the model does not have', 'A given or then step lists an event that no command or policy records or reads.', 'Fix the name, or add the command that records the event.'),
  R('scenario-then-mismatch', 'core', 'warn', 'scenarios', 'A scenario expects something the command cannot do', 'then lists an event the command never records, or rejects with a code the command does not have.', 'Fix the then step, or add the branch to the command.',
    { example: { bad: 'user -> other(id)\n  --[default]--> [other { id }]\nuser -> go(id)\n  --[default]--> [went { id }]\n  scenario "x" {\n    when go(id: 1)\n    then [other { id: 1 }]\n  }', good: 'user -> other(id)\n  --[default]--> [other { id }]\nuser -> go(id)\n  --[default]--> [went { id }]\n  scenario "x" {\n    when go(id: 1)\n    then [went { id: 1 }]\n  }' } }),
  R('schedule-invalid', 'core', 'warn', 'schedule', 'A timer cannot fire', 'An interval needs a whole number above zero. A cron expression has five fields, each in range.', 'Write every 5 minutes, or cron "0 9 * * 1" (minute hour day-of-month month day-of-week).',
    { example: { bad: 'every 0 minutes\n  -> reminder -> sendReminder()', good: 'every 5 minutes\n  -> reminder -> sendReminder()' } }),

  R('accept-invalid', 'core', 'warn', 'structure', 'An @accept that cannot work', 'An @accept says the team knowingly keeps something a rule reports, and why. It needs rule="..." naming a rule in the catalogue, and a reason.', 'Write @accept(rule="many-events", reason="One fact told in two parts").'),
  R('accept-unused', 'core', 'info', 'hints', 'An @accept that accepts nothing', 'The rule it names reports nothing on this statement, so the acceptance is out of date or on the wrong statement.', 'Remove it, or move it to the statement the rule reports on.'),
  R('hotspot-invalid', 'core', 'warn', 'structure', 'A @hotspot that cannot work', 'A hotspot is an open question: @hotspot("text") with an optional kind (question, assumption, request), category (`action`, `data`, `next`, `rule`, `example`, `view`, `who`, `time`) and status (open, resolved). A request says what must change with concerns="...".', 'Write @hotspot("Does the guest lose the deposit?", kind=assumption, category=rule).'),
  R('hotspot-open', 'eventmodeling', 'info', 'hints', 'A hotspot is still open', 'Someone wrote down something the model does not answer yet.', 'Answer it in the model, then set status=resolved, or keep it as a known gap.'),

  R('unsourced-tag-value', 'core', 'warn', 'fields', 'A tag reads a name the event does not carry', 'A store computes an event\'s tags from its payload when the event is appended, so a tag value can only read the fields the declaration lists. A field only a recording computes does not count.', 'Add the name to the event\'s field list, or change the tag.',
    { example: { bad: 'event swiped-right { swiperId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId, targetId)\n  --[default]--> [swiped-right { swiperId, targetId }]' } }),
  R('tags-on-recording', 'core', 'warn', 'fields', 'Tags written where an event is recorded', 'Tags belong to the event, so they are read only from its declaration. @tags on a recording is kept as written and means nothing.', 'Move the tags to the event\'s declaration, or declare the event with them: event name { fields } @tags(...).',
    { example: { bad: 'user -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId } @tags(swiper: swiperId)]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId }]' } }),
  R('unknown-tag-query', 'core', 'warn', 'fields', 'A decision queries a tag the event does not declare', 'A store finds events by the tags their declaration states, so a query on any other tag, or on an event with no declaration, reads nothing.', 'Query a tag the event declares, or add it to the declaration: event name { fields } @tags(...).',
    { example: { bad: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#pair: swiperId)]\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: swiperId)]\n  --[default]--> [swiped-right { swiperId }]' } }),
  R('unsourced-tag-query', 'core', 'warn', 'fields', 'A tag query reads a name the command does not have', 'A decision computes its query before it reads anything, so a query value can only read the command\'s parameters, its in boundary arguments and its @dedupe or @correlate keys.', 'Add the name to the command\'s parameters, or compute the query from what it has.',
    { example: { bad: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: userId)]\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: swiperId)]\n  --[default]--> [swiped-right { swiperId }]' } }),
  R('unknown-append-item', 'core', 'error', 'boundary', 'An append condition names nothing the command reads', 'An append condition can only check what the decision read: its tag queries, the aliases and events in on [...], and its boundary. A name that selects nothing, an alias several facts share, an @append or @conflict on a command that reads nothing, and an @conflict with no append condition protect nothing.', 'Name a #tag, an alias, an event or the boundary the command reads, give each fact its own alias, or read the events the decision relies on.',
    { example: { bad: '// counterexample\nevent swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId, targetId) @append(#match)\n  on [swiped-right*(#pair: sorted(swiperId, targetId))]\n  --[default]--> [swiped-right { swiperId, targetId }]', good: 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId, targetId) @append(#pair)\n  on [swiped-right*(#pair: sorted(swiperId, targetId))]\n  --[default]--> [swiped-right { swiperId, targetId }]' } }),
  R('guard-outside-append', 'core', 'warn', 'boundary', 'A guard decides from a read the append condition leaves out', 'The append condition makes a write fail when a matching event was appended after the decision read. A guard that relies on a fact outside it can let two concurrent requests both pass, as a lagging read model can.', 'Add the fact to @append, or accept the finding with a reason when the overshoot is acceptable: @accept(rule="guard-outside-append", reason="...").',
    { example: { bad: 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)\n\nuser -> swipeRight(swiperId, targetId) @append(#pair)\n  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[default]--> [swiped-right { swiperId, targetId }]', good: 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)\n\nuser -> swipeRight(swiperId, targetId) @append(#pair, today)\n  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[default]--> [swiped-right { swiperId, targetId }]' } }),
  R('unknown-return', 'core', 'error', 'references', 'A command returns an event it never records', 'A command returns what its write recorded, so its caller learns the result without waiting for a read model. An alternative in @returns whose event no branch of the command records can never be returned. A refusing branch records nothing, so its always events do not count.', 'Return an event a branch of the command records, or record the event on the branch that should return it.',
    { example: { bad: '// counterexample\nuser -> swipeRight(swiperId, targetId) @returns(match-created)\n  --[default]--> [swiped-right { swiperId, targetId }]', good: 'user -> swipeRight(swiperId, targetId) @returns(swiped-right)\n  --[default]--> [swiped-right { swiperId, targetId }]' } }),
  R('unsourced-return-field', 'core', 'warn', 'fields', 'A returned shape has a field its recording lacks', 'A shape in @returns is built from the recording of its event on the branch that returns it, so each field must be in that recording: one it lists, plain or computed, or, for a recording with no field list, one its event declaration lists.', 'Record the field on every branch that returns the shape, or drop it from the shape.',
    { example: { bad: '// counterexample\nuser -> swipeRight(swiperId, targetId) @returns(Match { matchId } from pair-matched)\n  --[default]--> [pair-matched { swiperId, targetId }]', good: 'user -> swipeRight(swiperId, targetId) @returns(Match { swiperId, targetId } from pair-matched)\n  --[default]--> [pair-matched { swiperId, targetId }]' } }),
  R('inline-foreign-event', 'core', 'warn', 'references', 'An inline read model folds an event from another store', 'An inline read model is updated in the same transaction as the write that records its events, so every event it folds must be recorded in its own store: its context, or the model outside any context. An event recorded only in another context arrives later, and one nothing in the model records arrives from outside, so no write could update the read model in the same transaction.', 'Declare the read model @update(async), or fold only events its own context records.',
    { example: { bad: '// counterexample\ncontext Billing {\n  user -> openInvoice(invoiceId)\n    --[default]--> [invoice-opened { invoiceId }]\n}\ncontext Shipping {\n  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline)\n}', good: 'context Billing {\n  user -> openInvoice(invoiceId)\n    --[default]--> [invoice-opened { invoiceId }]\n}\ncontext Shipping {\n  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(async)\n}' } }),
  R('strong-async-read', 'core', 'warn', 'references', 'A @strong read of an async read model', '@strong asks for data current up to every committed write, which only an inline read model provides. An async read model is updated by a projector after the write commits, so it can lag, and waiting for a position gives read-your-own-writes, not @strong.', 'Declare the read model @update(inline) if it is updated in the same write, or read it @eventual or @fresh<...> and decide from events in on [...].',
    { example: { bad: '// counterexample\nuser -> report(key)\n  from [ClickStats(key) @strong as stats]\n  --[stats.clicks > 1000]--> reject TOO_POPULAR\n  --[default]--> [short-url-reported { key }]\nreadmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)', good: 'user -> follow(key)\n  --[default]--> [short-url-followed { key }]\nuser -> report(key)\n  from [ClickStats(key) @strong as stats]\n  --[stats.clicks > 1000]--> reject TOO_POPULAR\n  --[default]--> [short-url-reported { key }]\nreadmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(inline)' } }),
  R('unknown-await', 'core', 'error', 'references', 'A read model awaits a command that returns no position', 'A read model with @awaits lets a query carry the position a named command returned and wait until the projection reaches it. A name that is no command, or a command that does not state @position or never records, gives the caller no position to pass.', 'Name a command that states @position and records an event, or add @position to the command.',
    { example: { bad: '// counterexample\nuser -> swipeRight(swiperId, targetId)\n  --[default]--> [pair-matched { swiperId, targetId }]\nreadmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @awaits(swipeRight)', good: 'user -> swipeRight(swiperId, targetId) @position\n  --[default]--> [pair-matched { swiperId, targetId }]\nreadmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @awaits(swipeRight)' } }),
  R('unrelated-await', 'core', 'warn', 'references', 'A read model awaits a command whose events it does not fold', 'A position wait ends when the projection reaches the write. A read model that folds none of the events the named command records never moves for that write, so the wait tells the caller nothing about its own write.', 'Name a command whose events the read model folds, or fold the event the command records.',
    { example: { bad: '// counterexample\nuser -> swipeRight(swiperId, targetId) @position\n  --[default]--> [swiped-right { swiperId, targetId }]\nreadmodel Views(swiperId) = [profile-viewed*(swiperId)] => { targetId } @awaits(swipeRight)', good: 'user -> swipeRight(swiperId, targetId) @position\n  --[default]--> [swiped-right { swiperId, targetId }]\nreadmodel Swipes(swiperId) = [swiped-right*(swiperId)] => { targetId } @awaits(swipeRight)' } }),
  R('unsourced-event-field', 'eventmodeling', 'warn', 'fields', 'An event carries a field nothing supplies', 'Information flows one way. An event can only hold what its command was given: its parameters, the boundary key, the facts it needs, or a value it computes.', 'Add the field to the command, to a fact it needs, or compute it with name: expression.',
    { example: { bad: 'boundary Cart(cartId)\n\nuser -> addItem(cartId) in Cart(cartId)\n  --[default]--> [item-added { cartId, sku }]', good: 'boundary Cart(cartId)\n\nuser -> addItem(cartId, sku) in Cart(cartId)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('unsourced-view-field', 'eventmodeling', 'warn', 'fields', 'A read model shows a field no event carries', 'A read model is a fold over events, so every plain field must be in the payload of an event it projects from. Computed fields are exempt.', 'Add the field to an event it reads, or compute it, as in total: count(order-placed*(id)).',
    { example: { bad: 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\nreadmodel Cart(cartId) = [item-added*(cartId)] => { cartId, total }', good: 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\nreadmodel Cart(cartId) = [item-added*(cartId)] => { cartId, items: count(item-added*(cartId)) }' } }),
  R('event-contract-mismatch', 'eventmodeling', 'warn', 'fields', 'A recording does not match its event declaration', 'An event declared with a field list has one payload. Each place that records it must carry every declared field and no plain field the declaration lacks. A computed field (name: expression) counts as carrying the declared field of that name, and computed fields the declaration lacks are allowed.', 'Change the recording to carry the declared fields, or change the declaration.', { slicerm: 'warn',
    example: { bad: 'event item-added { cartId, sku }\nuser -> add(cartId, colour)\n  --[default]--> [item-added { cartId, colour }]', good: 'event item-added { cartId, sku }\nuser -> add(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('dependency-cycle', 'eventmodeling', 'warn', 'order', 'Commands depend on each other in a loop', 'Commands wait for events that others record. If they wait on each other in a loop, no order of work can start. A command that reads events it records itself is fine: that is how a decision checks what already happened.', 'Break the loop with an event that does not depend on the others, or mark one fact as coming from outside.'),
  R('slice-multiple-commands', 'eventmodeling', 'warn', 'slices', 'One slice holds several commands', 'A write slice has one command. A command can record several events. Two commands are two slices.', 'Give each command its own @slice name.'),
  R('slice-multiple-views', 'eventmodeling', 'info', 'slices', 'One slice defines several read models', 'A slice owns one query. Several read models in one slice invite several queries where one shaped for the reader would do. Reading read models that other slices define is always fine.', 'Fold them into one read model shaped for how it is read, or give each its own @slice.', { slicerm: 'warn' }),
  R('automation-reads-event', 'eventmodeling', 'info', 'slices', 'An automation starts straight from an event', 'Event Modeling starts an automation from a to-do read model that lists the pending work, so the work is visible and the automation can resume it after a failure or a restart. Starting straight from the event is valid, because the command the automation calls checks consistency against events, but the pending work is then visible nowhere.', 'Write a to-do read model fed by the event and start from it, so pending work is visible and resumable: "x-happened from [PendingWorker] -> worker -> go(id)", or "from [PendingWorker] -> worker -> go(id)" to start from the read model alone.', { slicerm: 'warn',
    example: { bad: 'user -> start(id)\n  --[default]--> [x-happened { id }]\nx-happened { id } -> w -> go(id)', good: 'user -> start(id)\n  --[default]--> [x-happened { id }]\nreadmodel Todo(id) = [x-happened*(id)] => { id }\nx-happened from [Todo] -> w -> go(id)' } }),
  R('slice-no-scenario', 'eventmodeling', 'info', 'scenarios', 'Commands and read models have no scenario', 'A slice is specified with a given, when, then example. This counts the commands and read models that have none. Models that keep scenarios elsewhere can ignore it.', 'Add scenario "name" { ... } under the command or read model.'),
  R('translation-no-dedupe', 'eventmodeling', 'info', 'fields', 'An outside fact has no deduplication key', 'A command issued by an outside system is a fact someone else recorded. It can be delivered twice, so the model says which field tells a repeat from a new one. @dedupe names it, and @correlate names the field that ties the fact to something here. Both count as supplying that field to the events and read models that carry it.', 'Add @dedupe(eventId) to the command, read model or policy that consumes the fact.',
    { example: { bad: 'system S { external: carrier (translator) }\ncarrier -> scanReceived(parcelId)\n  --[default]--> [parcel-scanned { parcelId }]', good: 'system S { external: carrier (translator) }\ncarrier -> scanReceived(parcelId) @dedupe(scanId)\n  --[default]--> [parcel-scanned { parcelId, scanId }]' } }),
  R('many-events', 'eventmodeling', 'info', 'hints', 'A happy path records several events', 'Right when they are one fact told in parts. If they are two steps, a policy can take the second.', 'Keep them if they are one fact, otherwise split the second into a policy.'),
  R('event-declared-unused', 'eventmodeling', 'info', 'hints', 'A declared event nothing uses', 'event name { fields } writes an event down before anything records it. Nothing records this one, checks it with on [...], folds it in a read model or starts an automation from it yet.', 'Record it from a command or policy, read it, or remove the declaration.',
    { example: { bad: 'event item-added { cartId, sku }\nuser -> openCart(cartId)\n  --[default]--> [cart-opened { cartId }]', good: 'event item-added { cartId, sku }\nuser -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('view-many-sources', 'eventmodeling', 'info', 'hints', 'Four or more events feed one read model', 'Combining streams is fine, but each event ties the read model to the command that records it, so fewer is easier to change.', 'Check that every source is needed.'),

  R('rejection-uncovered', 'slicerm', 'warn', 'scenarios', 'A rejection code has no scenario', 'Each way a command can refuse is a behaviour to specify. Only checked when the model has scenarios at all.', 'Add a scenario whose text names the code.'),
  R('route-duplicate', 'slicerm', 'warn', 'routes', 'Two commands or read models share a method and route', 'One route in one context should reach one thing. Two triggers reaching the same command are fine.', 'Give one of them its own route.'),
];

const BY_ID = new Map(RULES.map((r) => [r.id, r]));
const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];

module.exports = { RULES, BY_ID, CATEGORIES, PROFILES };

},
function (module, exports, __r) {
'use strict';

const Model = __r(2);
const { linkIssues } = __r(6);
const { names: argNames, keys: sourceKeys } = __r(12);
const { SERVICE_KINDS } = __r(11);
const { serviceKind } = __r(10);

const NAMING = {
  kebab: { re: /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/, hint: '{aggregate}-{verb}' },
  pascal: { re: /^[A-Z][A-Za-z0-9]*$/, hint: 'PascalCase, like AccountCreated' },
};

const TRIGGER_TYPES = ['ui', 'endpoint', 'cli', 'agent'];
const ROUTE = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/\S*$/;

const finding = (severity, rule, message, line) => ({ severity, rule, message, line: line || '' });
const hasTagQuery = (cmd) => cmd.on.some((f) => f.tags);
const statesScope = (cmd) => hasTagQuery(cmd) || Boolean(cmd.append);

function facts(model) {
  return {
    viewNames: new Set(model.views.map((v) => v.name)),
    views: new Map(model.views.map((v) => [v.name, v])),
    anyTrigger: model.commands.some((c) => c.triggers.length) || model.views.some((v) => v.triggers.length),
    invoked: new Set(model.policies.flatMap((p) => p.rules.map((r) => r.command && r.command.name).filter(Boolean))),
    withDefault: new Set(model.commands.filter((c) => c.branches.some((b) => b.default)).map((c) => `${c.actor}>${c.name}`)),
  };
}

const routeIssue = (t, who, line) => {
  if (!t.route) return [];
  if (t.type === 'cli' || t.type === 'agent') return [finding('warn', 'trigger-route', `${who} gives a route for a ${t.type} trigger; only ui and endpoint triggers have one`, line)];
  return ROUTE.test(t.route) ? [] : [finding('warn', 'trigger-route', `${who} has route "${t.route}". Write METHOD /path, like POST /audits/{id}/fail.`, line)];
};

const triggerIssues = (triggers, who, line) => triggers.flatMap((t) => [
  ...(t.name ? [] : [finding('warn', 'trigger-name', `${who} has a @trigger with no name`, line)]),
  ...(TRIGGER_TYPES.includes(t.type) ? [] : [finding('warn', 'trigger-type', `${who} has a @trigger of type "${t.type || ''}". Use ${TRIGGER_TYPES.join(', ')}.`, line)]),
  ...routeIssue(t, who, line),
]);

function scenarioIssues(list, who) {
  const out = [];
  const seen = new Set();
  for (const s of list) {
    if (!s.name.trim()) out.push(finding('warn', 'scenario-name', `${who} has a scenario with no name`, s.line));
    if (!s.text.trim()) out.push(finding('warn', 'scenario-empty', `${who} has an empty scenario "${s.name}"`, s.line));
    if (seen.has(s.name)) out.push(finding('warn', 'scenario-duplicate', `${who} has two scenarios named "${s.name}"`, s.line));
    seen.add(s.name);
  }
  return out;
}

const eventStyle = (model) => (model.system && model.system.attrs['event-naming']) || 'kebab';

function namingIssues(model) {
  const style = eventStyle(model);
  if (style === 'none') return [];
  if (!NAMING[style]) return [finding('warn', 'event-naming', `Unknown event-naming "${style}". Use kebab, pascal or none.`, model.system && model.system.line)];
  return [...model.events.keys()].filter((ev) => !NAMING[style].re.test(ev)).map((ev) => finding('warn', 'event-naming', `Event "${ev}" does not match ${NAMING[style].hint}`));
}

function inputIssues(cmd, id) {
  const out = [];
  if (!cmd.on.length && !cmd.from.length) out.push(finding('info', 'command-inputs', `Command "${id}" lists no facts it needs (fine for a command that creates something)`, cmd.line));
  if (!cmd.branches.some((b) => b.emits.length)) out.push(finding('warn', 'no-events', cmd.always ? `Command "${id}" never records an event: every branch refuses, so its always events are never recorded` : `Command "${id}" never records an event; every command records at least one on its happy path`, cmd.line));
  return out;
}

function branchIssues(cmd, id, f) {
  const out = [];
  for (const b of cmd.branches) {
    if (b.default && b.reject) out.push(finding('warn', 'default-rejects', `Command "${id}" refuses on its --[default]--> branch with ${b.reject}; the default branch should record events`, b.line));
    for (const e of b.emits) {
      if (/(-rejected|Rejected)$/.test(e.event)) out.push(finding('info', 'rejection-as-event', `Command "${id}" emits "${e.event}". If nothing is recorded, write --[...]--> reject CODE instead`, b.line));
    }
  }
  if (!f.withDefault.has(`${cmd.actor}>${cmd.name}`)) out.push(finding('warn', 'missing-default', `Command "${id}" has no --[default]--> branch`, cmd.line));
  return out;
}

function factIssues(cmd, id, f) {
  const out = [];
  for (const x of cmd.on) {
    if (f.viewNames.has(x.name)) out.push(finding('error', 'on-facts', `Command "${id}" lists read model "${x.name}" in on [...]; on takes events, from takes read models`, cmd.line));
  }
  for (const x of cmd.from) {
    if (!f.viewNames.has(x.name)) out.push(finding('warn', 'from-facts', `Command "${id}" reads "${x.name}" in from [...], but no such read model is declared`, cmd.line));
    else out.push(...readIssue(cmd, id, x, f.views.get(x.name)));
  }
  return out;
}

function readIssue(cmd, id, x, view) {
  if (x.freshness === 'strong' && view.update === 'async') return [finding('warn', 'strong-async-read', `Command "${id}" reads read model "${x.name}" @strong, but ${x.name} is @update(async), so it can lag the write`, cmd.line)];
  const lag = view.update === 'inline' ? null : laggingGuard(cmd, x);
  if (lag) return [finding('warn', 'lagging-guard', `Command "${id}" decides "${lag}" from read model "${x.name}", which may lag its events, so two requests can both pass. Read the events with a * fact in on [...] and branch on count(...), or mark the read @strong if ${x.name} is updated in the same write`, cmd.line)];
  return x.freshness ? [] : [finding('info', 'freshness', `Command "${id}" reads read model "${x.name}" without @fresh<>, @eventual or @strong`, cmd.line)];
}

const names = (guard, word) => new RegExp(`(^|[^\\w-])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(guard);

function laggingGuard(cmd, read) {
  if (read.freshness === 'strong') return null;
  const key = read.alias || read.name;
  const events = cmd.on.flatMap((o) => [o.name, o.alias].filter(Boolean));
  const g = cmd.branches.find((b) => b.guard && names(b.guard, key) && !events.some((e) => names(b.guard, e)));
  return g ? g.guard : null;
}

function placementIssues(model, cmd, id) {
  const out = [];
  if (model.actorKind(cmd.actor) === 'unknown') out.push(finding('info', 'unknown-actor', `"${cmd.actor}" in "${cmd.name}" is neither a declared actor nor a system external`, cmd.line));
  if (cmd.boundary) {
    if (!model.boundaries.some((b) => b.name === cmd.boundary.name)) out.push(finding('error', 'unknown-boundary', `Command "${id}" is in boundary "${cmd.boundary.name}", which is not declared`, cmd.line));
  } else if (model.boundaries.length && !statesScope(cmd)) out.push(finding('info', 'command-boundary', `Command "${id}" does not state a boundary, a tag query or an append condition (add: in BoundaryName(key), a #tag: value query in on [...], or @append(...))`, cmd.line));
  return out;
}

function optionalOnMessage(id, f) {
  if (f.wildcard) return `Command "${id}" marks on [...] fact "${f.name}*" @optional; a * fact can already be empty, so drop @optional`;
  const args = [...(f.tags || []).map((t) => `#${t.name}: ${t.expr}`), ...(f.args ? [f.args] : [])].join(', ');
  const star = `${f.name}*${args ? `(${args})` : ''}`;
  return `Command "${id}" marks on [...] fact "${f.name}" @optional; a plain on fact must have happened. To decide on something that may not have happened, read ${star} and branch on count(${f.name}), or read a read model with from [...]`;
}

function sourceIssues(cmd, id) {
  const out = [];
  if (cmd.source && !cmd.source.system) out.push(finding('warn', 'source-system', `Command "${id}" has a @source with no system`, cmd.line));
  for (const f of cmd.on.filter((x) => x.optional)) out.push(finding('warn', 'optional-on', optionalOnMessage(id, f), cmd.line));
  return out;
}

const triggerHint = (cmd, id, f) => (f.anyTrigger && !cmd.triggers.length && !f.invoked.has(cmd.name)
  ? [finding('info', 'command-trigger', `Command "${id}" does not say what is used to reach it (add: @trigger(type=ui, name="..."))`, cmd.line)]
  : []);

const commandIssues = (model, f) => model.commands.flatMap((cmd) => {
  const id = `${cmd.actor} -> ${cmd.name}`;
  return [
    ...inputIssues(cmd, id), ...branchIssues(cmd, id, f), ...factIssues(cmd, id, f), ...placementIssues(model, cmd, id),
    ...triggerIssues(cmd.triggers, `Command "${id}"`, cmd.line), ...sourceIssues(cmd, id), ...scenarioIssues(cmd.scenarios, `Command "${id}"`), ...triggerHint(cmd, id, f),
  ];
});

function queryIssues(view) {
  const out = [];
  if (view.query && !['one', 'list', 'page'].includes(view.query.returns)) out.push(finding('warn', 'query-returns', `Read model "${view.name}" has @query returns "${view.query.returns || ''}". Use one, list or page.`, view.line));
  if (view.annotations.projection && view.triggers.length) out.push(finding('warn', 'projection-trigger', `Read model "${view.name}" is a @projection, which is never shown, but has a @trigger`, view.line));
  return out;
}

function viewIssues(model, f) {
  return model.views.flatMap((view) => [
    ...(view.sources.length ? [] : [finding('warn', 'view-sources', `Read model "${view.name}" has no source events`, view.line)]),
    ...triggerIssues(view.triggers, `Read model "${view.name}"`, view.line),
    ...queryIssues(view),
    ...scenarioIssues(view.scenarios, `Read model "${view.name}"`),
    ...view.sources.filter((s) => f.viewNames.has(s.name)).map((s) => finding('error', 'view-from-view', `Read model "${view.name}" projects from read model "${s.name}"; read models project from events`, view.line)),
    ...(view.update === 'inline' ? inlineIssues(model, view, f) : []),
  ]);
}

function recordedWhere(model, contexts) {
  const named = model.contexts.map((c) => c.name).filter((n) => contexts.has(n));
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
  const parts = [named.length ? `in ${named.length > 1 ? 'contexts' : 'context'} ${list(named)}` : '', contexts.has(undefined) ? 'outside any context' : ''].filter(Boolean);
  return `is recorded only ${parts.join(' and ')}`;
}

function inlineIssues(model, view, f) {
  const out = [];
  for (const name of new Set(view.sources.map((s) => s.name).filter((n) => !f.viewNames.has(n)))) {
    const contexts = new Set(model.events.get(name).emittedBy.map((by) => by.context));
    if (contexts.has(view.context)) continue;
    const where = contexts.size ? recordedWhere(model, contexts) : 'nothing in the model records';
    out.push(finding('warn', 'inline-foreign-event', `Read model "${view.name}" is @update(inline) but folds "${name}", which ${where}, so no write in its store updates it in the same transaction`, view.line));
  }
  return out;
}

const policyWho = (pol) => (pol.name ? pol.name : pol.trigger.readModels ? Model.policyLabel(pol) : `on "${Model.policyLabel(pol)}"`);

function policyIssues(model, f) {
  return model.policies.flatMap((pol) => {
    const who = policyWho(pol);
    return [
      ...pol.from.filter((x) => !f.viewNames.has(x.name)).map((x) => finding('warn', 'from-facts', `Policy ${who} reads "${x.name}" in from [...], but no such read model is declared`, pol.line)),
      ...(pol.trigger.event ? pol.rules.filter((r) => !r.guard).map((r) => finding('info', 'policy-guard', `Policy ${who} has an unguarded rule`, r.line)) : []),
    ];
  });
}

function contextIssues(model) {
  const out = [];
  const ctxByName = new Map(model.contexts.map((c) => [c.name, c]));
  for (const ev of model.events.values()) {
    const emitters = new Set(ev.emittedBy.map((x) => x.context).filter(Boolean));
    for (const use of ev.consumedBy) {
      if (!use.context || emitters.size === 0 || emitters.has(use.context)) continue;
      for (const from of emitters) {
        if (!ctxByName.get(from).publishes.includes(ev.name)) out.push(finding('warn', 'unpublished-event', `Context ${use.context} reads "${ev.name}" from ${from}, which does not list it in publishes`));
      }
    }
  }
  return out;
}

function serviceIssues(model) {
  return model.services.flatMap((s) => {
    const kind = serviceKind(s);
    return !kind || SERVICE_KINDS.includes(kind) ? [] : [finding('warn', 'service-kind', `Service ${s.name} has kind "${kind}". Use ${SERVICE_KINDS.join(', ')}.`, s.line)];
  });
}

function modelIssues(model) {
  const assumed = model.assumedEvents();
  return [
    ...(assumed.length ? [finding('info', 'assumed-events', `No command or policy emits: ${assumed.join(', ')}. The model assumes these facts.`)] : []),
    ...(model.boundaries.length === 0 && model.commands.length && !model.commands.some(statesScope) ? [finding('info', 'boundaries', 'No boundary declared and no command queries events by tag or states an append condition; state a boundary, a tag query or an append condition to give commands a consistency scope')] : []),
    ...linkIssues(model).map((i) => finding(i.severity, i.rule, i.message, i.line)),
  ];
}

function tagIssues(model) {
  const out = [];
  for (const d of model.declarations) {
    if (!d.tags) continue;
    const fields = new Set(d.fields.map((x) => x.name));
    for (const t of d.tags) {
      for (const n of t.fields.filter((x) => !fields.has(x))) out.push(finding('warn', 'unsourced-tag-value', `Tag "${t.name}" on event "${d.name}" reads "${n}", which the event's field list does not have. Add it to the fields or change the tag.`, d.line));
    }
  }
  const recorded = (emits, line) => emits.filter((e) => e.annotations && 'tags' in e.annotations).forEach((e) => {
    const decl = model.events.get(e.event).declared;
    out.push(finding('warn', 'tags-on-recording', decl
      ? `Event "${e.event}" has @tags where it is recorded; tags are read only from the declaration. Move them to "event ${e.event}" (line ${decl.line}).`
      : `Event "${e.event}" has @tags where it is recorded; tags are read only from a declaration. Declare it: event ${e.event} { ... } @tags(...).`, line));
  });
  for (const cmd of model.commands) for (const b of Model.recordings(cmd)) recorded(b.emits, b.line);
  for (const pol of model.policies) for (const r of pol.rules) recorded(r.emits, r.line);
  return out;
}

function tagQueryIssues(model) {
  const out = [];
  for (const cmd of model.commands.filter(hasTagQuery)) {
    const inputs = new Set([...cmd.params.map((p) => p.replace(/\?$/, '')), ...argNames(cmd.boundary && cmd.boundary.args), ...sourceKeys(cmd.annotations)]);
    for (const f of cmd.on.filter((x) => x.tags)) out.push(...factTagIssues(model, cmd, f, inputs));
  }
  return out;
}

function factTagIssues(model, cmd, f, inputs) {
  const decl = model.events.get(f.name).declared;
  const declared = ((decl && decl.tags) || []).map((t) => t.name);
  const unknown = decl
    ? f.tags.filter((t) => !declared.includes(t.name)).map((t) => finding('warn', 'unknown-tag-query', `Command "${cmd.name}" queries tag "${t.name}" of event "${f.name}", which declares ${declared.length ? `the tags ${declared.join(', ')}` : 'no tags'}. Add it to the declaration's @tags or query a declared tag.`, cmd.line))
    : [finding('warn', 'unknown-tag-query', `Command "${cmd.name}" queries tags of event "${f.name}", which is not declared. Declare it with its tags: event ${f.name} { ... } @tags(...).`, cmd.line)];
  const unsourced = f.tags.flatMap((t) => t.fields.filter((n) => !inputs.has(n)).map((n) => finding('warn', 'unsourced-tag-query', `Tag query "${t.name}" on event "${f.name}" in command "${cmd.name}" reads "${n}", which is not a command input. Add it to the parameters or compute the query from them.`, cmd.line)));
  return [...unknown, ...unsourced];
}

function appendIssues(model) {
  const cmds = model.commands.filter((c) => c.append || c.conflict);
  if (!cmds.length) return [];
  const bEvents = Model.boundaryEvents(model);
  return cmds.flatMap((cmd) => commandAppendIssues(cmd, bEvents));
}

function commandAppendIssues(cmd, bEvents) {
  const err = (msg) => finding('error', 'unknown-append-item', msg, cmd.line);
  if (!cmd.on.length && !cmd.boundary) return [err(`Command "${cmd.name}" states ${cmd.append ? '@append' : '@conflict'} but reads nothing to protect. Read the events it decides from in on [...] or state in BoundaryName(key).`)];
  const out = cmd.append || cmd.boundary || hasTagQuery(cmd) ? [] : [err(`Command "${cmd.name}" states @conflict but has no append condition to handle a conflict on. Add @append(...), a tag query or in BoundaryName(key).`)];
  const cov = Model.appendCoverage(cmd, bEvents);
  if (!cov) return out;
  const can = appendNames(cmd);
  return [
    ...out,
    ...cov.unknown.map((n) => err(`Command "${cmd.name}" names "${n}" in @append, which selects nothing it reads. It can name ${can}.`)),
    ...cov.shared.map((n) => err(`Command "${cmd.name}" names alias "${n}" in @append, which several facts in on [...] share. Give each fact its own alias. It can name ${can}.`)),
    ...guardsOutside(cmd, cov.covered),
  ];
}

function appendNames(cmd) {
  const all = [...cmd.on.flatMap((f) => (f.tags || []).map((t) => `#${t.name}`)), ...cmd.on.map((f) => f.alias).filter(Boolean), ...cmd.on.map((f) => f.name), ...(cmd.boundary ? [cmd.boundary.name] : [])];
  return [...new Set(all)].join(', ');
}

function guardsOutside(cmd, covered) {
  const left = cmd.on.filter((f) => !covered.has(f));
  const out = [];
  for (const b of cmd.branches.filter((x) => x.guard)) {
    const items = new Set(left.filter((f) => (f.alias && names(b.guard, f.alias)) || names(b.guard, f.name)).map((f) => (f.alias && names(b.guard, f.alias) ? f.alias : f.name)));
    for (const item of items) out.push(finding('warn', 'guard-outside-append', `Command "${cmd.name}" decides "${b.guard}" from "${item}", which its @append(${cmd.append.join(', ')}) leaves out, so two concurrent requests can both pass. Add it to @append, or accept the finding with a reason.`, cmd.line));
  }
  return out;
}

function returnIssues(model) {
  return model.commands.filter((c) => c.returns).flatMap((cmd) => [...unknownReturns(cmd), ...unsourcedReturns(model, cmd)]);
}

function unknownReturns(cmd) {
  const recorded = Model.recordedEvents(cmd);
  const has = recorded.size ? `records ${[...recorded].join(', ')}` : 'records nothing, because every branch refuses';
  return cmd.returns.filter((a) => !recorded.has(a.event)).map((a) => finding('error', 'unknown-return', `Command "${cmd.name}" returns "${a.event}", which it never records; it ${has}. Return an event the command records, or record it.`, cmd.line));
}

function unsourcedReturns(model, cmd) {
  const missing = new Map();
  for (const b of cmd.branches) {
    const r = Model.responseOf(cmd, b);
    if (!r || !r.alternative || !r.alternative.shape) continue;
    const carried = carriedFields(model, r.emission);
    for (const field of r.alternative.fields) {
      const key = `${r.alternative.shape}\u0000${field}`;
      if (!carried.has(field) && !missing.has(key)) missing.set(key, { shape: r.alternative.shape, event: r.alternative.event, field, guard: !b.emits.includes(r.emission) ? 'always' : b.default ? 'default' : b.guard });
    }
  }
  return [...missing.values()].map((m) => finding('warn', 'unsourced-return-field', `Command "${cmd.name}" returns field "${m.field}" of shape "${m.shape}" from "${m.event}", and the branch "${m.guard}" records "${m.event}" without it. Record the field, or drop it from the shape.`, cmd.line));
}

function carriedFields(model, emission) {
  if (emission.payload !== undefined) return new Set(emission.fields.map((f) => f.name));
  const ev = model.events.get(emission.event);
  const declared = ev && ev.declared && ev.declared.fields;
  return new Set(declared || []);
}

function awaitIssues(model) {
  const views = model.views.filter((v) => v.awaits);
  if (!views.length) return [];
  const byName = new Map();
  for (const c of model.commands) byName.set(c.name, [...(byName.get(c.name) || []), c]);
  return views.flatMap((v) => v.awaits.map((name) => awaitFinding(v, name, byName.get(name) || [])).filter(Boolean));
}

function awaitFinding(view, name, lines) {
  const who = `Read model "${view.name}" awaits "${name}"`;
  if (!lines.length) return finding('error', 'unknown-await', `${who}, but no command is named "${name}". Name a command that states @position.`, view.line);
  if (!lines.some(Model.returnsPosition)) {
    const why = lines.some((c) => c.position) ? 'returns no position, because it never records' : 'returns no position';
    return finding('error', 'unknown-await', `${who}, which ${why}. Add @position to "${name}", or name a command that records.`, view.line);
  }
  const recorded = new Set(lines.flatMap((c) => [...Model.recordedEvents(c)]));
  const sources = [...new Set(view.sources.map((s) => s.name))];
  if (sources.some((e) => recorded.has(e))) return null;
  return finding('warn', 'unrelated-await', `${who}, but it folds ${sources.join(', ') || 'nothing'} and "${name}" records ${[...recorded].join(', ')}, so the projection never moves for that write. Name a command whose events the read model folds.`, view.line);
}

function check(model) {
  const f = facts(model);
  return [...namingIssues(model), ...commandIssues(model, f), ...viewIssues(model, f), ...policyIssues(model, f), ...contextIssues(model), ...modelIssues(model), ...tagIssues(model), ...tagQueryIssues(model), ...appendIssues(model), ...returnIssues(model), ...awaitIssues(model), ...serviceIssues(model)];
}

module.exports = { coreIssues: check };

},
function (module, exports, __r) {
'use strict';


const { KINDS, NAMES } = __r(7);
const { buildBoard } = __r(8);
const { BUILDERS } = __r(9);
const Model = __r(2);

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const SKIPPED = new Set(['NO_REGIONS', 'NO_CONTEXTS']);

function entryOf(model, kind) {
  try {
    const g = kind === 'eventmodel' ? buildBoard(model) : BUILDERS[kind](model);
    const nodes = g.nodes.filter((n) => !n.repeatOf);
    return { labels: new Map([...nodes, ...(g.groups || [])].map((n) => [n.id, n.label])), kinds: new Map(nodes.map((n) => [n.id, n.kind])) };
  } catch (err) {
    if (!SKIPPED.has(err.code)) throw err;
    return null;
  }
}

function inventory(model) {
  const out = {};
  for (const kind of KINDS) {
    const entry = entryOf(model, kind);
    if (entry) out[kind] = entry;
  }
  return out;
}

const workersOf = (p) => [...new Set(p.rules.map((r) => r.worker).filter(Boolean))];

function serviceIndex(model) {
  const services = new Map();
  for (const s of model.services) services.set(s.name.toLowerCase(), slug(s.name));
  const first = new Map();
  const spellings = new Map();
  for (const p of model.policies) {
    for (const w of p.rules.map((r) => r.worker).filter((x) => x && services.has(x.toLowerCase()))) {
      const key = w.toLowerCase();
      if (!first.has(key)) first.set(key, w);
      spellings.set(services.get(key), new Set([...(spellings.get(services.get(key)) || []), w]));
    }
  }
  return {
    serviceBox: (w) => (first.has(w.toLowerCase()) ? `service:${services.get(w.toLowerCase())}` : `worker:${w}`),
    deployBox: (w) => `worker:${first.get(w.toLowerCase()) || w}`,
    spellingsOf: (id) => [...(spellings.get(id.slice('service:'.length)) || [])],
  };
}

function linkIndex(model) {
  const named = new Map();
  const own = new Set();
  const policyWorkers = new Map();
  for (const p of model.policies) {
    const ws = workersOf(p);
    if (p.name) policyWorkers.set(p.name, ws);
    for (const w of ws) {
      if (!p.name) own.add(w);
      else named.set(w, [...(named.get(w) || []), `policy:${p.name}`]);
    }
  }
  const first = (list) => { const m = new Map(); for (const x of list) if (!m.has(x.context)) m.set(x.context, x.name); return m; };
  return {
    boxesOf: (w) => { const n = named.get(w) || []; return own.has(w) || !n.length ? [...n, `pol:${w}`] : n; },
    policyWorkers,
    firstCommand: first(model.commands),
    firstView: first(model.views),
    region: model.system && model.system.regions.length ? slug(model.system.regions[0]) : null,
    ...serviceIndex(model),
  };
}

const toBoard = (ix, id) => ix.boxesOf(id.slice('worker:'.length)).map((b) => ['eventmodel', b]);

const serviceBoard = (ix, id) => [...new Set(ix.spellingsOf(id).flatMap((w) => ix.boxesOf(w)))].map((b) => ['eventmodel', b]);

function fromContainers(ix, inv, id) {
  if (id === 'sys' || /^(actor|ext):/.test(id)) return [['context', id]];
  if (id === 'api') return [['eventmodel']];
  if (id === 'store') return [['dataflow', 'log']];
  if (id.startsWith('view:')) return [['dataflow', id], ['eventmodel', id]];
  if (id.startsWith('worker:')) return [['dataflow', id], ...toBoard(ix, id)];
  if (id.startsWith('service:')) return [['context', id], ['dataflow', id], ...serviceBoard(ix, id)];
  return [];
}

function fromDataflow(ix, inv, id) {
  if (id === 'log') return [['containers', 'store']];
  if (/^(actor|ext):/.test(id)) return [['context', id]];
  if (id.startsWith('cmd:')) return [['eventmodel', id]];
  if (id.startsWith('view:')) return [['eventmodel', id], ['containers', id]];
  if (id.startsWith('worker:')) return [...toBoard(ix, id), ['containers', id]];
  if (id.startsWith('service:')) return [...serviceBoard(ix, id), ['containers', id]];
  return [];
}

function fromDeployment(ix, inv, id) {
  if (id.startsWith('region:')) return [['containers', 'sys']];
  const m = /^[^:]+:(api|shard:.+|view:.+|worker:.+)$/.exec(id);
  if (!m) return [];
  if (m[1] === 'api') return [['containers', 'api']];
  if (m[1].startsWith('shard:')) return [['eventmodel', `bnd:${m[1].slice(6)}`]];
  return [['containers', m[1].startsWith('worker:') ? ix.serviceBox(m[1].slice(7)) : m[1]]];
}

const fromContextMap = (ix, inv, id) => {
  const name = id.slice(4);
  if (ix.firstCommand.has(name)) return [['eventmodel', `cmd:${ix.firstCommand.get(name)}`]];
  return ix.firstView.has(name) ? [['eventmodel', `view:${ix.firstView.get(name)}`]] : [];
};

const BOARD_LINKS = new Map([
  ['cmd:', (ix, id) => [['dataflow', id]]],
  ['view:', (ix, id) => [['containers', id], ['dataflow', id]]],
  ['pol:', (ix, id) => [['containers', ix.serviceBox(id.slice(4))]]],
  ['policy:', (ix, id) => {
    const ws = [...new Set(ix.policyWorkers.get(id.slice(7)).map(ix.serviceBox))];
    return [...ws.map((w) => ['containers', w]), ...ws.map((w) => ['dataflow', w])];
  }],
  ['evt:', () => [['containers', 'store']]],
  ['bnd:', (ix, id) => (ix.region ? [['deployment', `${ix.region}:shard:${id.slice(4)}`]] : [])],
]);

function fromEventModel(ix, inv, id) {
  const byPrefix = BOARD_LINKS.get(id.slice(0, id.indexOf(':') + 1));
  if (byPrefix) return byPrefix(ix, id);
  const kind = inv.eventmodel.kinds.get(id);
  const label = inv.eventmodel.labels.get(id) || '';
  if (kind === 'actor') return [['context', `actor:${slug(label)}`]];
  return kind === 'external' ? [['context', `ext:${slug(label)}`]] : [];
}

const DERIVE = {
  context: (ix, inv, id) => [['containers', id]],
  containers: fromContainers,
  dataflow: fromDataflow,
  deployment: fromDeployment,
  contextmap: fromContextMap,
  eventmodel: fromEventModel,
};

const derive = (ix, inv, kind, id) => DERIVE[kind](ix, inv, id);

const linksOf = (annotations) => [].concat((annotations && annotations.link) || []).filter((l) => l && typeof l === 'object');

function elements(model, inv, ix) {
  const out = [];
  const ids = (kind, test) => (inv[kind] ? [...inv[kind].labels.keys()].filter(test) : []);
  for (const c of model.commands) out.push({ what: `command ${c.name}`, line: c.line, ranges: [[c.line, c.endLine]], links: linksOf(c.annotations), boxes: { eventmodel: [`cmd:${c.name}`], dataflow: [`cmd:${c.name}`] } });
  for (const v of model.views) {
    out.push({ what: `read model ${v.name}`, line: v.line, ranges: [[v.line, v.endLine]], links: linksOf(v.annotations), boxes: { eventmodel: [`view:${v.name}`], containers: [`view:${v.name}`], dataflow: [`view:${v.name}`], deployment: ids('deployment', (id) => id.endsWith(`:view:${v.name}`)) } });
  }
  for (const p of model.policies) {
    const names = workersOf(p);
    const boxes = [...new Set(names.map(ix.serviceBox))];
    out.push({ what: `policy ${p.name || Model.policyLabel(p)}`, line: p.line, ranges: [[p.line, p.endLine]], links: linksOf(p.annotations), boxes: {
      eventmodel: p.name ? [`policy:${p.name}`] : names.map((w) => `pol:${w}`), containers: boxes, dataflow: boxes,
      deployment: [...new Set(names.map(ix.deployBox))].flatMap((b) => ids('deployment', (id) => id.endsWith(`:${b}`))),
    } });
  }
  for (const b of model.boundaries) out.push({ what: `boundary ${b.name}`, line: b.line, ranges: [[b.line, b.line]], links: linksOf(b.annotations), boxes: { eventmodel: [`bnd:${b.name}`], deployment: ids('deployment', (id) => id.endsWith(`:shard:${b.name}`)) } });
  return out;
}

const targetOf = (link) => ({ diagram: link.to || null, node: link.node || null, url: link.url || null, label: link.label || null });

function linkMap(model) {
  const inv = inventory(model);
  const ix = linkIndex(model);
  const map = {};
  const describe = (diagram, node) => {
    const name = NAMES[diagram];
    const label = node && inv[diagram].labels.get(node);
    return label ? `${name}: ${label}` : name;
  };
  const resolve = (from, fromId, t) => {
    if (t.url) return { diagram: null, node: null, label: t.label || t.url, url: t.url };
    if (!t.diagram || !inv[t.diagram]) return null;
    if (t.node && !inv[t.diagram].labels.has(t.node)) return null;
    if (t.diagram === from && t.node === fromId) return null;
    return { diagram: t.diagram, node: t.node || null, label: t.label || describe(t.diagram, t.node), url: null };
  };
  for (const kind of Object.keys(inv)) {
    map[kind] = {};
    for (const id of inv[kind].labels.keys()) {
      const targets = derive(ix, inv, kind, id).map(([diagram, node]) => resolve(kind, id, { diagram, node })).filter(Boolean);
      if (targets.length) map[kind][id] = targets;
    }
  }
  for (const el of elements(model, inv, ix)) {
    if (!el.links.length) continue;
    for (const [kind, ids] of Object.entries(el.boxes)) {
      if (!inv[kind]) continue;
      for (const id of ids) {
        const targets = el.links.map((l) => resolve(kind, id, targetOf(l))).filter(Boolean);
        if (targets.length) map[kind][id] = targets; else delete map[kind][id];
      }
    }
  }
  return map;
}

function sourceRanges(model, kind) {
  const inv = inventory(model);
  const out = new Map();
  if (!inv[kind]) return out;
  for (const el of elements(model, inv, serviceIndex(model))) {
    for (const id of el.boxes[kind] || []) out.set(id, [...(out.get(id) || []), ...el.ranges]);
  }
  return out;
}

const linkables = (model) => [
  ...model.commands.map((c) => ({ what: `command ${c.name}`, line: c.line, links: linksOf(c.annotations) })),
  ...model.views.map((v) => ({ what: `read model ${v.name}`, line: v.line, links: linksOf(v.annotations) })),
  ...model.policies.map((p) => ({ what: `policy ${p.name || Model.policyLabel(p)}`, line: p.line, links: linksOf(p.annotations) })),
  ...model.boundaries.map((b) => ({ what: `boundary ${b.name}`, line: b.line, links: linksOf(b.annotations) })),
].filter((el) => el.links.length);

const urlProblem = (url) => (/^(https?:|\/|\.\.?\/|#)/.test(url) ? null : ['link-url', ` with url "${url}". Use an http(s) address or a path.`]);

function linkProblem(t, entry) {
  if (t.url) return urlProblem(t.url);
  if (!t.diagram) return ['link-target', ' with neither to="..." nor url="...".'];
  if (!KINDS.includes(t.diagram)) return ['link-target', ` to "${t.diagram}", which is not a diagram. Choose one of: ${KINDS.join(', ')}.`];
  const e = entry(t.diagram);
  if (!e) return ['link-target', ` to the ${NAMES[t.diagram]}, which this model cannot draw yet.`];
  if (t.node && !e.labels.has(t.node)) return ['link-target', ` to "${t.node}", which is not a box on the ${NAMES[t.diagram]}.`];
  return null;
}

function linkIssues(model) {
  const entries = new Map();
  const entry = (kind) => {
    if (!entries.has(kind)) entries.set(kind, entryOf(model, kind));
    return entries.get(kind);
  };
  const issues = [];
  for (const el of linkables(model)) {
    for (const l of el.links) {
      const problem = linkProblem(targetOf(l), entry);
      if (problem) issues.push({ severity: 'warn', rule: problem[0], message: `${el.what} has an @link${problem[1]}`, line: el.line });
    }
  }
  return issues;
}

module.exports = { linkMap, linkIssues, sourceRanges };

},
function (module, exports, __r) {
'use strict';

const KINDS = ['eventmodel', 'context', 'containers', 'dataflow', 'deployment', 'contextmap'];
const FORMATS = { svg: 'svg', mermaid: 'mmd', dot: 'dot' };
const NAMES = { eventmodel: 'event model', context: 'system context', containers: 'containers', dataflow: 'data flow', deployment: 'deployment', contextmap: 'context map' };

module.exports = { KINDS, FORMATS, NAMES };

},
function (module, exports, __r) {
'use strict';


const Model = __r(2);
const { PROFILES } = __r(4);

const LANES = ['actor', 'command', 'event'];
const LANE_LABELS = { actor: 'ACTOR', command: 'COMMAND · READ MODEL', event: 'EVENT' };
const clip = (s, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const triggerLabel = (t) => `${t.name || 'unnamed'}${t.part ? ` > ${t.part}` : ''}`;

const needsImpliedReadModel = (model, pol) => !!pol.trigger.event && !pol.from.some((f) => {
  const v = model.views.find((x) => x.name === f.name);
  return v && v.sources.some((s) => s.name === pol.trigger.event);
});

function commandGroups(model) {
  const groups = new Map();
  const bEvents = Model.boundaryEvents(model);
  for (const cmd of model.commands) {
    const key = `${cmd.actor.toLowerCase()}>${cmd.name}`;
    if (!groups.has(key)) groups.set(key, { ranges: [], actor: cmd.actor, name: cmd.name, params: cmd.params, boundary: cmd.boundary, on: [], from: [], branches: [], notes: [], triggers: [], annotations: {}, line: cmd.line, outside: new Set(), appendNotes: [], returnsNotes: [] });
    const g = groups.get(key);
    g.ranges.push([cmd.line, cmd.endLine]);
    g.on.push(...cmd.on);
    appendOf(g, cmd, bEvents);
    const ret = `returns ${Model.responseText(cmd, clip(Model.returnsText(cmd), 40))}`;
    if (ret !== 'returns ' && !g.returnsNotes.includes(ret)) g.returnsNotes.push(ret);
    g.from.push(...cmd.from);
    g.branches.push(...Model.recordings(cmd));
    g.notes.push(...(cmd.notes || []));
    g.triggers.push(...(cmd.triggers || []));
    if (!g.source && cmd.source) g.source = cmd.source;
    g.annotations = { ...g.annotations, ...(cmd.annotations || {}) };
    if (!g.boundary && cmd.boundary) g.boundary = cmd.boundary;
  }
  return [...groups.values()];
}

function orderCommands(model, cmds) {
  const emittedBy = new Map();
  cmds.forEach((c, i) => c.branches.forEach((b) => b.emits.forEach((e) => { if (!emittedBy.has(e.event)) emittedBy.set(e.event, new Set()); emittedBy.get(e.event).add(i); })));
  const viewFeeders = new Map(model.views.map((v) => [v.name, new Set(v.sources.flatMap((s) => [...(emittedBy.get(s.name) || [])]))]));
  const deps = cmds.map((c, i) => {
    const d = new Set();
    for (const f of c.on) (emittedBy.get(f.name) || []).forEach((j) => j !== i && d.add(j));
    for (const f of c.from) (viewFeeders.get(f.name) || []).forEach((j) => j !== i && d.add(j));
    return d;
  });
  const depth = new Array(cmds.length).fill(-1);
  const walk = (i, stack) => {
    if (depth[i] >= 0) return depth[i];
    if (stack.has(i)) return 0;
    stack.add(i);
    depth[i] = 1 + Math.max(-1, ...[...deps[i]].map((j) => walk(j, stack)));
    stack.delete(i);
    return depth[i];
  };
  cmds.forEach((_, i) => walk(i, new Set()));
  const bFirst = new Map();
  cmds.forEach((c, i) => { if (c.boundary && !bFirst.has(c.boundary.name)) bFirst.set(c.boundary.name, i); });
  return cmds.map((c, i) => ({ c, i })).sort((a, b) => depth[a.i] - depth[b.i] || (bFirst.get(a.c.boundary && a.c.boundary.name) ?? a.i) - (bFirst.get(b.c.boundary && b.c.boundary.name) ?? b.i) || a.i - b.i).map((x) => x.c);
}

function grid() {
  const g = { nodes: new Map(), edges: [], slices: [], occupied: new Map(), colOf: new Map(), end: 0 };
  const edgeKeys = new Set();
  g.addEdge = (from, to, kind, label = '') => {
    const key = `${from}\u0000${to}\u0000${kind}\u0000${label}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    g.edges.push({ from, to, kind, label });
  };
  g.free = (lane, from) => { let c = Math.max(0, from); while (g.occupied.has(`${lane}:${c}`)) c++; return c; };
  g.put = (id, lane, label, col, extra = {}) => {
    if (g.nodes.has(id)) return g.nodes.get(id);
    const row = g.occupied.get(`${lane}:${col}`) || 0;
    g.occupied.set(`${lane}:${col}`, row + 1);
    const n = { id, lane, label, col, row, ...extra };
    g.nodes.set(id, n);
    g.colOf.set(id, col);
    return n;
  };
  g.bump = (c) => { g.end = Math.max(g.end, c + 1); };
  g.insert = (at) => {
    for (const n of g.nodes.values()) if (n.col >= at) { n.col++; g.colOf.set(n.id, n.col); }
    for (const k of [...g.occupied.keys()].filter((k) => +k.split(':')[1] >= at).sort((x, y) => y.split(':')[1] - x.split(':')[1])) {
      const [l, c] = k.split(':'); g.occupied.set(`${l}:${+c + 1}`, g.occupied.get(k)); g.occupied.delete(k);
    }
    if (at < g.end) g.end++;
  };
  g.next = (lane, col) => {
    const at = col + 1;
    if (g.occupied.has(`${lane}:${at}`)) g.insert(at);
    return at;
  };
  return g;
}

function lookups(model) {
  const views = new Map();
  for (const v of model.views) if (!views.has(v.name)) views.set(v.name, v);
  const actors = new Map();
  for (const a of model.actors) if (!actors.has(a.name.toLowerCase())) actors.set(a.name.toLowerCase(), a);
  const boundaries = new Map();
  for (const b of model.boundaries) if (!boundaries.has(b.name)) boundaries.set(b.name, b);
  const assumed = (name) => !(model.events.get(name) || { emittedBy: [] }).emittedBy.length;
  return {
    views, actors, boundaries, assumed,
    declaredEv: (name) => assumed(name) && !!(model.events.get(name) || {}).declared,
    declaredSub: (name) => { const ctx = model.events.get(name).declared.context; return ctx ? `declared · ${ctx}` : 'declared'; },
    viewLabel: (name) => { const v = views.get(name); return v ? `${name}(${v.params.join(', ')})` : name; },
  };
}

const commandNotes = (cmd, checks, rejects) => [
  ...(cmd.source && cmd.source.system ? [`translates from ${clip(`${cmd.source.system} ${cmd.source.version || ''}`.trim(), 30)}`] : []),
  ...(checks.length ? [`checks ${checks.join(', ')}`] : []),
  ...(rejects.length ? [`rejects ${clip(rejects.join(', '), 40)}`] : []),
  ...cmd.appendNotes,
  ...cmd.returnsNotes,
];

function appendOf(g, cmd, bEvents) {
  const cov = Model.appendCoverage(cmd, bEvents);
  if (cov) for (const f of cmd.on) if (!cov.covered.has(f)) g.outside.add(f);
  const note = appendNote(cmd);
  if (note && !g.appendNotes.includes(note)) g.appendNotes.push(note);
}

const appendNote = (cmd) => [cmd.append && `append ${cmd.append.join(', ')}`, cmd.conflict && (cmd.conflict.action === 'retry' ? `retry ${cmd.conflict.limit}` : 'fail')].filter(Boolean).join('; ');

const rejectsOf = (cmd) => [...new Set(cmd.branches.map((b) => b.reject).filter(Boolean))];

const checkLabel = (h, f, outside) => `${f.name}${f.wildcard ? '*' : ''}${h.assumed(f.name) ? (h.declaredEv(f.name) ? ' (declared)' : ' (assumed)') : ''}${outside ? ' (not in append)' : ''}`;

const triggerArrow = (cmd) => (cmd.triggers.length ? clip(`${triggerLabel(cmd.triggers[0])}${cmd.triggers.length > 1 ? ` +${cmd.triggers.length - 1}` : ''}`, 32) : '');

function placeCommands(model, g, h, cmds) {
  cmds.forEach((cmd, col) => {
    const kind = model.actorKind(cmd.actor);
    const declared = h.actors.get(cmd.actor.toLowerCase());
    const actor = g.put(`actor:${cmd.name}`, 'actor', declared ? declared.name : cmd.actor, col, { kind: kind === 'external' ? 'external' : 'actor', ranges: cmd.ranges.map(([from]) => [from, from]) });
    const planned = !!cmd.annotations.planned;
    const slice = kind === 'external' ? 'translation' : 'state change';
    const c = g.put(`cmd:${cmd.name}`, 'command', `${cmd.name}(${cmd.params.join(', ')})`, col, { kind: 'command', sub: planned ? 'planned' : slice, slice, planned, ranges: cmd.ranges, notes: commandNotes(cmd, [], rejectsOf(cmd)), fullNotes: cmd.notes, checks: [] });
    g.addEdge(actor.id, c.id, 'triggers', triggerArrow(cmd));
    g.bump(col);
  });
}

function hangEvents(g, cmds) {
  const membersOf = new Map();
  for (const cmd of cmds) {
    const c = g.nodes.get(`cmd:${cmd.name}`);
    const members = [`actor:${cmd.name}`, c.id];
    for (const br of cmd.branches) members.push(...hangBranch(g, c, br));
    membersOf.set(cmd, members);
  }
  return membersOf;
}

function hangBranch(g, c, br) {
  return br.emits.map((em) => {
    const id = `evt:${em.event}`;
    if (!g.nodes.has(id)) g.put(id, 'event', em.event, c.col, { kind: 'event', indent: 26, sub: br.default ? '' : br.always ? 'always' : `if ${clip(br.guard, 30)}`, owner: c.id });
    const own = g.nodes.get(id).owner === c.id;
    g.addEdge(c.id, id, own ? 'tree' : 'emits', own || br.default ? '' : br.always ? 'always' : clip(br.guard, 24));
    return id;
  });
}

function viewNotes(h, view) {
  const notes = [];
  const unemitted = [...new Set(view.sources.map((s) => s.name).filter(h.assumed))].map((n) => (h.declaredEv(n) ? `${n} (declared)` : n));
  if (unemitted.length) notes.push(`from ${clip(unemitted.join(', '), 40)}`);
  if (view.triggers.length) notes.push(`read in ${clip(view.triggers.map(triggerLabel).join(', '), 36)}`);
  if (view.awaits) notes.push(`awaits ${clip(view.awaits.join(', '), 40)}`);
  return notes;
}

function placeViews(model, g, h) {
  for (const view of model.views) {
    const srcCols = view.sources.map((s) => g.colOf.get(`evt:${s.name}`)).filter((c) => c !== undefined);
    const col = srcCols.length ? g.next('command', Math.max(...srcCols)) : g.free('command', g.end);
    const planned = !!view.annotations.planned;
    const v = g.put(`view:${view.name}`, 'command', h.viewLabel(view.name), col, { kind: 'view', sub: planned ? 'planned' : 'state view', slice: 'state view', planned, ranges: [[view.line, view.endLine]], fullNotes: view.notes, notes: [] });
    v.notes.push(...viewNotes(h, view));
    for (const s of view.sources) if (g.nodes.has(`evt:${s.name}`)) g.addEdge(`evt:${s.name}`, v.id, 'projects');
    g.bump(col);
    g.slices.push({ type: 'state view', name: view.name, nodes: [v.id, ...view.sources.map((s) => `evt:${s.name}`).filter((id) => g.nodes.has(id))] });
  }
}

const readModel = (g, h, name) => {
  if (!g.nodes.has(`view:${name}`)) { const col = g.free('command', g.end); g.put(`view:${name}`, 'command', h.viewLabel(name), col, { kind: 'view', declared: false, sub: 'not declared' }); g.bump(col); }
  return g.nodes.get(`view:${name}`);
};

const readLabel = (f) => [f.freshness ? `fresh ${f.freshness}` : '', f.optional ? 'may be empty' : ''].filter(Boolean).join(', ');

function placeReads(g, h, cmds) {
  for (const cmd of cmds) for (const f of cmd.from) g.addEdge(readModel(g, h, f.name).id, `cmd:${cmd.name}`, 'reads', readLabel(f));
}

const decideLabel = (f, outside = false) => {
  const w = /(?:^|,)\s*window:\s*([^,]+)/.exec(f.args || '');
  return [f.wildcard ? '*' : '', ...(f.tags || []).map((t) => `#${t.name}`), w ? `window ${w[1].trim()}` : '', f.alias ? `as ${f.alias}` : '', outside ? 'not in append' : ''].filter(Boolean).join(', ');
};

function placeDecides(g, h, cmds) {
  for (const cmd of cmds) {
    const c = g.nodes.get(`cmd:${cmd.name}`);
    const byEvent = new Map();
    for (const f of cmd.on) (byEvent.get(f.name) || byEvent.set(f.name, []).get(f.name)).push(decideLabel(f, cmd.outside.has(f)));
    for (const [name, labels] of byEvent) if (g.nodes.has(`evt:${name}`)) g.addEdge(`evt:${name}`, c.id, 'decides', [...new Set(labels.filter(Boolean))].join('; '));
    c.checks = [...new Set(cmd.on.filter((f) => !g.nodes.has(`evt:${f.name}`)).map((f) => checkLabel(h, f, cmd.outside.has(f))))];
    c.notes = commandNotes(cmd, c.checks, rejectsOf(cmd));
  }
}

function triggerEvent(g, h, name) {
  const eid = `evt:${name}`;
  if (g.nodes.has(eid)) return eid;
  const col = g.free('event', g.end);
  g.put(eid, 'event', name, col, h.declaredEv(name) ? { kind: 'event', declared: true, sub: h.declaredSub(name) } : { kind: 'event', assumed: true, sub: 'assumed' });
  g.bump(col);
  return eid;
}

function impliedReadModel(g, event, eid, ranges) {
  const id = `implied:${event}`;
  const gate = g.nodes.get(id) || g.put(id, 'command', event, g.next('command', g.colOf.get(eid)), { kind: 'view', implied: true, sub: 'implied read model', ranges: [] });
  gate.ranges.push(...ranges);
  g.bump(gate.col);
  return gate;
}

function gateOf(model, g, h, pol, reads, ranges, todo) {
  if (pol.trigger.schedule) {
    const id = `timer:${pol.trigger.schedule}`;
    const timer = g.nodes.get(id) || g.put(id, 'actor', pol.trigger.schedule, g.free('actor', g.end), { kind: 'timer' });
    g.bump(timer.col);
    return timer;
  }
  if (!pol.trigger.event) return undefined;
  const eid = triggerEvent(g, h, pol.trigger.event);
  const fed = reads.find((r, k) => !needsImpliedReadModel(model, { ...pol, from: [pol.from[k]] }));
  if (!fed && !todo) return g.nodes.get(eid);
  const gate = fed ? fed.node : impliedReadModel(g, pol.trigger.event, eid, ranges);
  g.addEdge(eid, gate.id, 'projects');
  return gate;
}

const ruleBoxId = (pol, rule, i) => (pol.name ? `policy:${pol.name}` : rule.worker ? `pol:${rule.worker}` : `auto:${pol.line}:${i}`);

function processorSub(pol, rule) {
  if (pol.annotations.planned) return 'planned';
  if (pol.name) return [...new Set(pol.rules.map((r) => r.worker || 'automation'))].join(', ');
  return rule.worker ? 'automation' : 'unnamed processor';
}

const processorName = (pol, rule) => pol.name || rule.worker || 'automation';

function placeProcessor(g, r) {
  const { pol, rule, i, gate, reads, placed, ranges } = r;
  const wid = ruleBoxId(pol, rule, i);
  const after = Math.max(-1, ...[gate, ...reads.map((x) => x.node), ...placed.map((id) => g.nodes.get(id))].filter(Boolean).map((n) => n.col));
  if (!g.nodes.has(wid)) placed.push(wid);
  const sub = processorSub(pol, rule);
  const w = g.nodes.get(wid) || g.put(wid, 'actor', processorName(pol, rule), g.next('actor', after), { kind: 'policy', sub, slice: 'automation', planned: !!pol.annotations.planned, fullNotes: pol.notes, notes: [] });
  if (!pol.name || i === 0) (w.ranges = w.ranges || []).push(...ranges);
  g.bump(w.col);
  return w;
}

function wireInputs(g, w, reads, gate, guard) {
  for (const x of reads) g.addEdge(x.node.id, w.id, 'reads', [x.label, x.node === gate ? guard : ''].filter(Boolean).join(', '));
  if (gate && !reads.some((x) => x.node === gate)) g.addEdge(gate.id, w.id, gate.kind === 'view' ? 'reads' : 'triggers', guard);
}

function placeRuleCommand(g, r, w, at, ruleGuard) {
  const { pol, rule, placed, members } = r;
  if (!rule.command) return;
  const label = pol.name ? ruleGuard : clip(rule.command.args, 24);
  const cid = `cmd:${rule.command.name}`;
  if (!g.nodes.has(cid)) { const col = g.next('command', at); g.put(cid, 'command', `${rule.command.name}()`, col, { kind: 'command', declared: false, sub: 'not modeled' }); g.bump(col); placed.push(cid); }
  g.addEdge(w.id, cid, 'invokes', label);
  members.push(cid);
}

function placeRuleEvents(g, r, w, at, label) {
  const { rule, placed, members } = r;
  for (const em of rule.emits) {
    const id = `evt:${em.event}`;
    if (!g.nodes.has(id)) { const col = g.next('event', at); g.put(id, 'event', em.event, col, { kind: 'event' }); g.bump(col); placed.push(id); }
    g.addEdge(w.id, id, 'emits', label);
    members.push(id);
  }
}

const ruleMembers = (pol, gate, w) => [...(pol.trigger.event ? [`evt:${pol.trigger.event}`] : []), ...(gate ? [gate.id] : []), w.id];

const sliceName = (pol, rule) => pol.name || rule.worker || Model.policyLabel(pol);

function placeRule(model, g, r) {
  const { pol, rule, gate, reads, placed } = r;
  const w = placeProcessor(g, r);
  const ruleGuard = clip(rule.guard || '', 24);
  const at = pol.name ? Math.max(w.col, ...placed.map((id) => g.nodes.get(id).col)) : w.col;
  wireInputs(g, w, reads, gate, pol.name ? '' : ruleGuard);
  r.members = ruleMembers(pol, gate, w);
  placeRuleCommand(g, r, w, at, ruleGuard);
  placeRuleEvents(g, r, w, at, pol.name ? ruleGuard : '');
  g.slices.push({ type: 'automation', name: sliceName(pol, rule), nodes: [...new Set(r.members)] });
}

function placePolicies(model, g, h, todo) {
  const siblings = new Map();
  for (const pol of model.policies) {
    const ranges = [[pol.line, pol.endLine]];
    const reads = pol.from.map((f) => ({ node: readModel(g, h, f.name), label: f.freshness ? `fresh ${f.freshness}` : '' }));
    const gate = gateOf(model, g, h, pol, reads, ranges, todo);
    const sibKey = gate ? gate.id : reads.map((x) => x.node.id).join(',');
    if (!siblings.has(sibKey)) siblings.set(sibKey, []);
    const placed = siblings.get(sibKey);
    pol.rules.forEach((rule, i) => placeRule(model, g, { pol, rule, i, gate, reads, placed, ranges }));
  }
}

const repeatSub = (o) => (o.sub && Object.keys(dashFlags(o)).length ? `repeat · ${o.sub}` : 'repeat');

const dashFlags = (o) => Object.fromEntries(['assumed', 'declared', 'implied', 'planned'].filter((k) => o[k] || (k === 'declared' && o[k] === false)).map((k) => [k, o[k]]));

const repeatsTarget = (e, to) => e.kind === 'invokes' || e.kind === 'emits' || to.kind === 'policy';

const sideOf = (g, e) => {
  if (e.kind === 'emits' && g.nodes.get(e.from).kind === 'command') return 'hang';
  return repeatsTarget(e, g.nodes.get(e.to)) ? 'out' : 'in';
};

function backwardGroups(g) {
  const col = (id) => g.nodes.get(id).col;
  const groups = new Map();
  for (const e of g.edges.filter((x) => col(x.from) > col(x.to))) {
    const side = sideOf(g, e);
    const key = `${side}>${side === 'in' ? e.to : e.from}`;
    (groups.get(key) || groups.set(key, []).get(key)).push({ e, side });
  }
  return [...groups.values()];
}

const repeatFields = (o, hang) => ({ kind: o.kind, repeatOf: o.id, sub: repeatSub(o), ...dashFlags(o), ...(hang ? { indent: 26 } : {}) });

function placeGroup(g, list, repeatId) {
  const { e: first, side } = list[0];
  const anchor = g.nodes.get(side === 'in' ? first.to : first.from);
  const at = side === 'out' ? anchor.col + 1 : anchor.col;
  if (side !== 'hang') g.insert(at);
  const end = side === 'in' ? 'from' : 'to';
  const made = new Map();
  for (const { e } of list) {
    const o = g.nodes.get(e[end]);
    if (!made.has(o.id)) made.set(o.id, g.put(repeatId(o.id), o.lane, o.label, at, repeatFields(o, side === 'hang')));
    e[end] = made.get(o.id).id;
  }
  g.bump(at);
}

function placeRepeats(g) {
  let n = 0;
  for (const list of backwardGroups(g)) placeGroup(g, list, (id) => `rep:${n++}:${id}`);
}

const originalId = (id) => (id.startsWith('rep:') ? id.replace(/^rep:\d+:/, '') : id);

const shardNote = (h, name) => {
  const b = h.boundaries.get(name);
  const key = b && b.annotations.partition && b.annotations.partition.shardKey;
  return key ? `shard by ${key}` : null;
};

function boundaryGroups(g, h, cmds, membersOf) {
  const byBoundary = new Map();
  for (const cmd of cmds) {
    if (!cmd.boundary) continue;
    const name = cmd.boundary.name;
    if (!byBoundary.has(name)) byBoundary.set(name, { id: `bnd:${name}`, label: `${name}(${cmd.boundary.args})`, kind: 'boundary', members: new Set() });
    const grp = byBoundary.get(name);
    grp.members.add(`cmd:${cmd.name}`);
    for (const id of membersOf.get(cmd)) if (g.nodes.get(id).owner === `cmd:${cmd.name}`) grp.members.add(id);
    const sub = shardNote(h, name);
    if (sub) grp.sub = sub;
  }
  return [...byBoundary.values()].map((grp) => ({ ...grp, members: [...grp.members] }));
}

function layoutBoard(model, todo) {
  const g = grid();
  const h = lookups(model);
  const cmds = orderCommands(model, commandGroups(model));
  placeCommands(model, g, h, cmds);
  const membersOf = hangEvents(g, cmds);
  placeViews(model, g, h);
  placeReads(g, h, cmds);
  placePolicies(model, g, h, todo);
  placeDecides(g, h, cmds);
  placeRepeats(g);
  for (const cmd of cmds) g.slices.push({ type: model.actorKind(cmd.actor) === 'external' ? 'translation' : 'state change', name: cmd.name, nodes: [...new Set(membersOf.get(cmd))] });
  const list = [...g.nodes.values()];
  const cols = Math.max(...list.map((n) => n.col)) + 1;
  return { title: model.system ? model.system.name : 'eventline model', lanes: LANES, nodes: list, edges: g.edges, slices: g.slices, groups: boundaryGroups(g, h, cmds, membersOf), cols };
}

function unusedReadModelIds(model) {
  const used = new Set();
  for (const cmd of model.commands) for (const f of cmd.from) used.add(`view:${f.name}`);
  for (const v of model.views) if ((v.triggers || []).length) used.add(`view:${v.name}`);
  for (const pol of model.policies) for (const f of pol.from) used.add(`view:${f.name}`);
  const out = new Set();
  for (const v of model.views) {
    const id = `view:${v.name}`;
    if (!used.has(id)) out.add(id);
  }
  return out;
}

function pruneBoard(board, model) {
  const drop = unusedReadModelIds(model);
  if (drop.size === 0) return board;
  const nodes = board.nodes.filter((n) => !drop.has(n.id));
  const edges = board.edges.filter((e) => !drop.has(e.from) && !drop.has(e.to));
  const groups = board.groups.map((g) => ({ ...g, members: g.members.filter((id) => !drop.has(id)) })).filter((g) => g.members.length > 0);
  const slices = board.slices.map((s) => ({ ...s, nodes: s.nodes.filter((id) => !drop.has(id)) })).filter((s) => s.nodes.length > 0);
  const cols = nodes.length ? Math.max(...nodes.map((n) => n.col)) + 1 : 0;
  return { ...board, nodes, edges, groups, slices, cols };
}

const boards = new WeakMap();

function buildBoard(model, opts = {}) {
  const profile = opts.profile || 'core';
  if (!PROFILES.includes(profile)) throw new Error(`Unknown profile "${profile}". Choose one of: ${PROFILES.join(', ')}`);
  const showUnused = opts.showUnused !== false;
  if (!boards.has(model)) boards.set(model, new Map());
  const cache = boards.get(model);
  const key = `${profile}|${showUnused}`;
  if (!cache.has(key)) {
    const fullKey = `${profile}|true`;
    if (!cache.has(fullKey)) cache.set(fullKey, layoutBoard(model, profile !== 'core'));
    if (!showUnused) cache.set(key, pruneBoard(cache.get(fullKey), model));
  }
  return cache.get(key);
}

function boardToGraph(board) {
  return {
    title: `${board.title} event model`,
    direction: 'LR',
    nodes: board.nodes.filter((n) => !n.repeatOf).map((n) => ({ id: n.id, label: n.label, kind: n.kind, sub: n.sub || '' })),
    edges: board.edges.map((e) => ({ from: originalId(e.from), to: originalId(e.to), label: e.label || '', style: e.kind === 'reads' ? 'dashed' : e.kind === 'decides' ? 'dotted' : 'solid' })),
    groups: board.groups.map((g) => ({ id: g.id, label: g.label, members: g.members })),
  };
}

module.exports = { buildBoard, boardToGraph, decideLabel, originalId, needsImpliedReadModel, LANES, LANE_LABELS };

},
function (module, exports, __r) {
'use strict';

const Model = __r(2);
const { serviceTeam, serviceKind } = __r(10);
const { SERVICE_KINDS } = __r(11);


const short = (list, n = 3) => {
  const u = [...new Set(list)];
  return u.length <= n ? u.join(', ') : `${u.slice(0, n).join(', ')} +${u.length - n}`;
};
const cacheOf = (view) => {
  const key = Object.keys(view.annotations).find((k) => /cache/i.test(k));
  return key ? view.annotations[key] : null;
};
const eventsOf = (cmd) => Model.recordings(cmd).flatMap((b) => b.emits.map((e) => e.event));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const modeOf = (view) => (view.update === 'inline' ? 'inline' : view.update === 'async' ? 'async projector' : '');
const cacheText = (c) => (c ? `cache ttl ${c.ttl || '?'}` : '');

function subtitle(model) {
  const s = model.system;
  if (!s) return '';
  return [s.slo.length ? `slo ${s.slo.join(', ')}` : '', s.regions.length ? `regions ${s.regions.join(', ')}` : '', s.dataClassification.length ? `data ${s.dataClassification.join(', ')}` : ''].filter(Boolean).join('   ·   ');
}

function serviceSub(service, schedule) {
  const kind = serviceKind(service);
  const team = serviceTeam(service);
  const what = [SERVICE_KINDS.includes(kind) ? kind : '', team ? `team ${team}` : ''].filter(Boolean).join(', ') || 'service';
  return `${what}${schedule ? `, runs ${schedule}` : ''}`;
}

function people(model) {
  const actors = new Map();
  const externals = new Map();
  const sysExternals = model.system ? model.system.externals : [];
  const extFor = (name) => sysExternals.find((e) => name.toLowerCase() === e.name.toLowerCase() || name.toLowerCase().startsWith(e.name.toLowerCase() + '-'));

  for (const a of model.actors) actors.set(a.name.toLowerCase(), { id: `actor:${slug(a.name)}`, label: a.name, sub: a.attributes.auth ? `auth ${a.attributes.auth}` : 'actor', kind: 'actor', commands: [] });
  for (const a of (model.services || [])) actors.set(a.name.toLowerCase(), { id: `service:${slug(a.name)}`, label: a.name, sub: serviceSub(a), kind: 'service', commands: [] });
  for (const e of sysExternals) externals.set(e.name.toLowerCase(), { id: `ext:${slug(e.name)}`, label: e.name, sub: e.role || 'external system', kind: 'external', inbound: [] });

  for (const cmd of model.commands) {
    const kind = model.actorKind(cmd.actor);
    if (kind === 'external') {
      const e = extFor(cmd.actor);
      externals.get(e.name.toLowerCase()).inbound.push(cmd.name);
    } else {
      const k = cmd.actor.toLowerCase();
      if (!actors.has(k)) actors.set(k, { id: `actor:${slug(cmd.actor)}`, label: cmd.actor, sub: 'not declared', kind: kind === 'service' ? 'service' : 'actor', commands: [] });
      actors.get(k).commands.push(cmd.name);
    }
  }
  return { actors: [...actors.values()], externals: [...externals.values()] };
}

function context(model) {
  const sysName = model.system ? model.system.name : 'System';
  const { actors, externals } = people(model);
  const nodes = [{ id: 'sys', label: sysName, sub: 'software system', kind: 'system' }];
  const edges = [];
  for (const a of actors) {
    nodes.push({ id: a.id, label: a.label, sub: a.sub, kind: 'actor' });
    edges.push({ from: a.id, to: 'sys', label: a.commands.length ? short(a.commands, 3) : 'no commands' });
  }
  for (const e of externals) {
    nodes.push({ id: e.id, label: e.label, sub: e.sub, kind: 'external' });
    if (e.inbound.length) edges.push({ from: e.id, to: 'sys', label: short(e.inbound, 3) });
    else edges.push({ from: 'sys', to: e.id, label: 'depends on' });
  }
  return { title: `${sysName} · system context`, subtitle: subtitle(model), direction: 'LR', nodes, edges, groups: [] };
}

function workersOf(model) {
  const w = new Map();
  for (const p of model.policies) {
    for (const r of p.rules) {
      if (!r.worker) continue;
      if (!w.has(r.worker)) w.set(r.worker, { triggers: [], schedules: [], reads: [], commands: [], emits: [] });
      const x = w.get(r.worker);
      if (p.trigger.event) x.triggers.push(p.trigger.event);
      else if (p.trigger.schedule) x.schedules.push(p.trigger.schedule);
      x.reads.push(...p.from.map((f) => f.name));
      if (r.command) x.commands.push(r.command.name);
      x.emits.push(...r.emits.map((e) => e.event));
    }
  }
  return w;
}

function containers(model) {
  const sysName = model.system ? model.system.name : 'System';
  const { actors, externals } = people(model);
  const nodes = [];
  const edges = [];
  const inside = [];
  const keys = model.boundaries.map((b) => b.annotations.partition && b.annotations.partition.shardKey).filter(Boolean);

  const boxes = new Map();
  for (const a of actors) {
    const box = { id: a.id, label: a.label, sub: a.sub, kind: 'actor' };
    nodes.push(box);
    boxes.set(a.id, box);
    if (a.commands.length) edges.push({ from: a.id, to: 'api', label: short(a.commands, 3) });
  }
  const nCmd = new Set(model.commands.map((c) => c.name)).size;
  nodes.push({ id: 'api', label: 'Command API', sub: `${nCmd} command${nCmd === 1 ? '' : 's'}`, kind: 'process' });
  nodes.push({ id: 'store', label: 'Event store', sub: keys.length ? `partitioned by ${short(keys, 3)}` : 'append only', kind: 'store' });
  inside.push('api', 'store');
  const appended = new Set(model.commands.flatMap(eventsOf));
  edges.push({ from: 'api', to: 'store', label: `append ${appended.size} event types` });

  for (const v of model.views) {
    const id = `view:${v.name}`;
    nodes.push({ id, label: v.name, sub: ['read model', modeOf(v), cacheText(cacheOf(v))].filter(Boolean).join(', '), kind: 'cache' });
    inside.push(id);
    const inline = v.update === 'inline' ? v.sources.map((s) => s.name).filter((e) => appended.has(e)) : [];
    edges.push(inline.length ? { from: 'api', to: id, label: `inline: ${short(inline, 2)}` } : { from: 'store', to: id, label: short(v.sources.map((s) => s.name), 2) });
    if (model.commands.some((cmd) => cmd.from.some((f) => f.name === v.name))) edges.push({ from: id, to: 'api', label: 'read', style: 'dashed', weak: true });
  }
  for (const [name, w] of workersOf(model)) {
    const svc = (model.services || []).find((s) => s.name.toLowerCase() === name.toLowerCase());
    const id = svc ? `service:${slug(name)}` : `worker:${name}`;
    if (svc) boxes.get(id).sub = serviceSub(svc, w.schedules[0]);
    else nodes.push({ id, label: name, sub: w.schedules.length ? `runs ${w.schedules[0]}` : 'async worker', kind: 'worker' });
    inside.push(id);
    if (w.triggers.length) edges.push({ from: 'store', to: id, label: short(w.triggers, 2) });
    else if (w.commands.length || w.emits.length) edges.push({ from: 'api', to: id, label: 'invoke', style: 'dashed', weak: true });
    for (const v of new Set(w.reads)) edges.push({ from: `view:${v}`, to: id, label: 'read', style: 'dashed', weak: true });
    if (w.commands.length && !(svc && edges.some((e) => e.from === id && e.to === 'api' && e.label === short(w.commands, 2)))) edges.push({ from: id, to: 'api', label: short(w.commands, 2), weak: true });
    if (w.emits.length) edges.push({ from: id, to: 'store', label: short(w.emits, 2), weak: true });
  }
  for (const e of externals) {
    if (e.inbound.length) {
      nodes.push({ id: e.id, label: e.label, sub: e.sub, kind: 'external' });
      edges.push({ from: e.id, to: 'api', label: short(e.inbound, 2) });
    } else nodes.push({ id: e.id, label: e.label, sub: `${e.sub} · system dependency`, kind: 'external', side: 'right' });
  }
  const regions = model.system && model.system.regions.length ? ` (${model.system.regions.join(', ')})` : '';
  return { title: `${sysName} · containers`, subtitle: subtitle(model), direction: 'LR', nodes, edges, groups: [{ id: 'sys', label: `${sysName}${regions}`, members: inside }] };
}

const workerBox = (model, name) => (model.services.some((s) => s.name.toLowerCase() === name.toLowerCase()) ? `service:${slug(name)}` : `worker:${name}`);

function recorderIndex(model, workers) {
  const index = new Map();
  const put = (event, id) => {
    if (!index.has(event)) index.set(event, new Set());
    index.get(event).add(id);
  };
  for (const cmd of model.commands) for (const e of eventsOf(cmd)) put(e, `cmd:${cmd.name}`);
  for (const [name, w] of workers) for (const e of w.emits) put(e, workerBox(model, name));
  return index;
}

function inlineFeeds(v, recorders) {
  const from = new Map();
  const rest = [];
  for (const e of new Set(v.sources.map((s) => s.name))) {
    const ids = recorders.get(e);
    if (!ids) { rest.push(e); continue; }
    for (const id of ids) from.set(id, [...(from.get(id) || []), e]);
  }
  const edges = [...from].map(([id, events]) => ({ from: id, to: `view:${v.name}`, label: short(events, 2) }));
  if (rest.length) edges.push({ from: 'log', to: `view:${v.name}`, label: short(rest, 2) });
  return edges;
}

function dataflow(model) {
  const sysName = model.system ? model.system.name : 'System';
  const { actors, externals } = people(model);
  const nodes = [];
  const edges = [];
  const boxes = new Map();
  for (const a of actors) {
    const box = { id: a.id, label: a.label, sub: a.sub, kind: 'actor' };
    nodes.push(box);
    boxes.set(a.id, box);
  }
  for (const e of externals) nodes.push({ id: e.id, label: e.label, sub: e.sub, kind: 'external' });
  nodes.push({ id: 'log', label: 'Event log', sub: 'data store, append only', kind: 'store' });

  const seen = new Set();
  for (const cmd of model.commands) {
    if (!seen.has(cmd.name)) {
      seen.add(cmd.name);
      nodes.push({ id: `cmd:${cmd.name}`, label: `${cmd.name}()`, sub: 'command', kind: 'process' });
    }
    const kind = model.actorKind(cmd.actor);
    const who = kind === 'external' ? externals.find((e) => cmd.actor.toLowerCase().startsWith(e.label.toLowerCase())) : actors.find((a) => a.label.toLowerCase() === cmd.actor.toLowerCase());
    if (who) edges.push({ from: who.id, to: `cmd:${cmd.name}`, label: cmd.params.join(', ') });
    edges.push({ from: `cmd:${cmd.name}`, to: 'log', label: short(eventsOf(cmd), 2) });
    if (cmd.on.length) edges.push({ from: 'log', to: `cmd:${cmd.name}`, label: short(cmd.on.map((f) => f.name), 2), style: 'dashed', weak: true });
    for (const f of cmd.from) edges.push({ from: `view:${f.name}`, to: `cmd:${cmd.name}`, label: 'read', style: 'dashed', weak: true });
  }
  const workers = workersOf(model);
  const recorders = model.views.some((v) => v.update === 'inline') ? recorderIndex(model, workers) : null;
  for (const v of model.views) {
    nodes.push({ id: `view:${v.name}`, label: v.name, sub: ['data store, read model', modeOf(v)].filter(Boolean).join(', '), kind: 'view' });
    if (v.update === 'inline') edges.push(...inlineFeeds(v, recorders));
    else edges.push({ from: 'log', to: `view:${v.name}`, label: short(v.sources.map((s) => s.name), 2) });
  }
  for (const [name, w] of workers) {
    const svc = (model.services || []).find((s) => s.name.toLowerCase() === name.toLowerCase());
    const id = svc ? `service:${slug(name)}` : `worker:${name}`;
    if (svc) boxes.get(id).sub = serviceSub(svc, w.schedules[0]);
    else nodes.push({ id, label: name, sub: w.schedules.length ? `process, ${w.schedules[0]}` : 'process, async', kind: 'worker' });
    if (w.triggers.length) edges.push({ from: 'log', to: id, label: short(w.triggers, 2) });
    for (const v of new Set(w.reads)) edges.push({ from: `view:${v}`, to: id, label: 'read', style: 'dashed', weak: true });
    for (const c of [...new Set(w.commands)]) {
      if (!seen.has(c)) { seen.add(c); nodes.push({ id: `cmd:${c}`, label: `${c}()`, sub: 'command, not modeled', kind: 'process', declared: false }); }
      edges.push({ from: id, to: `cmd:${c}`, label: 'issues', weak: true });
    }
    if (w.emits.length) edges.push({ from: id, to: 'log', label: short(w.emits, 2), weak: true });
  }
  const known = new Set(nodes.map((n) => n.id));
  const flows = edges.filter((e) => known.has(e.from) && known.has(e.to));
  const connected = new Set(flows.flatMap((e) => [e.from, e.to]));
  return { title: `${sysName} · data flow`, subtitle: `${subtitle(model)}   ·   dashed = a command reads existing facts or a read model`, direction: 'LR', nodes: nodes.filter((n) => connected.has(n.id)), edges: flows, groups: [] };
}

function boundaryIndex(model) {
  const byName = new Map();
  model.boundaries.forEach((b, i) => byName.set(b.name, [...(byName.get(b.name) || []), i]));
  const commandsOf = new Map();
  const feedersOf = new Map();
  for (const c of model.commands) {
    if (!c.boundary) continue;
    commandsOf.set(c.boundary.name, [...(commandsOf.get(c.boundary.name) || []), c.name]);
    for (const e of eventsOf(c)) {
      if (!feedersOf.has(e)) feedersOf.set(e, new Set());
      for (const i of byName.get(c.boundary.name) || []) feedersOf.get(e).add(i);
    }
  }
  return { commandsOf, feedersOf };
}

function feeders(ctx, events) {
  if (!ctx.scoped) return [];
  const found = new Set(events.flatMap((e) => [...(ctx.index.feedersOf.get(e) || [])]));
  return [...found].sort((a, b) => a - b).filter((i) => ctx.isLive(i)).map((i) => ctx.model.boundaries[i]);
}

const regionCountOf = (b, all) => {
  const n = parseInt(b.annotations.cost && b.annotations.cost.regions, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, all) : all;
};

const shardSub = (b, count) => {
  const cost = b.annotations.cost || {};
  const key = b.annotations.partition && b.annotations.partition.shardKey;
  return [key ? `by ${key}` : '', cost.shardFanout ? `${cost.shardFanout} shards` : '', count > 1 ? `in ${count} regions` : 'this region only'].filter(Boolean).join(' · ');
};

function regionShards(ctx, r) {
  ctx.model.boundaries.forEach((b, i) => {
    if (!ctx.isLive(i)) return;
    ctx.add({ id: `shard:${b.name}`, label: `${b.name} shards`, sub: shardSub(b, regionCountOf(b, ctx.regions)), kind: 'store' });
    ctx.edges.push({ from: `${r}:api`, to: `${r}:shard:${b.name}`, label: ctx.scoped ? short(ctx.index.commandsOf.get(b.name) || [], 2) : '' });
  });
}

const feedEdges = (ctx, r, id, from) => {
  if (from.length) for (const b of from) ctx.edges.push({ from: `${r}:shard:${b.name}`, to: `${r}:${id}`, label: '' });
  else ctx.edges.push({ from: `${r}:api`, to: `${r}:${id}`, label: '' });
};

function regionReaders(ctx, r) {
  for (const v of ctx.model.views) {
    const sub = [modeOf(v), cacheText(cacheOf(v))].filter(Boolean).join(', ');
    ctx.add({ id: `view:${v.name}`, label: v.name, sub: sub || 'read model', kind: 'cache' });
    feedEdges(ctx, r, `view:${v.name}`, feeders(ctx, v.sources.map((s) => s.name)));
  }
  for (const w of ctx.workers) {
    ctx.add({ id: `worker:${w.name}`, label: w.label, sub: w.sub, kind: w.kind });
    feedEdges(ctx, r, `worker:${w.name}`, feeders(ctx, w.triggers));
  }
}

function regionWorkers(model, workers) {
  const out = new Map();
  for (const [name, w] of workers) {
    const svc = model.services.find((s) => s.name.toLowerCase() === name.toLowerCase());
    const key = svc ? `service:${svc.name.toLowerCase()}` : `worker:${name}`;
    if (!out.has(key)) out.set(key, svc ? { name, label: svc.name, kind: 'actor', triggers: [] } : { name, label: name, sub: 'async worker', kind: 'worker', triggers: [] });
    const box = out.get(key);
    box.triggers.push(...w.triggers);
    if (svc) box.sub = serviceSub(svc, w.schedules[0]);
  }
  return [...out.values()];
}

function deployment(model) {
  const regions = model.system ? model.system.regions : [];
  if (!regions.length) {
    const err = new Error('No regions declared. Add "region: a, b" to the system block to get a deployment diagram.');
    err.code = 'NO_REGIONS';
    throw err;
  }
  const nodes = [];
  const groups = [];
  const counts = model.boundaries.map((b) => regionCountOf(b, regions.length));
  const ctx = { model, regions: regions.length, edges: [], index: boundaryIndex(model), scoped: model.commands.some((c) => c.boundary), workers: regionWorkers(model, workersOf(model)) };
  regions.forEach((region, ri) => {
    const r = slug(region);
    const members = [];
    ctx.add = (n) => { nodes.push({ ...n, id: `${r}:${n.id}` }); members.push(`${r}:${n.id}`); };
    ctx.isLive = (i) => ri < counts[i];
    ctx.add({ id: 'api', label: 'Command API', sub: 'stateless', kind: 'process' });
    regionShards(ctx, r);
    regionReaders(ctx, r);
    groups.push({ id: `region:${r}`, label: region, members });
  });
  const note = ctx.scoped
    ? 'Inferred: each region runs the full stack unless a boundary says @cost(regions=n).'
    : 'Inferred: each region runs the full stack. State "in Boundary(key)" on commands to see which shards feed which read models.';
  return { title: `${model.system.name} · deployment`, subtitle: `${subtitle(model)}   ·   ${note}`, direction: 'LR', stack: true, nodes, edges: ctx.edges, groups };
}

function contextMap(model) {
  if (!model.contexts.length) {
    const err = new Error('No contexts declared. Wrap statements in "context Name { ... }" to get a context map.');
    err.code = 'NO_CONTEXTS';
    throw err;
  }
  const byName = new Map(model.contexts.map((c) => [c.name, c]));
  const count = (list, c) => list.filter((x) => x.context === c.name).length;
  const nodes = model.contexts.map((c) => ({
    id: `ctx:${c.name}`,
    label: c.name,
    sub: `${c.role} · ${count(model.commands, c)} commands, ${count(model.views, c)} read models`,
    kind: c.role === 'adapter' ? 'external' : 'process',
  }));
  const flows = new Map();
  for (const ev of model.events.values()) {
    const from = new Set(ev.emittedBy.map((x) => x.context).filter(Boolean));
    const to = new Set(ev.consumedBy.map((x) => x.context).filter(Boolean));
    for (const a of from) {
      for (const b of to) {
        if (a === b) continue;
        const key = `${a}>${b}`;
        if (!flows.has(key)) flows.set(key, { from: a, to: b, events: [], open: false });
        const f = flows.get(key);
        f.events.push(ev.name);
        if (!byName.get(a).publishes.includes(ev.name)) f.open = true;
      }
    }
  }
  const edges = [...flows.values()].map((f) => ({ from: `ctx:${f.from}`, to: `ctx:${f.to}`, label: short(f.events, 3), style: f.open ? 'dashed' : 'solid' }));
  const sysName = model.system ? model.system.name : 'System';
  return { title: `${sysName} · context map`, subtitle: `${subtitle(model)}   ·   dashed = an event the sender does not publish`, direction: 'LR', nodes, edges, groups: [] };
}

const BUILDERS = { context, containers, dataflow, deployment, contextmap: contextMap };

module.exports = { BUILDERS, context, containers, dataflow, deployment, contextMap };

},
function (module, exports, __r) {
'use strict';

function summarize(model) {
  return {
    system: model.system ? model.system.name : null,
    counts: {
      actors: model.actors.length,
      services: (model.services || []).length,
      commands: model.commands.length,
      events: model.events.size,
      views: model.views.length,
      boundaries: model.boundaries.length,
      policies: model.policies.length
    }
  };
}

function systemLines(model) {
  const s = model.system;
  if (!s) return [];
  const lines = ['system:', `  name: ${s.name}`];
  if (s.externals.length) lines.push(`  external: ${s.externals.map((e) => (e.role ? `${e.name} (${e.role})` : e.name)).join(', ')}`);
  if (s.slo.length) lines.push(`  slo: ${s.slo.join(', ')}`);
  if (s.regions.length) lines.push(`  region: ${s.regions.join(', ')}`);
  if (s.dataClassification.length) lines.push(`  data-classification: ${s.dataClassification.join(', ')}`);
  for (const c of s.constraints) lines.push(`  constraint: ${c}`);
  return lines;
}

function countLines(model) {
  const { counts } = summarize(model);
  const rows = Object.entries(counts);
  return [`counts[${rows.length}]:`, ...rows.map(([k, v]) => `  ${k}: ${v}`)];
}

function serviceTeam(service) {
  const t = service.attributes.team;
  return typeof t === 'string' ? t.trim() : '';
}

function serviceKind(service) {
  const k = service.attributes.kind;
  return typeof k === 'string' ? k.trim() : '';
}

function serviceAttributes(service) {
  return Object.entries(service.attributes).filter(([k]) => k !== 'team' && k !== 'kind').map(([k, v]) => `${k}: ${v}`).join(', ');
}

module.exports = { summarize, systemLines, countLines, serviceTeam, serviceKind, serviceAttributes };

},
function (module, exports, __r) {
'use strict';

const NAME = String.raw`\s+[A-Za-z_]`;
const CMD = (w) => `${w} -> go()\n  --[default]--> [x-done { id }]`;
const VIEW = (w, name) => `${w} ${name}(id) = [x-done*(id)] => {\n  n: count(x-done*(id))\n}`;

const KEYWORDS = Object.freeze([
  { word: 'system', after: NAME, sample: 'system Shop {\n  slo: 99.9% uptime\n}', declares: 'system' },
  { word: 'context', after: NAME, sample: 'context Billing {\n}', declares: 'contexts' },
  { word: 'actor', after: NAME, sample: 'actor User { auth: session }', declares: 'actors' },
  { word: 'service', after: NAME, sample: 'service Mailer', declares: 'services' },
  { word: 'boundary', after: NAME, sample: 'boundary Cart(cartId)', declares: 'boundaries' },
  { word: 'view', after: NAME, sample: VIEW('view', 'Totals'), declares: 'views' },
  { word: 'readmodel', after: String.raw`\s+(?!from\s*\[)[A-Za-z_]`, sample: VIEW('readmodel', 'Totals'), declares: 'views' },
  { word: 'scenario', after: String.raw`\s*"`, setup: CMD('user'), sample: 'scenario "checkout" {\n}', declares: 'commands.0.scenarios' },
  { word: 'policy', after: String.raw`\s+[A-Za-z_][\w-]*\s*=(?![=>])`, sample: 'policy Fan = x-done { id }\n  -> w -> go(id)', declares: 'policies' },
  { word: 'event', after: String.raw`[ \t]+(?!from(?![\w-]))[A-Za-z_][\w-]*[ \t]*(?:\{|\/\/|\n|$)`, sample: 'event item-added { id }', declares: 'events' },
  { word: 'every', after: String.raw`\s+\d+\s+(?:seconds?|minutes?|hours?|days?)\b`, sample: 'every 5 minutes\n  -> w -> go()', declares: 'policies' },
  { word: 'cron', after: String.raw`\s*"`, sample: 'cron "0 * * * *"\n  -> w -> go()', declares: 'policies' },
  { word: 'from', after: String.raw`\s*\[`, setup: VIEW('view', 'Cart'), sample: 'from [Cart] -> w -> go()', declares: 'policies' },
].map((k) => Object.freeze({ setup: '', asName: CMD(k.word), ...k })));

const SERVICE_KINDS = Object.freeze(['api', 'worker', 'scheduler', 'gateway']);

const declarationPattern = (list = KEYWORDS) => `^(\\s*)(${list.map((k) => `${k.word}(?=${k.after})`).join('|')})`;

module.exports = { KEYWORDS, SERVICE_KINDS, declarationPattern };

},
function (module, exports, __r) {
'use strict';


const Model = __r(2);
const { needsImpliedReadModel } = __r(8);
const { BY_ID } = __r(4);

const issue = (rule, message, line) => ({ severity: BY_ID.get(rule).severity, rule, message, line: line || '' });
const bare = (n) => String(n).replace(/\?$/, '');
const names = (text) => String(text || '').split(',').map((p) => /^\s*([A-Za-z_]\w*)/.exec(p)).filter(Boolean).map((m) => m[1]);
const sliceOf = (annotations) => {
  const s = [].concat((annotations && annotations.slice) || [])[0];
  if (s && typeof s === 'object') return (s._ && s._[0]) || s.name || null;
  return typeof s === 'string' ? s : null;
};
const keys = (annotations) => ['dedupe', 'correlate'].flatMap((n) => [].concat((annotations && annotations[n]) || []).flatMap((a) => (a && typeof a === 'object' && a._ ? a._ : typeof a === 'string' ? [a] : [])));

const TYPE = /^(text|string|number|int|integer|float|id|uuid|datetime|date|time|yesno|bool|boolean)$|^list\[.+\]$|^[A-Z][A-Za-z0-9_]*$/;
const carried = (f) => !f.expr || TYPE.test(f.expr.trim());
const quote = (list) => list.map((x) => `"${x}"`).join(', ');

function eventFields(model) {
  const out = new Map();
  const add = (event, fields) => {
    if (!out.has(event)) out.set(event, new Set());
    for (const f of fields) out.get(event).add(f.name);
  };
  for (const c of model.commands) for (const b of Model.recordings(c)) for (const e of b.emits) add(e.event, e.fields);
  for (const p of model.policies) {
    if (p.trigger.event) add(p.trigger.event, p.trigger.fields || []);
    for (const r of p.rules) for (const e of r.emits) add(e.event, e.fields);
  }
  return out;
}


const FIELD_RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
const FIELD_NAMES = ['minute', 'hour', 'day of month', 'month', 'day of week'];
function cronField(field, [low, high]) {
  return field.split(',').every((part) => {
    const m = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part);
    if (!m) return false;
    const inRange = (n) => Number(n) >= low && Number(n) <= high;
    if (m[1] !== '*' && !inRange(m[1])) return false;
    if (m[2] && !inRange(m[2])) return false;
    return !m[3] || Number(m[3]) > 0;
  });
}

function scheduleIssues(model) {
  const out = [];
  for (const p of model.policies) {
    const s = p.trigger.schedule;
    if (!s) continue;
    const interval = /^every (\d+) /.exec(s);
    if (interval) {
      if (Number(interval[1]) < 1) out.push(issue('schedule-invalid', `Timer "${s}" never fires: an interval needs a whole number above zero`, p.line));
      continue;
    }
    const cron = /^cron "(.*)"$/.exec(s);
    if (!cron) continue;
    const fields = cron[1].trim().split(/\s+/);
    if (fields.length !== 5) { out.push(issue('schedule-invalid', `Timer ${s} needs five parts: minute, hour, day of month, month and day of week`, p.line)); continue; }
    const bad = fields.findIndex((f, i) => !cronField(f, FIELD_RANGES[i]));
    if (bad >= 0) out.push(issue('schedule-invalid', `Timer ${s} has "${fields[bad]}" where a ${FIELD_NAMES[bad]} belongs, and that is not valid`, p.line));
  }
  return out;
}

function scenarioStepIssues(model) {
  const out = [];
  const check = (owner, kind) => {
    for (const sc of owner.scenarios) {
      const st = sc.steps;
      if (!st) continue;
      if (kind === 'view') { out.push(issue('scenario-steps', `Scenario "${sc.name}" on read model "${owner.name}" is written as steps, which a read model does not take yet. Write it as prose`, sc.line)); continue; }
      if (!st.when) out.push(issue('scenario-steps', `Scenario "${sc.name}" has no when step`, sc.line));
      else if (st.when.name !== owner.name) out.push(issue('scenario-steps', `Scenario "${sc.name}" sits under "${owner.name}" but its when step runs "${st.when.name}"`, st.when.line));
      if (!st.then) out.push(issue('scenario-steps', `Scenario "${sc.name}" has no then step`, sc.line));
      const known = (e) => model.events.has(e);
      for (const g of st.given) if (!known(g.event)) out.push(issue('scenario-unknown-event', `Scenario "${sc.name}" gives "${g.event}", which no command or policy records or reads`, g.line));
      if (st.then && st.when && st.when.name === owner.name) {
        const same = model.commands.filter((c) => c.name === owner.name && c.actor === owner.actor);
        const emits = new Set(same.flatMap((c) => Model.recordings(c).flatMap((b) => b.emits.map((e) => e.event))));
        const rejects = new Set(same.flatMap((c) => c.branches.map((b) => b.reject).filter(Boolean)));
        if (st.then.reject) { if (!rejects.has(st.then.reject)) out.push(issue('scenario-then-mismatch', `Scenario "${sc.name}" expects rejection ${st.then.reject}, which "${owner.name}" does not have`, st.then.line)); }
        else for (const e of st.then.events) {
          if (!known(e.event)) out.push(issue('scenario-unknown-event', `Scenario "${sc.name}" expects "${e.event}", which no command or policy records or reads`, st.then.line));
          else if (!emits.has(e.event)) out.push(issue('scenario-then-mismatch', `Scenario "${sc.name}" expects "${e.event}", which "${owner.name}" never records`, st.then.line));
        }
      }
    }
  };
  for (const c of model.commands) check(c, 'command');
  for (const v of model.views) check(v, 'view');
  return out;
}

function knownPayload(model) {
  const fieldsOf = eventFields(model);
  const computed = new Map();
  const add = (e) => { if (!computed.has(e.event)) computed.set(e.event, new Set()); e.fields.filter((f) => !carried(f)).forEach((f) => computed.get(e.event).add(f.name)); };
  for (const c of model.commands) for (const b of Model.recordings(c)) b.emits.forEach(add);
  for (const p of model.policies) for (const r of p.rules) r.emits.forEach(add);
  return (event) => {
    const e = model.events.get(event);
    const declared = e && e.declared && e.declared.fields;
    return declared ? [...declared, ...(computed.get(event) || [])] : [...(fieldsOf.get(event) || [])];
  };
}


function unsourcedEventFields(model) {
  const out = [];
  const shape = new Map(model.views.map((v) => [v.name, v.shape.map((f) => f.name)]));
  const declaredFields = (event) => { const e = model.events.get(event); return e && e.declared && e.declared.fields; };
  const known = knownPayload(model);

  const unknownSource = (facts) => facts.some((f) => (model.events.has(f.name) ? !declaredFields(f.name) && model.events.get(f.name).emittedBy.length === 0 : !shape.has(f.name)));

  for (const cmd of model.commands) {
    if (unknownSource([...cmd.on, ...cmd.from])) continue;
    const supplied = new Set([...cmd.params.map(bare), ...names(cmd.boundary && cmd.boundary.args), ...keys(cmd.annotations)]);
    for (const f of cmd.on) { names(f.args).forEach((n) => supplied.add(n)); if (f.alias) supplied.add(f.alias); known(f.name).forEach((n) => supplied.add(n)); }
    for (const f of cmd.from) { names(f.args).forEach((n) => supplied.add(n)); if (f.alias) supplied.add(f.alias); (shape.get(f.name) || []).forEach((n) => supplied.add(n)); }
    for (const b of Model.recordings(cmd)) {
      for (const e of b.emits) {
        const missing = e.fields.filter((f) => carried(f) && !supplied.has(f.name)).map((f) => f.name);
        if (missing.length) out.push(issue('unsourced-event-field', `Event "${e.event}" carries ${quote(missing)}, which command "${cmd.name}" does not supply. Add ${missing.length === 1 ? 'it' : 'them'} to the command or a fact it needs, or compute ${missing.length === 1 ? 'it' : 'them'} (name: expression)`, b.line));
      }
    }
  }
  for (const pol of model.policies) {
    const who = pol.name ? pol.name : pol.trigger.readModels ? Model.policyLabel(pol) : `on "${Model.policyLabel(pol)}"`;
    if (unknownSource(pol.from)) continue;
    const supplied = new Set([...(pol.trigger.fields || []).map((f) => f.name), ...keys(pol.annotations)]);
    for (const f of pol.from) { names(f.args).forEach((n) => supplied.add(n)); if (f.alias) supplied.add(f.alias); (shape.get(f.name) || []).forEach((n) => supplied.add(n)); }
    for (const r of pol.rules) {
      if (r.worker) continue;
      for (const e of r.emits) {
        const missing = e.fields.filter((f) => carried(f) && !supplied.has(f.name)).map((f) => f.name);
        if (missing.length) out.push(issue('unsourced-event-field', `Event "${e.event}" carries ${quote(missing)}, which policy ${who} does not supply. Add ${missing.length === 1 ? 'it' : 'them'} to what the trigger carries, or compute ${missing.length === 1 ? 'it' : 'them'} (name: expression)`, r.line));
      }
    }
  }
  return out;
}

function eventContract(model) {
  const out = [];
  const check = (e, line) => {
    const decl = model.events.has(e.event) && model.events.get(e.event).declared;
    if (!decl || !decl.fields || e.payload === undefined) return;
    const have = new Set(e.fields.map((f) => f.name));
    const extra = e.fields.filter((f) => carried(f) && !decl.fields.includes(f.name)).map((f) => f.name);
    const lacking = decl.fields.filter((n) => !have.has(n));
    if (extra.length || lacking.length) {
      const parts = [extra.length && `carries ${quote(extra)}, which the declaration lacks`, lacking.length && `does not carry ${quote(lacking)}, which the declaration has`].filter(Boolean);
      out.push(issue('event-contract-mismatch', `Event "${e.event}" is recorded here and ${parts.join('; ')}. Make the recording and the declaration (line ${decl.line}) agree`, line));
    }
  };
  for (const c of model.commands) for (const b of Model.recordings(c)) for (const e of b.emits) check(e, b.line);
  for (const p of model.policies) for (const r of p.rules) for (const e of r.emits) check(e, r.line);
  return out;
}

function unsourcedViewFields(model) {
  const out = [];
  const known = knownPayload(model);
  for (const view of model.views) {
    if (!view.sources.length) continue;
    const events = view.sources.map((s) => model.events.get(s.name));
    const declared = (e) => e && e.declared && e.declared.fields;
    if (events.some((e) => !declared(e) && (!e || e.emittedBy.length === 0))) continue;
    const have = new Set([...view.params.map(bare), ...view.sources.flatMap((s) => names(s.args)), ...keys(view.annotations)]);
    for (const s of view.sources) known(s.name).forEach((n) => have.add(n));
    const missing = view.shape.filter((f) => carried(f) && !have.has(f.name)).map((f) => f.name);
    if (missing.length) out.push(issue('unsourced-view-field', `Read model "${view.name}" shows ${quote(missing)}, which no event it projects from carries. Add ${missing.length === 1 ? 'it' : 'them'} to an event, or compute ${missing.length === 1 ? 'it' : 'them'} (name: expression)`, view.line));
  }
  return out;
}

function loops(edges) {
  let index = 0;
  const stack = [];
  const meta = new Map();
  const found = [];
  const visit = (v) => {
    meta.set(v, { index, low: index, on: true });
    index++;
    stack.push(v);
    for (const w of edges.get(v) || []) {
      if (!meta.has(w)) { visit(w); meta.get(v).low = Math.min(meta.get(v).low, meta.get(w).low); }
      else if (meta.get(w).on) meta.get(v).low = Math.min(meta.get(v).low, meta.get(w).index);
    }
    if (meta.get(v).low === meta.get(v).index) {
      const group = [];
      let w;
      do { w = stack.pop(); meta.get(w).on = false; group.push(w); } while (w !== v);
      if (group.length > 1) found.push(group);
    }
  };
  for (const v of edges.keys()) if (!meta.has(v)) visit(v);
  return found;
}

function dependencyCycles(model) {
  const out = [];
  const nodes = new Map();
  const edges = new Map();
  const node = (key, label, line) => { if (!nodes.has(key)) { nodes.set(key, { label, line }); edges.set(key, new Set()); } };
  const edge = (from, to) => { if (edges.has(from) && edges.has(to) && from !== to) edges.get(from).add(to); };
  for (const c of model.commands) node(`c:${c.name}`, `command "${c.name}"`, c.line);
  model.policies.forEach((p, i) => node(`p:${i}`, p.name ? Model.policyName(p) : p.trigger.readModels ? `policy ${Model.policyLabel(p)}` : `policy on "${Model.policyLabel(p)}"`, p.line));
  const emitters = (event) => ((model.events.get(event) || {}).emittedBy || []).flatMap((e) => {
    if (e.kind === 'command') return [`c:${e.name}`];
    return model.policies.flatMap((p, i) => (Model.policyLabel(p) === e.name ? [`p:${i}`] : []));
  });
  for (const c of model.commands) for (const f of c.on) for (const from of emitters(f.name)) edge(from, `c:${c.name}`);
  model.policies.forEach((p, i) => {
    if (p.trigger.event) for (const from of emitters(p.trigger.event)) edge(from, `p:${i}`);
    if (p.trigger.readModels) for (const f of p.from) for (const v of model.views.filter((x) => x.name === f.name)) for (const s of v.sources) for (const from of emitters(s.name)) edge(from, `p:${i}`);
    for (const r of p.rules) if (r.command) edge(`p:${i}`, `c:${r.command.name}`);
  });
  for (const group of loops(edges)) {
    const ordered = group.sort((a, b) => nodes.get(a).line - nodes.get(b).line);
    out.push(issue('dependency-cycle', `${ordered.map((k) => nodes.get(k).label).join(', ')} wait on each other in a loop, so no order of work can start. Break it with an event that does not depend on the others`, nodes.get(ordered[0]).line));
  }
  return out;
}

function sliceShapes(model) {
  const out = [];
  const group = (items, nameOf, ruleId, what) => {
    const by = new Map();
    for (const item of items) {
      const slice = sliceOf(item.annotations);
      if (!slice) continue;
      if (!by.has(slice)) by.set(slice, new Map());
      if (!by.get(slice).has(nameOf(item))) by.get(slice).set(nameOf(item), item.line);
    }
    for (const [slice, members] of by) {
      if (members.size < 2) continue;
      const list = [...members.entries()].sort((a, b) => a[1] - b[1]);
      out.push(issue(ruleId, `Slice "${slice}" holds ${list.length} ${what}: ${quote(list.map(([n]) => n))}. ${ruleId === 'slice-multiple-views' ? 'A slice owns one query, so fold them into one read model shaped for how it is read. Reading read models other slices define is fine' : 'A write slice has one command, so give each its own slice'}`, list[1][1]));
    }
  };
  group(model.commands, (c) => c.name, 'slice-multiple-commands', 'commands');
  group(model.views, (v) => v.name, 'slice-multiple-views', 'read models');
  return out;
}

function scenarioCoverage(model) {
  const all = [...model.commands, ...model.views];
  if (!all.length) return [];
  const without = [];
  const seen = new Set();
  for (const x of all) {
    const key = `${x.actor ? 'c' : 'v'}:${x.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const has = all.some((y) => y.name === x.name && !!y.actor === !!x.actor && y.scenarios.length);
    if (!has) without.push(x);
  }
  if (!without.length) return [];
  return [issue('slice-no-scenario', `${without.length} of ${seen.size} commands and read models have no scenario, starting with "${without[0].name}"`, without[0].line)];
}

function dedupeCoverage(model) {
  const out = [];
  for (const c of model.commands) {
    if (model.actorKind(c.actor) !== 'external' || keys(c.annotations).length) continue;
    if (c.annotations.dedupe || c.annotations.correlate) continue;
    out.push(issue('translation-no-dedupe', `Command "${c.name}" comes from outside system "${c.actor}", which can deliver the same fact twice. Say which field tells a repeat from a new one: @dedupe(eventId)`, c.line));
  }
  return out;
}

function hints(model) {
  const out = [];
  for (const c of model.commands) {
    for (const b of c.branches) {
      const events = [...new Set(b.emits.map((e) => e.event))];
      if (b.default && events.length > 1) out.push(issue('many-events', `Command "${c.name}" records ${events.length} events on its happy path: ${quote(events)}. Right if they are one fact told in parts; if they are two steps, a policy can take the second`, b.line));
    }
  }
  for (const v of model.views) {
    if (v.sources.length >= 4) out.push(issue('view-many-sources', `${v.sources.length} events feed read model "${v.name}". Combining streams is fine, but each event ties the read model to the command that records it`, v.line));
  }
  for (const e of model.events.values()) {
    if (e.declared && !Model.isUsed(model, e.name)) out.push(issue('event-declared-unused', `Event "${e.name}" is declared, and nothing records it, checks it with on [...], folds it in a read model or starts an automation from it`, e.declared.line));
  }
  return out;
}

const KINDS = ['question', 'assumption', 'request'];
const CATEGORIES = ['action', 'data', 'next', 'rule', 'example', 'view', 'who', 'time'];
const asList = (x) => [].concat(x || []).filter((v) => v !== undefined);
const text = (h) => (h && typeof h === 'object' ? (h._ && h._[0]) || '' : typeof h === 'string' ? h : '');
function carriers(model) {
  return [...model.commands, ...model.views, ...model.policies, ...model.boundaries].filter((x) => x.annotations);
}
const whom = (c) => (c.trigger ? (c.name ? Model.policyName(c) : `"${Model.policyLabel(c)}"`) : `"${c.name}"`);
function hotspotIssues(model, open) {
  const out = [];
  for (const c of carriers(model)) {
    for (const h of asList(c.annotations.hotspot)) {
      const q = text(h).trim();
      const o = h && typeof h === 'object' ? h : {};
      const bad = !q ? 'has no question' : o.kind && !KINDS.includes(o.kind) ? `has kind "${o.kind}", which is not one of ${KINDS.join(', ')}` : o.category && !CATEGORIES.includes(o.category) ? `has category "${o.category}", which is not one of ${CATEGORIES.join(', ')}` : o.status && !['open', 'resolved'].includes(o.status) ? `has status "${o.status}", which is not open or resolved` : o.kind === 'request' && !o.concerns ? 'is a request, which says what must change with concerns="..."' : o.kind !== 'request' && o.concerns ? 'has concerns, which only a request has' : null;
      if (bad) out.push(issue('hotspot-invalid', `A @hotspot on ${whom(c)} ${bad}`, c.line));
      else if (open && (o.status || 'open') === 'open') out.push(issue('hotspot-open', `Open ${o.kind || 'question'}: ${q}`, c.line));
    }
  }
  return out;
}
function acceptIssues(model, known) {
  const out = [];
  for (const c of carriers(model)) {
    for (const a of asList(c.annotations.accept)) {
      const o = a && typeof a === 'object' ? a : {};
      const who = whom(c);
      if (!o.rule || !known.has(o.rule)) out.push(issue('accept-invalid', `An @accept on ${who} needs rule="..." naming a rule in the catalogue${o.rule ? `, and "${o.rule}" is not one` : ''}`, c.line));
      else if (!String(o.reason || '').trim()) out.push(issue('accept-invalid', `The @accept of ${o.rule} on ${who} needs a reason="..."`, c.line));
    }
  }
  return out;
}


function rejectionCoverage(model) {
  const scenarios = [...model.commands, ...model.views].some((x) => x.scenarios.length);
  if (!scenarios) return [];
  const out = [];
  for (const c of model.commands) {
    const own = model.commands.filter((o) => o.name === c.name).flatMap((o) => o.scenarios);
    const text = own.map((s) => `${s.name}\n${s.text}`).join('\n');
    const typed = new Set(own.map((s) => s.steps && s.steps.then && s.steps.then.reject).filter(Boolean));
    for (const b of c.branches) {
      if (b.reject && !typed.has(b.reject) && !new RegExp(`\\b${b.reject}\\b`).test(text)) out.push(issue('rejection-uncovered', `Command "${c.name}" can refuse with ${b.reject}, and no scenario names it`, b.line));
    }
  }
  return out;
}

function routeDuplicates(model) {
  const seen = new Map();
  const add = (kind, item, context) => {
    for (const t of item.triggers) {
      if (!t.route) continue;
      const key = `${context || ''} ${t.route}`;
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push({ target: `${kind} "${item.name}"`, route: t.route, line: item.line });
    }
  };
  for (const c of model.commands) add('command', c, c.context);
  for (const v of model.views) add('view', v, v.context);
  const out = [];
  for (const list of seen.values()) {
    const targets = [...new Set(list.map((x) => x.target))];
    if (targets.length < 2) continue;
    const first = list[0].target;
    for (const x of list) if (x.target !== first) out.push(issue('route-duplicate', `${x.route} is also used by ${targets.filter((t) => t !== x.target).join(', ')}`, x.line));
  }
  return out;
}

const pascal = (n) => String(n).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const automationReadsEvent = (model) => model.policies.filter((p) => needsImpliedReadModel(model, p)).map((p) => {
  const ev = p.trigger.event;
  const worker = (p.rules.find((r) => r.worker) || {}).worker;
  const rm = `Pending${pascal(p.name || worker || ev)}`;
  const head = p.name ? `policy ${p.name} = ` : '';
  const who = p.name ? `Automation ${Model.policyName(p)} on "${ev}"` : `Automation on "${ev}"`;
  return issue('automation-reads-event', `${who} starts straight from the event. To keep pending work visible and resumable, write a to-do read model such as ${rm}(...) fed by ${ev}, and start from it: "${head}${ev} from [${rm}] -> ..." or "${head}from [${rm}] -> ..."`, p.line);
});

module.exports = {
  names,
  keys,
  scheduleIssues, scenarioStepIssues, hotspotIssues, acceptIssues,
  eventmodelingIssues: (model) => [...unsourcedEventFields(model), ...unsourcedViewFields(model), ...eventContract(model), ...dependencyCycles(model), ...sliceShapes(model), ...scenarioCoverage(model), ...dedupeCoverage(model), ...automationReadsEvent(model), ...hints(model)],
  slicermIssues: (model) => [...rejectionCoverage(model), ...routeDuplicates(model)],
  sliceOf,
};

},
function (module, exports, __r) {
'use strict';

const { buildBoard, boardToGraph } = __r(8);
const { renderBoard, renderGraph } = __r(14);
const { toMermaid, toDot } = __r(17);
const { BUILDERS } = __r(9);
const { KINDS, FORMATS } = __r(7);
const { linkMap, sourceRanges } = __r(6);

function resolveLinks(model, kind, format, opts) {
  const base = opts.linkBase || '';
  const href = opts.href || ((t) => t.url || `${base}${t.diagram}.${FORMATS[format]}${t.node ? `#${encodeURIComponent(t.node).replace(/%3A/g, ':')}` : ''}`);
  const out = new Map();
  for (const [id, targets] of Object.entries(linkMap(model)[kind] || {})) out.set(id, targets.map((t) => ({ href: href(t), title: `Open ${t.label}`, target: t })));
  return out;
}

function render(model, kind, format = 'svg', theme = 'light', opts = {}) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown diagram "${kind}". Choose one of: ${KINDS.join(', ')}`);
  if (!FORMATS[format]) throw new Error(`Unknown format "${format}". Choose one of: ${Object.keys(FORMATS).join(', ')}`);
  const diagram = kind === 'eventmodel' ? buildBoard(model, { showUnused: opts.showUnused !== false, profile: opts.profile }) : BUILDERS[kind](model);
  const links = opts.links ? resolveLinks(model, kind, format, opts) : null;
  if (format === 'svg') return (kind === 'eventmodel' ? renderBoard : renderGraph)(diagram, { theme, links, ranges: kind === 'eventmodel' ? null : sourceRanges(model, kind) });
  const graph = kind === 'eventmodel' ? boardToGraph(diagram) : diagram;
  return (format === 'mermaid' ? toMermaid : toDot)(graph, links);
}

module.exports = { KINDS, FORMATS, render };

},
function (module, exports, __r) {
'use strict';

const { layering } = __r(15);
const { LANE_LABELS } = __r(8);
const { boardGeometry, nodeSize, textW } = __r(16);


const THEMES = {
  light: { bg: '#ffffff', ink: '#0a0e1a', soft: '#465170', line: '#7d87a3', band: '#f4f6fb', accent: '#ffd400', accentInk: '#0a0e1a', surface: '#e9eef7' },
  dark: { bg: '#0a0e1a', ink: '#f3f5fa', soft: '#c2cadd', line: '#8892ad', band: '#0f1630', accent: '#ffd400', accentInk: '#0a0e1a', surface: '#17244a' },
};
const MONO = "ui-monospace, 'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (n) => Math.round(n * 10) / 10;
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
    default:
      body = `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${h / 2}" fill="${t.surface}" stroke="${t.ink}" stroke-width="1.5"/>`;
  }
  return body + label + sub;
}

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

const originalOf = (n) => n.repeatOf || n.id;
const boxAttr = (opts, n) => (n.repeatOf ? ` data-of="${esc(n.repeatOf)}"` : idAttr(opts, n.id));

const repeatMark = (n, g, t) => (n.repeatOf ? `<text x="${n1(g.x + g.w - 9)}" y="${n1(g.y + g.h - 8)}" text-anchor="middle" font-family="${SANS}" font-size="11" fill="${n.kind === 'event' && !n.assumed ? t.accentInk : t.soft}">↻</text>` : '');

function bracketSvg(b, opts, t) {
  const gt = opts.links && opts.links.get(b.id);
  let gs = `<rect x="${n1(b.x)}" y="${n1(b.y)}" width="${n1(b.w)}" height="${n1(b.h)}" rx="10" fill="${t.accent}" fill-opacity="0.12" stroke="${t.ink}" stroke-width="1.3" stroke-dasharray="7 4"/>`;
  if (b.label) gs += `<text x="${n1(b.label.bx)}" y="${n1(b.label.by)}" font-family="${MONO}" font-size="10.5" font-weight="700" fill="${t.ink}" stroke="${t.bg}" stroke-width="3" paint-order="stroke">${esc(b.text)}</text>`;
  return `<g class="gp"${idAttr(opts, b.id)} data-id="${esc(b.id)}">${gs}${badges(gt, { x: b.x, y: b.y + 9, w: b.w }, t)}</g>`;
}

function arrowSvg(e, t) {
  const d = e.points.map(([x, y], i) => (i === 0 ? `M${n1(x)} ${n1(y)}` : x === e.points[i - 1][0] ? `V${n1(y)}` : y === e.points[i - 1][1] ? `H${n1(x)}` : `L${n1(x)} ${n1(y)}`)).join(' ');
  const dash = e.edge.kind === 'reads' ? ' stroke-dasharray="5 4"' : e.edge.kind === 'decides' ? ' stroke-dasharray="1.5 3"' : '';
  const label = e.label ? `<text x="${n1(e.label.bx)}" y="${n1(e.label.by)}" font-family="${SANS}" font-size="10" fill="${t.soft}" stroke="${t.bg}" stroke-width="3" paint-order="stroke">${esc(e.label.text)}</text>` : '';
  return `<path d="${d}" fill="none" stroke="${t.line}" stroke-width="1.4"${dash} marker-end="url(#arr)"/>${label}`;
}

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
    const nt = opts.links && opts.links.get(originalOf(n));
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
  const count = (f, one) => plural(board.nodes.filter((n) => !n.repeatOf && f(n)).length, one);
  const counts = [count((n) => n.kind === 'command', 'command'), count((n) => n.kind === 'event', 'event'), count((n) => n.kind === 'view', 'read model'), count((n) => n.kind === 'policy', 'processor')].join(', ');
  return wrap(Math.max(width, lx + 330), height, `${board.title} event model`, `Event Modeling board with rows for actor, command and read model, and event. ${counts}; ${plural(board.edges.length, 'link')}, ${plural(board.groups.length, 'consistency boundary', 'consistency boundaries')}.`, t, inner);
}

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
  for (let iter = 0; iter < 4; iter++) {
    for (let l = 1; l < layerCount; l++) { layers[l].sort((a, b) => gi(a) - gi(b) || bary(a, preds) - bary(b, preds)); reindex(); }
    for (let l = layerCount - 2; l >= 0; l--) { layers[l].sort((a, b) => gi(a) - gi(b) || bary(a, succs) - bary(b, succs)); reindex(); }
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

},
function (module, exports, __r) {
'use strict';

function layering(ids, edges) {
  const out = new Map(ids.map((id) => [id, []]));
  const indeg = new Map(ids.map((id) => [id, 0]));
  const back = new Set();
  for (const e of edges) {
    if (!out.has(e.from) || !out.has(e.to) || e.from === e.to) continue;
    if (e.weak) { back.add(`${e.from}>${e.to}`); continue; }
    out.get(e.from).push(e.to);
    indeg.set(e.to, indeg.get(e.to) + 1);
  }

  const state = new Map();
  const post = [];
  const visit = (id) => {
    state.set(id, 1);
    for (const next of [...out.get(id)].reverse()) {
      if (state.get(next) === 1) back.add(`${id}>${next}`);
      else if (!state.has(next)) visit(next);
    }
    state.set(id, 2);
    post.push(id);
  };
  for (const id of [...ids.filter((i) => indeg.get(i) === 0), ...ids].reverse()) if (!state.has(id)) visit(id);

  const topo = post.reverse();
  const forward = edges.filter((e) => e.from !== e.to && out.has(e.from) && out.has(e.to) && !back.has(`${e.from}>${e.to}`));
  const preds = new Map(ids.map((id) => [id, []]));
  const succs = new Map(ids.map((id) => [id, []]));
  for (const e of forward) { preds.get(e.to).push(e.from); succs.get(e.from).push(e.to); }

  const col = new Map();
  for (const id of topo) col.set(id, preds.get(id).reduce((m, p) => Math.max(m, col.get(p) + 1), 0));
  return { col, back, topo, preds, succs };
}

module.exports = { layering };

},
function (module, exports, __r) {
'use strict';


const { LANES } = __r(8);

const CW = 7.3;
const M = 28;
const LABEL_W = 128;
const TOP = 56;
const BOX_H = 50;
const DOWN_X = 24;
const LABEL_X = 30;
const TREE_NOTE = 20;
const TRACK = 8;
const EDGE = 12;
const LABELLED = 18;
const PAD = 9;
const SIZE = 10;

const textW = (s, size = 12) => s.length * CW * (size / 12);
const sansW = (s, size) => [...s].reduce((n, ch) => n + (/[A-Z0-9]/.test(ch) ? 0.7 : 0.6) * size, 0);

const textBox = (text, x, y, size, mono = false) => ({ text, x: x - 1.5, y: y - 0.8 * size - 1.5, w: (mono ? textW(text, size) : sansW(text, size)) + 3, h: size + 3, bx: x, by: y });

function noteLines(n) {
  const out = [];
  for (const note of n.notes || []) {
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
  const w = Math.max(minW, textW(n.label) + 28, n.sub ? textW(n.sub, 10) * 0.9 + (n.repeatOf ? 52 : 28) : 0);
  return { w: Math.ceil(w), h: n.sub ? 50 : 40 };
}

const noteW = (t) => Math.max(textW(t, 9.5), sansW(t, 9.5) + 3);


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
    brackets.push({ id: g.id, group: g, c0: Math.min(...cs), c1: Math.max(...cs), s0: Math.min(...ss), s1: Math.max(...ss) });
  }
  return { slots, at, taken, brackets, cols: board.cols, S: slots.length };
}

const inBracket = (b, p) => p.c >= b.c0 && p.c <= b.c1 && p.s >= b.s0 && p.s <= b.s1;
const rectOf = (b) => ({ x1: 2 * b.c0 + 0.15, x2: 2 * b.c1 + 1.85, y1: 2 * b.s0 + 0.15, y2: 2 * b.s1 + 1.85 });

function outlineCrossings(pts, r) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const between = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b);
    if (ax === bx) { if (ax > r.x1 && ax < r.x2) n += between(r.y1, ay, by) + between(r.y2, ay, by); } else if (ay > r.y1 && ay < r.y2) n += between(r.x1, ax, bx) + between(r.x2, ax, bx);
  }
  return n;
}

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

const indexProvider = (offs) => ({
  start: (r) => (r.shape === 'down' ? [2 * r.a.c + 0.8, 2 * r.a.s + 1.4] : [2 * r.a.c + 1.4, 2 * r.a.s + 1]),
  end: (r, start) => (r.shape === 'down' ? [2 * r.b.c + 0.8, 2 * r.b.s + 0.6] : r.shape === 'return' ? [2 * r.b.c + 1.4, 2 * r.b.s + 1] : [2 * r.b.c + 0.6, r.shape === 'straight' ? start[1] : 2 * r.b.s + 1]),
  runPos: (r, i) => 2 * r.runs[i].at + offs[i],
  tree: (r) => [[2 * r.a.c + 0.7, 2 * r.a.s + 1.4], [2 * r.a.c + 0.7, 2 * r.b.s + 1], [2 * r.b.c + 0.65, 2 * r.b.s + 1]],
});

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

function combos(lists) {
  return lists.reduce((acc, l) => acc.flatMap((xs) => l.map((o) => [...xs, o])), [[]]);
}

function bracketExcess(grid, pts, a, b) {
  let n = 0;
  for (const br of grid.brackets) n += outlineCrossings(pts, rectOf(br)) - (inBracket(br, a) !== inBracket(br, b) ? 1 : 0);
  return n;
}

function routeEdges(board, grid) {
  return board.edges.map((e) => {
    const a = grid.at.get(e.from);
    const b = grid.at.get(e.to);
    let best = null;
    for (const c of candidates(grid, e, a, b)) {
      for (const choice of combos(c.runs.map((r) => runOptions(grid, r)))) {
        const excess = bracketExcess(grid, polyline({ ...c, a, b }, indexProvider(choice.map((o) => o.off))).pts, a, b);
        if (!best || excess < best.excess) best = { e, a, b, shape: c.shape, runs: c.runs.map((r, i) => ({ ...r, zone: choice[i].zone, bracket: choice[i].b })), excess };
        if (!excess) return best;
      }
    }
    return best;
  });
}


function shareTracks(runs) {
  const tracks = [];
  for (const r of [...runs].sort((x, y) => x.lo - y.lo)) {
    const t = r.keep ? null : tracks.find((tr) => !tr.keep && tr.hi + 0.9 < r.lo);
    if (t) { t.runs.push(r); t.hi = Math.max(t.hi, r.hi); t.labelled = t.labelled || !!r.labelled; } else tracks.push({ runs: [r], hi: r.hi, labelled: !!r.labelled, keep: !!r.keep });
  }
  return tracks;
}

function assignTracks(routes, grid) {
  const gaps = Array.from({ length: grid.cols + 1 }, () => ({ R: [], O: [], L: [] }));
  const chans = Array.from({ length: grid.S + 1 }, () => ({ T: [], O: [], B: [], rows: { T: [], O: [], B: [] } }));
  for (const route of routes) {
    const { ext } = polyline(route, indexProvider(route.runs.map(() => 0)));
    const special = route.shape === 'channel' && route.b.c === route.a.c + 1 && !!route.e.label;
    route.runs.forEach((r, i) => {
      Object.assign(r, { lo: ext[i][0], hi: ext[i][1], route, keep: special && r.axis === 'v' });
      (r.axis === 'v' ? gaps : chans)[r.at][r.zone].push(r);
    });
    besideRow(route, grid, chans);
  }
  for (const g of gaps) {
    const out = g.O.filter((r) => r.role !== 'in');
    const inn = g.O.filter((r) => r.role === 'in');
    g.groups = { R: shareTracks(g.R), out: [...shareTracks(out.filter((r) => !r.keep)), ...shareTracks(out.filter((r) => r.keep))], in: [...shareTracks(inn.filter((r) => r.keep)), ...shareTracks(inn.filter((r) => !r.keep))], L: shareTracks(g.L) };
  }
  for (const ch of chans) ch.groups = { T: shareTracks(ch.T), O: shareTracks(ch.O), B: shareTracks(ch.B) };
  return { gaps, chans };
}

function besideRow(route, grid, chans) {
  if (!route.e.label || (route.shape !== 'down' && route.shape !== 'return')) return;
  const k = route.shape === 'down' ? route.a.s + 1 : Math.min(route.a.s, route.b.s) + 1;
  const both = grid.brackets.find((b) => inBracket(b, route.a) && inBracket(b, route.b) && (b.s0 === k || b.s1 + 1 === k));
  const zone = !both ? 'O' : both.s0 === k ? 'B' : 'T';
  route.besideAt = k;
  chans[k].rows[zone].push(route);
}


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

const chanItems = (groups, rows) => [...groups.map((t) => ({ t, labelled: t.labelled })), ...rows.map((route) => ({ row: true, route }))];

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

function minChannel(grid, k) {
  if (k === 0) return 14;
  if (k === grid.S) return 44;
  return grid.slots[k].lane === grid.slots[k - 1].lane ? 28 : 58;
}

const notesBelow = (n, size, lines) => (lines ? size.h + 12 + 11 * (lines - 1) + 3.4 - BOX_H : 0);

function columnWidths(board, info, colMin) {
  const colW = Array(board.cols).fill(0);
  for (const n of board.nodes) {
    const { size, lines, shift } = info.get(n.id);
    colW[n.col] = Math.max(colW[n.col], (n.indent || 0) + size.w, ...lines.map((t) => (n.indent || 0) + shift + noteW(t)));
  }
  return colW.map((w, c) => Math.max(w, colMin[c] || 0));
}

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


function blockers(obs, y0, y1) {
  const out = [];
  for (const o of obs.rects) if (o.y < y1 && o.y + o.h > y0) out.push([o.x, o.x + o.w]);
  for (const [[ax, ay], [bx, by]] of obs.segs) if (Math.max(ay, by) + 0.7 > y0 && Math.min(ay, by) - 0.7 < y1) out.push([Math.min(ax, bx) - 0.7, Math.max(ax, bx) + 0.7]);
  return out.sort((a, b) => a[0] - b[0]);
}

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

function placeText(obs, text, baseline, xlo, xhi, size, mono) {
  const probe = textBox(text, 0, baseline, size, mono);
  const s = freeStart(blockers(obs, probe.y, probe.y + probe.h), probe.w, xlo, xhi);
  if (s === null) return null;
  const box = textBox(text, s, baseline, size, mono);
  obs.rects.push(box);
  return box;
}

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

function placeLabels(routes, lines, brackets, boxes, notes, px, widen) {
  const obs = { rects: [...boxes.values(), ...notes], segs: [] };
  for (const pts of lines.values()) for (let i = 1; i < pts.length; i++) obs.segs.push([pts[i - 1], pts[i]]);
  for (const b of brackets) {
    const { x, y, w, h } = b;
    obs.segs.push([[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x, y + h], [x + w, y + h]], [[x, y], [x, y + h]]);
  }
  let grew = false;
  for (const b of brackets) {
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
      obs.rects.push(box);
    }
    labels.set(r, box);
  }
  return { labels, grew };
}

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


function boxInfo(board) {
  const tree = new Set(board.edges.filter((e) => e.kind === 'tree').map((e) => e.from));
  return new Map(board.nodes.map((n) => [n.id, { size: nodeSize(n), lines: noteLines(n), shift: tree.has(n.id) ? TREE_NOTE : 0 }]));
}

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

module.exports = { boardGeometry, gridOf, routeEdges, assignTracks, polyline, noteLines, nodeSize, textW, sansW, textBox, noteW, outlineCrossings, inBracket, rectOf,
  M, LABEL_W, TOP, BOX_H, DOWN_X, LABEL_X, TREE_NOTE, TRACK, EDGE, LABELLED, PAD, SIZE };

},
function (module, exports, __r) {
'use strict';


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
const ql = (s) => q(String(s).replace(/#/g, '#35;'));

function toMermaid(graph, links) {
  const id = ids(graph);
  const lines = [`flowchart ${graph.direction || 'LR'}`];
  const inGroup = new Set((graph.groups || []).flatMap((g) => g.members));
  const decl = (n, pad) => `${pad}${id.get(n.id)}["${ql(n.label)}${n.sub ? `<br/><i>${ql(n.sub)}</i>` : ''}"]`;
  for (const n of graph.nodes) if (!inGroup.has(n.id)) lines.push(decl(n, '  '));
  (graph.groups || []).forEach((g, i) => {
    lines.push(`  subgraph g${i}["${ql(g.label)}"]`);
    for (const m of g.members) { const n = graph.nodes.find((x) => x.id === m); if (n) lines.push(decl(n, '    ')); }
    lines.push('  end');
  });
  const dotted = [];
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
    return `${pad}${id.get(n.id)} [label="${esc(n.label)}${n.sub ? `\\n${esc(n.sub)}` : ''}" shape=${s.dot} style="${style}" fillcolor="${s.fill}"${url}];`;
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

}
];
var cache = [];
function __r(i) {
  if (cache[i]) return cache[i].exports;
  var m = cache[i] = { exports: {} };
  defs[i].call(m.exports, m, m.exports, __r);
  return m.exports;
}
window.eventline = __r(0);
})();
