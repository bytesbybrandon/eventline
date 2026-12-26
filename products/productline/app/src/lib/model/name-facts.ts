// What the model says about a selected name, for the panel under the drawing (spec 078 FR-044).
import type { Command, Drawable, Policy } from "./board-view.ts";

/** Words, and the names they are about. */
export type Fact = [words: string, names: string[]];

const recorded = (c: Command) => [...c.branches, c.always].flatMap((b) => b?.emits ?? []).map((e) => e.event);
const holds = (list: { name: string }[], name: string) => list.some((x) => x.name === name);
/** A policy goes by its own name, else by the workers it runs, as its boxes do. */
const calledIn = (p: Policy) => (p.name ? [p.name] : p.rules.flatMap((r) => r.worker ?? []));

/** Everything that reacts to an event or builds on it. */
const usersOf = (m: Drawable, event: string) => [
  ...m.commands.filter((c) => holds(c.on, event)).map((c) => c.name),
  ...m.views.filter((v) => holds(v.sources, event)).map((v) => v.name),
  ...m.policies.filter((p) => p.trigger.event === event).flatMap(calledIn),
];

function ofCommand(m: Drawable, c: Command): Fact[] {
  const events = recorded(c);
  return [
    ["Built from", [...c.from, ...c.on].map((x) => x.name)],
    ["Records", events],
    ["Refuses with", c.branches.flatMap((b) => b.reject ?? [])],
    ["Followed by", events.flatMap((e) => usersOf(m, e))],
  ];
}

function ofView(m: Drawable, v: Drawable["views"][number]): Fact[] {
  const readers = [...m.commands.filter((c) => holds(c.from, v.name)).map((c) => c.name), ...m.policies.filter((p) => holds(p.from, v.name)).flatMap(calledIn)];
  return [["Built from", v.sources.map((s) => s.name)], ["Followed by", readers]];
}

function ofEvent(m: Drawable, name: string): Fact[] {
  const by = [
    ...m.commands.filter((c) => recorded(c).includes(name)).map((c) => c.name),
    ...m.policies.filter((p) => p.rules.some((r) => r.emits.some((e) => e.event === name))).flatMap(calledIn),
  ];
  return [by.length ? ["Recorded by", by] : ["Nothing in the model records it", []], ["Followed by", usersOf(m, name)]];
}

function ofPolicies(ps: Policy[]): Fact[] {
  const rules = ps.flatMap((p) => p.rules);
  return [
    ["Runs after", ps.flatMap((p) => p.trigger.event ?? [])],
    ["Runs", ps.flatMap((p) => p.trigger.schedule ?? [])],
    ["Built from", ps.flatMap((p) => p.from.map((f) => f.name))],
    ["Records", rules.flatMap((r) => r.emits.map((e) => e.event))],
    ["Followed by", rules.flatMap((r) => r.command?.name ?? [])],
  ];
}

/**
 * What the model says about a name: what it is built from, records and refuses with, and what follows it, each name once.
 * `line` tells two statements with one name apart.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (once per selection, while the panel is open)
 * - Complexity: O(S) where S = statements
 * - Cyclomatic Complexity (CC): 5 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/name-facts.test.ts; target >= 80%
 * - CRAP Score: 5.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function factsOf(m: Drawable, name: string, line?: number): Fact[] {
  const find = <T extends { name: string | null; line: number }>(list: T[]) => list.find((x) => x.name === name && x.line === line) ?? list.find((x) => x.name === name);
  const command = find(m.commands);
  const view = find(m.views);
  const policies = m.policies.filter((p) => calledIn(p).includes(name));
  const facts = command ? ofCommand(m, command)
    : view ? ofView(m, view)
    : m.events.has(name) ? ofEvent(m, name)
    : policies.length ? ofPolicies(policies)
    : ([["Sends", m.commands.filter((c) => c.actor === name).map((c) => c.name)]] as Fact[]);
  return facts.map(([words, names]): Fact => [words, [...new Set(names)]]).filter(([words, names]) => names.length || words.startsWith("Nothing"));
}
