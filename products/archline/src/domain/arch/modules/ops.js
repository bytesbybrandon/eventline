// arch.ops: the load, response time, consistency and failure handling of each operation. C lines are for commands, Q for
// read models, S for streams, and one default line covers the operations without a load of their own.
import { defaultRuntime } from '../../compute.js';
import { failureOf } from '../../failure.js';
import { CONSISTENCIES, DEFAULT_LOAD, INSTANCE_RPS, INSTANCE_CONNECTIONS, READ_NODE_RPS, SCALE_HINT, TIMEOUT_HINT, LIMIT_HINT, RESPONSE_TIME_HINT, parseScale, parseTimeout, parseLimit, parseResponseTime, afterCdn, sumLoad, nodesFor, formatLoad, hasLoad, isStrict, mayLag, isQueued, hasOption } from '../../load.js';
import { runFor, targetKey, repeated } from './deploy.js';
import { serviceKey } from '../groupings.js';

/**
 * Whether two names match, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const KINDS = { C: 'command', Q: 'read model', S: 'stream' };
const MEASURES = { C: ['ack', 'commit'], Q: ['read'], S: ['read'] };
const OPTIONS = {
  idempotent: { kinds: 'C', args: true },
  cache: { kinds: 'Q' },
  'fail-closed': { kinds: 'CQ' },
  'fail-open': { kinds: 'CQ' },
  degrades: { kinds: 'CQ', args: true },
  timeout: { kinds: 'CQ', args: true, reads: parseTimeout, hint: TIMEOUT_HINT },
  limit: { kinds: 'CQ', args: true, reads: parseLimit, hint: LIMIT_HINT },
  ephemeral: { kinds: 'S' },
  'drop-on-backpressure': { kinds: 'S' },
};

const LINE = /^:\s*([^\s()"|]+)\s*\(([^)]*)\)\s*(.*)$/;
const SLO = /^->\s*<\s*(\?+|\d+(?:\.\d+)?)\s*(ms|s)(?!\w)((?:\s+(?:ack|commit|read|p\d+(?:\.\d+)?)(?![\w-]))*)\s*/;
const OPTION = /^([a-z][a-z-]*)(?:\s*\(((?:"(?:\\.|[^"\\])*"|[^")])*)\))?\s*/;
const EXAMPLES = {
  C: 'C: postTweet (2k rps, burst x3) -> <100ms ack p99 | PA/EL idempotent(tweetId)',
  Q: 'Q: UserTimeline (50k rps) -> <200ms read p95 | PA/EL cache',
  S: 'S: UserTimeline (10k msg/s) -> <20ms p95 | PA/EL ephemeral',
};

