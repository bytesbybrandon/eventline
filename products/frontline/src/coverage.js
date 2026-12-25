// The five coverage checks of contract 1.5, as data: the report prints them, and the front rules turn them into findings.
import { screensOf, readersOf, actorOf, keyOf } from './screens.js';

const ui = (el) => (el.triggers || []).filter((t) => t.type === 'ui');
const listy = (returns) => returns === 'list' || returns === 'page';

function unoffered(model) {
  const entries = model.commands.filter((c) => c.actor && !(c.triggers || []).length).map((c) => ({
    name: c.name, actor: actorOf(model, c.actor)?.name ?? c.actor, planned: c.annotations?.planned === true, line: c.line, command: c,
  }));
  return { entries, findings: entries.map((e) => ({ message: `${e.name} (${e.actor}${e.planned ? ', planned' : ''}) is started by a person and no screen offers it`, line: e.line })) };
}

function unshown(model, cite) {
  const views = model.views.filter((v) => !ui(v).length && !v.annotations?.projection);
  const entries = views.map((v) => ({ name: v.name, line: v.line, meant: Boolean(v.query), timers: readersOf(model, v).filter((r) => r.timer).map((r) => r.policy) }));
  const findings = entries.map((e) => ({
    line: e.line,
    message: (e.meant ? `${e.name} is meant for people and no screen shows it` : `cannot tell whether ${e.name} is meant for people: it has no trigger, @query or @projection`)
      + e.timers.map((p) => `; also read by a timer policy (${cite(p.line, p.endLine)})`).join(''),
  }));
  return { entries, findings };
}

function unmessaged(screens, offered) {
  const entries = [];
  for (const s of screens.filter((x) => x.stated)) {
    for (const p of s.parts.filter((x) => x.kind === 'command')) {
      for (const r of p.refusals.filter((x) => x.message === null)) entries.push({ code: r.code, screen: s.name, line: r.line });
    }
  }
  // Codes of commands no stated screen offers belong to check 1 (contract 1.5).
  const later = offered.flatMap((e) => e.command.branches.filter((b) => b.reject).map((b) => ({ code: b.reject, line: b.line })));
  return { entries, later, findings: entries.map((e) => ({ message: `${e.code} on ${e.screen} has no message`, line: e.line })) };
}

function emptyless(model, screens) {
  const entries = [];
  for (const s of screens.filter((x) => x.stated)) {
    for (const p of s.parts.filter((x) => x.kind === 'view' && listy(x.returns) && x.empty === null)) entries.push({ name: p.name, screen: s.name, line: p.line });
  }
  const lists = model.views.some((v) => v.query && listy(v.query.returns));
  return { entries, lists, findings: entries.map((e) => ({ message: `${e.name} on ${e.screen} has no empty-state text`, line: e.line })) };
}

function stale(model, overlay) {
  const entries = [];
  for (const c of model.commands) {
    const messages = overlay.elements[keyOf('command', c)]?.message || {};
    const codes = new Set(c.branches.filter((b) => b.reject).map((b) => b.reject));
    const line = (c.namespaced || []).find((a) => a.namespace === 'front' && a.name === 'message')?.line ?? c.line;
    for (const code of Object.keys(messages)) if (!codes.has(code)) entries.push({ command: c.name, code, line });
  }
  return { entries, findings: entries.map((e) => ({ message: `the message on ${e.command} names ${e.code}, which the model no longer has`, line: e.line })) };
}

/**
 * The five items in contract order. opts.text lets the screens find a policy's from line; opts.file names citations in finding messages.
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
