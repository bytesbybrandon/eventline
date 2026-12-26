// The five coverage checks of contract 1.5, as data: the report prints them, and the front rules turn them into findings.
import { screensOf, readersOf, actorOf, elementsOn, isComponent, isList, factsOf, keyOf, lineOf, unreached } from './screens.js';

const ui = (el) => (el.triggers || []).filter((t) => t.type === 'ui');
// What a check looked at, as [passes, entry] pairs, split into the entries that pass and those that do not.
const split = (looked) => ({ passed: looked.filter(([ok]) => ok).map(([, e]) => e), entries: looked.filter(([ok]) => !ok).map(([, e]) => e) });

function unoffered(model) {
  const entry = (c) => ({ name: c.name, actor: actorOf(model, c.actor)?.name ?? c.actor, planned: c.annotations?.planned === true, line: c.line, command: c });
  const entries = unreached(model).map(entry);
  const passed = model.commands.filter((c) => c.actor && ui(c).length && !isComponent(model, c.actor)).map(entry);
  return { entries, passed, findings: entries.map((e) => ({ message: `${e.name} (${e.actor}${e.planned ? ', planned' : ''}) is started by a person and no screen offers it`, line: e.line })) };
}

function unshown(model, cite) {
  const entry = (v) => ({ name: v.name, line: v.line, meant: Boolean(v.query), timers: readersOf(model, v).filter((r) => r.timer).map((r) => r.policy) });
  const entries = model.views.filter((v) => !ui(v).length && !v.annotations?.projection).map(entry);
  const passed = model.views.filter((v) => ui(v).length).map(entry);
  const findings = entries.map((e) => ({
    line: e.line,
    message: (e.meant ? `${e.name} is meant for people and no screen shows it` : `cannot tell whether ${e.name} is meant for people: it has no trigger, @query or @projection`)
      + e.timers.map((p) => `; also read by a timer policy (${cite(p.line, p.endLine)})`).join(''),
  }));
  return { entries, passed, findings };
}

function unmessaged(screens, offered) {
  const refusals = [];
  for (const s of screens.filter((x) => x.stated)) {
    for (const p of elementsOn(s, 'command')) for (const r of p.refusals) refusals.push([r.message !== null, { code: r.code, screen: s.name, line: r.line }]);
  }
  const { passed, entries } = split(refusals);
  // Codes of commands no stated screen offers belong to check 1 (contract 1.5).
  const later = offered.flatMap((e) => e.command.branches.filter((b) => b.reject).map((b) => ({ code: b.reject, line: b.line })));
  return { entries, passed, later, findings: entries.map((e) => ({ message: `${e.code} on ${e.screen} has no message`, line: e.line })) };
}

function emptyless(model, screens) {
  const shown = [];
  for (const s of screens.filter((x) => x.stated)) {
    for (const p of elementsOn(s, 'view').filter((x) => isList(x.returns))) shown.push([p.empty !== null, { name: p.name, screen: s.name, line: p.line }]);
  }
  const { passed, entries } = split(shown);
  const lists = model.views.some((v) => v.query && isList(v.query.returns));
  return { entries, passed, lists, findings: entries.map((e) => ({ message: `${e.name} on ${e.screen} has no empty-state text`, line: e.line })) };
}

/**
 * What a name in a front fact stands in, as the report and the findings say it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
export const namedBy = (e) => (e.fact ? `@front.${e.fact} on ${e.name} names ${e.code}` : `the message on ${e.command} names ${e.code}`);

function stale(model, overlay) {
  const names = [];
  const screens = new Set([...model.views, ...model.commands].flatMap(ui).map((t) => t.name));
  // FR-033: the screen a list opens, and the parameters that come from the session.
  // Two blocks can define one element, and its facts are then those of both.
  let params = null;
  const has = (kind, el, name) => {
    params ??= new Set([['view', model.views], ['command', model.commands]].flatMap(([k, els]) => els.flatMap((e) => { const key = keyOf(k, e); return e.paramDefs.map((p) => `${key} ${p.name}`); })));
    return params.has(`${keyOf(kind, el)} ${name}`);
  };
  const layout = (kind, el) => {
    const { opens = null, session = [], message = {} } = factsOf(overlay, kind, el);
    const add = (fact, code, known) => {
      const line = lineOf(el, 'front', fact);
      if (line !== null) names.push([known, { name: el.name, fact, code, line }]);
    };
    if (opens !== null) add('opens', opens, screens.has(opens));
    for (const name of session) add('session', name, has(kind, el, name));
    return message;
  };
  for (const v of model.views) layout('view', v);
  for (const c of model.commands) {
    const messages = layout('command', c);
    const codes = new Set(c.branches.filter((b) => b.reject).map((b) => b.reject));
    const line = lineOf(c, 'front', 'message') ?? c.line;
    for (const code of Object.keys(messages)) names.push([codes.has(code), { command: c.name, code, line }]);
  }
  const { passed: found, entries } = split(names);
  return { entries, found, findings: entries.map((e) => ({ message: `${namedBy(e)}, which the model no longer has`, line: e.line })) };
}

/**
 * The five items in contract order, each with the entries that fail it and those that pass (spec 080 FR-008).
 * stale-front-fact gives the names the model has as found, which no count uses, so writing a message adds a pass and not a check. opts.text lets the screens find a policy's from line; opts.file names citations in finding messages.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(C + V + P + M) where C, V, P, M = commands, read models, screen parts and message codes
 * - Cyclomatic Complexity (CC): 2 measured, its helpers at most 8; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 8.0 measured, its highest helper; threshold <= 15
 * - Caching: none; the per-model indexes of screens.js
 */
export function coverage(model, overlay, opts = {}) {
  const cite = (a, b) => `${opts.file || ''}:${a}${b && b !== a ? `-${b}` : ''}`;
  const { screens } = screensOf(model, overlay, opts.text);
  const one = unoffered(model);
  return [
    { id: 'unoffered-command', ...one },
    { id: 'unshown-read-model', ...unshown(model, cite) },
    { id: 'unmessaged-refusal', ...unmessaged(screens, one.entries) },
    { id: 'list-without-empty', ...emptyless(model, screens) },
    { id: 'stale-front-fact', ...stale(model, overlay) },
  ];
}