/**
 * The argument tokens written back as text, with strings quoted.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = tokens
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const written = (tokens) => tokens.map((t) => (t.t === 'str' ? `"${t.v.replace(/["\\]/g, '\\$&')}"` : t.v ?? t.t)).join(' ').replace(/ ,/g, ',');

/**
 * Reads what is between the parentheses: null for nothing or ?, undefined when it isn't a load.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function readScale(text, kind, ctx) {
  if (!text.trim() || /^\?+$/.test(text.trim())) return null;
  const scale = parseScale(text);
  if (!scale) { ctx.fail(`"${text.trim()}" is not a load. ${SCALE_HINT}`); return undefined; }
  if (scale.messages && kind !== 'S') { ctx.fail('msg/s is for streams (S lines); use rps here'); return undefined; }
  return scale;
}

/**
 * The response time after ->, as { slo, rest }, or null once ctx.fail has said what is wrong.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 13 measured; target <= 8, over target
 * - Branch Coverage: 95% measured; target >= 90%
 * - CRAP Score: 13.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function readSlo(rest, kind, ctx) {
  if (!rest.startsWith('->')) return { slo: null, rest };
  const s = SLO.exec(rest);
  if (!s) return ctx.fail('After -> goes a response time, such as <100ms p99 or <1.5s read p95. Write <?ms while it is undecided') ?? null;
  const words = s[3].trim().split(' ').filter(Boolean);
  const measures = words.filter((w) => !w.startsWith('p'));
  const percentiles = words.filter((w) => w.startsWith('p'));
  if (measures.length > 1 || percentiles.length > 1) return ctx.fail('A response time takes one measure and one percentile, such as <100ms commit p99') ?? null;
  if (measures[0] && !MEASURES[kind].includes(measures[0])) return ctx.fail(`A ${KINDS[kind]} is measured at ${MEASURES[kind].join(' or ')}, not ${measures[0]}`) ?? null;
  const text = s[0].slice(2).trim();
  return { slo: { text, ms: s[1].startsWith('?') ? null : Number(s[1]) * (s[2] === 's' ? 1000 : 1), measure: measures[0] ?? MEASURES[kind][0] }, rest: rest.slice(s[0].length) };
}

/**
 * The consistency after |, as { consistency, rest }, or null once ctx.fail has said what is wrong.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function readConsistency(rest, ctx) {
  if (!rest.startsWith('|')) return { consistency: null, rest };
  const consistency = CONSISTENCIES.find((c) => new RegExp(`^\\|\\s*${c}(?![\\w/])`).test(rest)) ?? null;
  if (!consistency) return ctx.fail(`After | goes one of ${CONSISTENCIES.join(', ')}`) ?? null;
  return { consistency, rest: rest.slice(rest.indexOf(consistency) + consistency.length).trim() };
}

/**
 * One option at the start of rest, as { option, rest }, or null once ctx.fail has said what is wrong.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o) where o = options read so far
 * - Cyclomatic Complexity (CC): 19 measured; target <= 8, over target
 * - Branch Coverage: 94.7% measured; target >= 90%
 * - CRAP Score: 19.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function readOption(rest, kind, options, ctx) {
  const o = OPTION.exec(rest);
  const known = o && Object.hasOwn(OPTIONS, o[1]) ? OPTIONS[o[1]] : null;
  const allowed = Object.keys(OPTIONS).filter((k) => OPTIONS[k].kinds.includes(kind)).join(', ');
  if (!known || !known.kinds.includes(kind)) return ctx.fail(`"${o?.[1] ?? rest}" is not an option of a ${KINDS[kind]}. Options: ${allowed}`) ?? null;
  if (Boolean(known.args) !== Boolean(o[2]?.trim())) return ctx.fail(known.args ? `${o[1]} needs a value in parentheses` : `${o[1]} takes no value`) ?? null;
  if (known.reads && !known.reads(o[2])) return ctx.fail(`"${o[2].trim()}" is not a ${o[1]}. ${known.hint}`) ?? null;
  if (options.some((x) => x.name === o[1])) return ctx.fail(`${o[1]} is written twice`) ?? null;
  return { option: { name: o[1], args: o[2]?.trim() ?? null }, rest: rest.slice(o[0].length) };
}

/**
 * The options of a line, in order, or null once ctx.fail has said what is wrong.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o²) where o = options on the line, a some over earlier options per option
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function readOptions(text, kind, ctx) {
  const options = [];
  for (let rest = text; rest;) {
    const read = readOption(rest, kind, options, ctx);
    if (!read) return null;
    options.push(read.option);
    rest = read.rest;
  }
  return options;
}

/**
 * A C, Q or S line: a name and its load, then a response time, a consistency and options, each read in turn.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t + o²) where t = tokens, o = options on the line
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 8; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const operation = (kind) => (st, ctx) => {
  const m = LINE.exec(written(st.args));
  if (!m || st.block) return ctx.fail(`A ${kind} line names a ${KINDS[kind]} and its load, such as ${EXAMPLES[kind]}`);
  const [, name, load] = m;
  const scale = readScale(load, kind, ctx);
  if (scale === undefined) return undefined;
  const timed = readSlo(m[3], kind, ctx);
  const consistent = timed && readConsistency(timed.rest, ctx);
  const optionsText = consistent?.rest.trim();
  const options = consistent && readOptions(optionsText, kind, ctx);
  if (!options) return undefined;
  return ctx.own.lines.push({ kind, name, scale, slo: timed.slo, consistency: consistent.consistency, options, optionsText, line: st.line, endLine: st.endLine });
};

/**
 * An ops line with its load filled in from the default line, else the default load.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
const asOperation = (line, fallback) => ({ ...line, scale: line.scale ?? fallback?.scale ?? parseScale(DEFAULT_LOAD) });
/**
 * The ops lines of one kind, each with its load filled in.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = ops lines
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const linesOf = (own, kind) => own.lines.filter((l) => l.kind === kind).map((l) => asOperation(l, own.fallback));
/**
 * The command and read model lines, with their response time filled in and their failure options read.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n · o) where n = ops lines, o = options per line
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 4; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const failures = (own) => own.lines.filter((l) => l.kind !== 'S').map((l) => ({ l: { ...l, slo: l.slo ?? own.fallback?.slo ?? null }, ...failureOf(l) }));

export default {
  name: 'ops',
  requires: ['style', 'deploy', 'data'],
  /**
   * The empty state of the ops module.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(1)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  init: () => ({ lines: [], fallback: null }),
  statements: {
    C: operation('C'),
    Q: operation('Q'),
    S: operation('S'),
    /**
     * Reads the default line: the load and response time of operations without their own.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(t) where t = tokens
     * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
     * - Branch Coverage: 55.6% measured; target >= 90%, below target
     * - CRAP Score: 18.8 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    default(st, ctx) {
      const prev = ctx.own.fallback;
      if (prev) return ctx.fail(`default is already set on line ${prev.line}`);
      const m = /^\(([^)]*)\)\s*(?:->\s*(.*))?$/.exec(written(st.args));
      if (!m || st.block || (!m[1].trim() && !m[2])) return ctx.fail(`default takes the load of operations without one, and a response time if you like: default (${DEFAULT_LOAD}) -> <100ms p99`);
      const scale = readScale(m[1], 'C', ctx);
      if (scale === undefined) return undefined;
      const slo = m[2] === undefined ? null : parseResponseTime(m[2]);
      if (m[2] !== undefined && !slo) return ctx.fail(`"${m[2]}" is not a response time for every operation. ${RESPONSE_TIME_HINT}, with nothing after it`);
      ctx.own.fallback = { scale, slo, line: st.line, endLine: st.endLine };
      return undefined;
    },
  },
  checks: [
    /**
     * A second line of one kind for one operation.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(l) where l = operation lines
     * - Cyclomatic Complexity (CC): 1 measured; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    ({ own }) => repeated(own.lines, (l) => `${l.kind}:${l.name.toLowerCase()}`, (l, p) => `${l.name} already has a ${l.kind} line on line ${p.line}`),
    /**
     * An operation line of the wrong kind: a read model on a C line, or a command on a Q or S line.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(l + C + R) where l = operation lines, C = commands, R = read models, each name found in a Set built once
     * - Cyclomatic Complexity (CC): 3 counted by hand, its callbacks at most 10, the per-line one over target; target <= 8
     * - Branch Coverage: 77.8% measured (lcov, 14 of 18 branches, callbacks included); target >= 90%, below target
     * - CRAP Score: 3.1 from these; threshold <= 10
     * - Caching: none
     */
    ({ own, commands, readModels }) => {
      const lower = (name) => String(name).toLowerCase();
      const commandNames = new Set((commands || []).map((c) => lower(c.name)));
      const readModelNames = new Set((readModels || []).map((r) => lower(r.label)));
      return own.lines.flatMap((l) => {
        const isCommand = commandNames.has(lower(l.name));
        const isReadModel = readModelNames.has(lower(l.name));
        if (l.kind === 'C' && isReadModel && !isCommand) return [{ at: l, message: `${l.name} is a read model; write Q: ${l.name}` }];
        if (l.kind === 'Q' && isCommand && !isReadModel) return [{ at: l, message: `${l.name} is a command; write C: ${l.name}` }];
        if (l.kind === 'S' && isCommand && !isReadModel) return [{ at: l, message: `${l.name} is a command; a stream pushes a read model or an event` }];
        return [];
      });
    },
  ],
  rules: [
    {
      id: 'unknown-reference',
      /**
       * Reports ops lines that name no command, read model or event of the imported model.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · (C + R + E)) where n = ops lines, C = commands, R = read models, E = events
       * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 3.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, commands, readModels, events }) => {
        if (!commands || !readModels) return [];
        // A command where a read model goes, or the reverse, is reported by the checks above.
        const operations = [...commands.map((c) => c.name), ...readModels.map((r) => r.label)];
        const known = (l) => [...operations, ...(l.kind === 'S' ? events || [] : [])].some((n) => same(n, l.name));
        return own.lines.filter((l) => !known(l))
          .map((l) => ({ at: l, message: `${l.name} is not a ${l.kind === 'S' ? 'read model or event' : KINDS[l.kind]} of the imported model, so this line isn't used` }));
      },
    },
    // The next ones are about the design, not the text, so they never stop it from being applied.
    {
      id: 'query-consistency',
      /**
       * Reports strict read model lines whose read model is not updated with the write.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n + q · R) where n = ops lines, q = Q lines, R = read models
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, readModels }) => linesOf(own, 'Q').filter((l) => isStrict(l) && (readModels || []).some((r) => same(r.label, l.name) && r.update !== 'inline'))
        .map((l) => ({ at: l, message: `${l.name} must return the latest data (${l.consistency}), but the model doesn't update it with the write. Add @update(inline) to the read model, or use PA/EL` })),
    },
    {
      id: 'stale-copy',
      /**
       * Reports the caches, CDNs and replicas a strict read model line can't use.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n + q · (R + K + m)) where q = Q lines, R = read models, K = cache and cdn lines, m = read models in stores
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 8; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required, readModels }) => linesOf(own, 'Q').filter(isStrict).flatMap((l) => {
        const rm = (readModels || []).find((r) => same(r.label, l.name));
        const line = required.data.caches.find((c) => same(c.target, l.name));
        const cached = hasOption(l, 'cache') || (line ? line.engine !== 'none' : Boolean(rm?.cache));
        const store = required.data.stores.find((s) => s.replicas && s.readModels.some((n) => same(n, l.name)));
        const cdn = required.data.cdns.find((c) => same(c.target, l.name));
        return [
          ...(cdn ? [{ at: cdn, message: `${l.name} must return the latest data (${l.consistency}), which a CDN can't promise, so its CDN isn't drawn` }] : []),
          ...(cached ? [{ at: l, message: `${l.name} must return the latest data (${l.consistency}), which a cache can't promise, so its cache isn't drawn` }] : []),
          ...(store ? [{ at: l, message: `${l.name} must return the latest data (${l.consistency}), so its reads can't use the replicas of ${store.label}` }] : []),
        ];
      }),
    },
    {
      id: 'read-capacity',
      /**
       * Reports read models whose read load needs more nodes than their cache, replicas or shards give.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n + q · (R + K + m)) where q = Q lines, R = read models, K = cache and cdn lines, m = read models in stores
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 15; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required, readModels }) => linesOf(own, 'Q').flatMap((l) => {
        const rm = (readModels || []).find((r) => same(r.label, l.name));
        if (!rm) return [];
        const cdn = isStrict(l) ? undefined : required.data.cdns.find((c) => same(c.target, l.name));
        const load = sumLoad([afterCdn(l, cdn)]);
        const { ceiling } = nodesFor(load, READ_NODE_RPS, READ_NODE_RPS);
        const line = required.data.caches.find((c) => same(c.target, l.name));
        const cached = !isStrict(l) && (hasOption(l, 'cache') || (line ? line.engine !== 'none' : Boolean(rm.cache)));
        const store = required.data.stores.find((s) => s.readModels.some((n) => same(n, l.name)));
        if (ceiling < 2 || cached) return [];
        const problem = `${l.name} needs about ${ceiling} nodes for its reads`;
        if (isStrict(l)) return store?.shard ? [] : [{ at: l, message: `${problem}, and replicas can't serve the latest data. Shard its store` }];
        if (!mayLag(l)) return [{ at: l, message: `${problem}. Add | PA/EL if its reads may lag, so it can have replicas` }];
        return store && store.replicas + 1 < ceiling ? [{ at: l, message: `${problem}, and ${store.label} has ${store.replicas + 1}. Set replicas: ${ceiling - 1} on the store` }] : [];
      }),
    },
    {
      id: 'idempotency-missing',
      /**
       * Reports queued commands without an idempotency key.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n + c · C) where n = ops lines, c = C lines, C = commands
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 4; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, commands }) => linesOf(own, 'C')
        .filter((l) => isQueued(l) && !hasOption(l, 'idempotent') && !(commands || []).some((c) => same(c.name, l.name) && c.dedupe))
        .map((l) => ({ at: l, message: `${l.name} goes through a queue during bursts, and a queue can deliver twice. Add idempotent(<field>) with the field that tells repeats apart` })),
    },
    {
      id: 'timeout-missing',
      /**
       * Reports lines that say what happens on failure but not when waiting counts as failing.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · o) where n = ops lines, o = options per line
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own }) => failures(own).filter((f) => f.onFailure && !f.timeout)
        .map(({ l, onFailure }) => ({ at: l, message: `${l.name} says what happens when it fails (${onFailure}), but not when waiting counts as failing. Add timeout(<duration>)` })),
    },
    {
      id: 'failure-undecided',
      /**
       * Reports lines that both fail open and fail closed, or time out with nothing said about what follows.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · o) where n = ops lines, o = options per line
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 5; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own }) => failures(own).flatMap(({ l, onFailure, timeout }) => {
        if (hasOption(l, 'fail-open') && hasOption(l, 'fail-closed')) return [{ at: l, message: `${l.name} both fails open and fails closed. Keep one of them` }];
        return timeout && !onFailure ? [{ at: l, message: `${l.name} gives up after ${timeout}, and nothing says what happens then. Add fail-closed, fail-open or degrades("...")` }] : [];
      }),
    },
    {
      id: 'timeout-over-slo',
      /**
       * Reports lines whose timeout is longer than their response time allows.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · o) where n = ops lines, o = options per line
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 4; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own }) => failures(own).filter((f) => f.timeout && f.l.slo?.ms && parseTimeout(f.timeout) > f.l.slo.ms)
        .map(({ l, timeout }) => ({ at: l, message: `${l.name} waits up to ${timeout}, longer than its response time allows (${l.slo.text})` })),
    },
    {
      id: 'fail-open-strict',
      /**
       * Reports strict lines that fail open or degrade.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · o) where n = ops lines, o = options per line
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own }) => failures(own).filter((f) => isStrict(f.l) && ['fail-open', 'degrades'].includes(f.onFailure))
        .map(({ l, onFailure }) => ({ at: l, message: `${l.name} must be right every time (${l.consistency}), but ${onFailure} lets it go on without the real answer. Use fail-closed` })),
    },
    {
      id: 'limit-below-load',
      /**
       * Reports lines whose total limit is below the load they get.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n · o) where n = ops lines, o = options per line
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 8; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own }) => failures(own).flatMap(({ l, limit }) => {
        const total = limit && parseLimit(limit);
        if (!total || total.per || !l.scale || !l.scale.rps || !total.scale.rps || total.scale.rps >= l.scale.rps) return [];
        return [{ at: l, message: `${l.name} is limited to ${limit}, below the ${formatLoad(l.scale)} it gets, so normal traffic is refused` }];
      }),
    },
    {
      id: 'scale-below-load',
      /**
       * Reports fixed counts below what the load of the commands they handle needs.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n + F · (Q · U + S · M + h · c)), F = scale lines, Q = run lines, U = units, S = services, M = members, h = their commands, c = C lines
       * - Cyclomatic Complexity (CC): 7 measured, its callbacks at most 8; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 7.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required, services, commands, ids }) => {
        if (!services || !commands || !hasLoad(own)) return [];
        const { units, scales, runs } = required.deploy;
        const topology = required.style.style?.topology;
        if (!topology || topology === 'monolith') return [];
        const lines = linesOf(own, 'C');
        return scales.flatMap((s) => {
          const key = targetKey(units, s.target, ids);
          if ((runFor(units, runs, s.target)?.on ?? defaultRuntime(topology)) === 'functions') return [];
          const members = units.find((u) => `og:${u.id}` === key)?.services.map((n) => serviceKey(n, ids)) ?? [key];
          const handled = services.filter((x) => members.includes(x.key)).flatMap((x) => x.commands);
          if (!handled.length) return [];
          const load = sumLoad(handled.map((name) => lines.find((l) => same(l.name, name)) ?? asOperation({ scale: null }, own.fallback)));
          const { ceiling } = nodesFor(load, INSTANCE_RPS, INSTANCE_CONNECTIONS);
          return s.instances < ceiling ? [{ at: s, message: `${s.target} is fixed at ${s.instances}, but its load (${formatLoad(load)}) needs about ${ceiling}` }] : [];
        });
      },
    },
    {
      id: 'unprofiled',
      /**
       * Lists the commands and read models sized from the default load, when any load is set.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O((C + R) · n) where C = commands, R = read models, n = ops lines, a some over lines per name
       * - Cyclomatic Complexity (CC): 8 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 8.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, commands, readModels }) => {
        if (!hasLoad(own)) return [];
        const has = (kind, name) => own.lines.some((l) => l.kind === kind && l.scale && same(l.name, name));
        const names = [...(commands || []).map((c) => c.name).filter((n) => !has('C', n)), ...(readModels || []).map((r) => r.label).filter((n) => !has('Q', n))];
        const load = own.fallback?.scale?.text ?? DEFAULT_LOAD;
        return names.length ? [{ at: own.fallback, message: `Sized from the default (${load}): ${names.join(', ')}` }] : [];
      },
    },
  ],
  /**
   * Writes the ops lines and the default into the resolved fields, without their positions.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(n) where n = ops lines
   * - Cyclomatic Complexity (CC): 2 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 2.0 measured; threshold <= 10
   * - Caching: none
   */
  resolve(own, fields) {
    const strip = ({ line, endLine, optionsText, ...rest }) => rest;
    fields.operations = { fallback: own.fallback && strip(own.fallback), lines: own.lines.map(strip) };
  },
};
