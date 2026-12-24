// The load on each operation (a command or a read model) and what it asks of consistency, from the .arch text's C, Q,
// S and default lines. Nothing here touches the graph; ops.js turns it into sizes.
import { readModelsOf } from './data.js';

// What one node is assumed to handle.
export const INSTANCE_RPS = 700;
export const INSTANCE_CONNECTIONS = 1000;
export const GATEWAY_CAPACITY = 10000;
export const READ_NODE_RPS = 10000;
// The load of an operation with none of its own, when the text has no default line either.
export const DEFAULT_LOAD = '20 rps';

// Partition choice / normal-operation choice (PACELC).
export const CONSISTENCIES = ['PA/EL', 'PC/EL', 'PA/EC', 'PC/EC'];

const SCALE = /^(\d+(?:\.\d+)?)\s*([km])?\s*(rps|rpm|per\s+sec(?:ond)?|per\s+min(?:ute)?|msg\/s|concurrent)(?:\s*,\s*burst\s*x\s*(\d+(?:\.\d+)?))?$/i;
const MULTIPLE = { k: 1e3, m: 1e6 };

/**
 * "100k rps, burst x3" -> { text, rps, concurrent, burst }, or null when it isn't a load.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text
 * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over target
 * - Branch Coverage: 70.6% measured; target >= 90%, below target
 * - CRAP Score: 15.7 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function parseScale(text) {
  const written = String(text ?? '').trim().replace(/\s+/g, ' ').replace(/ ,/g, ',');
  const m = SCALE.exec(written);
  if (!m) return null;
  const amount = Number(m[1]) * (MULTIPLE[m[2]?.toLowerCase()] ?? 1);
  const burst = m[4] ? Number(m[4]) : 1;
  if (!(amount > 0) || burst < 1) return null;
  const unit = m[3].toLowerCase();
  const perMinute = unit === 'rpm' || unit.startsWith('per min');
  return { text: written, rps: unit === 'concurrent' ? 0 : perMinute ? amount / 60 : amount, concurrent: unit === 'concurrent' ? amount : 0, messages: unit === 'msg/s', burst };
}

export const SCALE_HINT = 'Write a load like 2k rps, 30k rpm, 1M per min or 500 concurrent, with an optional burst: 2k rps, burst x3';

/**
 * "200ms" or "1.5s" in milliseconds, or null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 85.7% measured; target >= 90%, below target
 * - CRAP Score: 5.1 measured; threshold <= 10
 * - Caching: none
 */
export function parseTimeout(text) {
  const m = /^(\d+(?:\.\d+)?)\s*(ms|s)$/.exec(String(text ?? '').trim());
  return m && Number(m[1]) > 0 ? Number(m[1]) * (m[2] === 's' ? 1000 : 1) : null;
}
export const TIMEOUT_HINT = 'Write a timeout like 200ms or 1.5s';

/**
 * "<100ms p99" -> { text, ms }, the response time every command and read model has unless its own line says otherwise.
 * `ms` is null for one that isn't decided (<?ms). Null when it isn't a response time.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 72.7% measured; target >= 90%, below target
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
export function parseResponseTime(text) {
  const m = /^<\s*(\?+|\d+(?:\.\d+)?)\s*(ms|s)(?:\s+(p\d+(?:\.\d+)?))?$/.exec(String(text ?? '').trim());
  if (!m || Number(m[1]) === 0) return null;
  return { text: `<${m[1]}${m[2]}${m[3] ? ` ${m[3]}` : ''}`, ms: m[1].startsWith('?') ? null : Number(m[1]) * (m[2] === 's' ? 1000 : 1) };
}
export const RESPONSE_TIME_HINT = 'Write a response time like <100ms p99 or <1.5s p95';

/**
 * "100 rps per userId" -> { scale, per }; `per` is null for a limit on all requests together.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text
 * - Cyclomatic Complexity (CC): 5 measured, its callbacks at most 4; target <= 8
 * - Branch Coverage: 85.7% measured; target >= 90%, below target
 * - CRAP Score: 5.1 measured; threshold <= 10
 * - Caching: none
 */
export function parseLimit(text) {
  const written = String(text ?? '').trim();
  const usable = (scale) => (scale && !scale.messages && scale.burst === 1 ? scale : null);
  const total = usable(parseScale(written));
  if (total) return { scale: total, per: null };
  const m = /^(.*\S)\s+per\s+([A-Za-z_][\w-]*)$/.exec(written);
  const each = m && usable(parseScale(m[1]));
  return each ? { scale: each, per: m[2] } : null;
}
export const LIMIT_HINT = 'Write a limit like 100 rps per userId, 1k per min per tenantId, or 5k rps for everyone together';

// The share of a query's requests a CDN is assumed to answer when its line doesn't say.
export const CDN_HIT = 0.9;

/**
 * The part of a query's load that gets past its CDN; everything without one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function afterCdn(op, cdn) {
  if (!cdn) return op;
  const missed = (n) => Math.round(n * (1 - (cdn.hit ?? CDN_HIT)) * 1000) / 1000;
  return { ...op, scale: { ...op.scale, rps: missed(op.scale.rps), concurrent: missed(op.scale.concurrent) } };
}

/**
 * A number in short form to one decimal, such as 1.5k or 2M.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 3.1 measured; threshold <= 10
 * - Caching: none
 */
const short = (n) => {
  const [value, suffix] = n >= 1e6 ? [n / 1e6, 'M'] : n >= 1e3 ? [n / 1e3, 'k'] : [n, ''];
  return `${Number(value.toFixed(1))}${suffix}`;
};

/**
 * A load as text: "110k rps", or "500 concurrent".
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 8.1 measured; threshold <= 10
 * - Caching: none
 */
export const formatLoad = ({ rps, concurrent }, unit = 'rps') => [rps || !concurrent ? `${short(rps)} ${unit}` : null, concurrent ? `${short(concurrent)} concurrent` : null].filter(Boolean).join(' + ');

/**
 * The combined load of some operations, steady and with every burst at once.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = operations
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function sumLoad(operations) {
  const total = { rps: 0, concurrent: 0, peakRps: 0, peakConcurrent: 0 };
  for (const { scale } of operations) {
    total.rps += scale.rps;
    total.concurrent += scale.concurrent;
    total.peakRps += scale.rps * scale.burst;
    total.peakConcurrent += scale.concurrent * scale.burst;
  }
  return total;
}

/**
 * How many nodes a load takes: steady, and at its peak.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function nodesFor(load, rpsEach, connectionsEach) {
  const count = (rps, concurrent) => Math.max(1, Math.ceil(rps / rpsEach + concurrent / connectionsEach));
  return { floor: count(load.rps, load.concurrent), ceiling: count(load.peakRps, load.peakConcurrent) };
}

/**
 * Whether two names are the same, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the two names
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/**
 * Drafts imported before commands were listed still name them by service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) when the draft lists its commands, else O(c) where c = commands of the services and unbound ones
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 60% measured; target >= 90%, below target
 * - CRAP Score: 10.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export const commandsOf = (draft) => draft?.commands
  ?? [...new Set([...(draft?.services || []).flatMap((s) => s.commands), ...(draft?.unboundCommands || [])])].map((name) => ({ name, dedupe: false }));

/**
 * A line can also hold only a consistency, a response time or failure options, which don't size anything.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(l) where l = load lines
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
const isSet = ({ fallback, lines }) => Boolean(fallback?.scale) || lines.some((l) => l.scale);

/**
 * Every command and read model of the model with its load: its own line's, else the default. Streams come last, only
 * those written. `source` says which one it was, or is null while the text has no load at all. A response time from the
 * default line is marked `inherited`; streams don't get one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O((C + Q) · l + s · (Q + v)), C commands, Q read models, l load lines, s stream lines, v events, a find per operation
 * - Cyclomatic Complexity (CC): 4 measured, its callbacks at most 12; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function operationsOf(draft, { fallback, lines }) {
  if (!draft) return [];
  const active = isSet({ fallback, lines });
  const spare = fallback?.scale ?? parseScale(DEFAULT_LOAD);
  const spareSlo = (kind) => (fallback?.slo && kind !== 'S' ? { ...fallback.slo, measure: kind === 'C' ? 'ack' : 'read', inherited: true } : null);
  const op = (kind, name, line, more) => ({
    kind, name, scale: line?.scale ?? spare, source: !active ? null : line?.scale ? 'line' : 'default',
    slo: line?.slo ?? spareSlo(kind), consistency: line?.consistency ?? null, options: line?.options ?? [], ...more,
  });
  const lineFor = (kind, name) => lines.find((l) => l.kind === kind && same(l.name, name));
  const readModels = readModelsOf(draft);
  return [
    ...commandsOf(draft).map((c) => op('C', c.name, lineFor('C', c.name))),
    ...readModels.map((r) => op('Q', r.label, lineFor('Q', r.label), { key: r.key })),
    ...lines.filter((l) => l.kind === 'S').flatMap((l) => {
      const rm = readModels.find((r) => same(r.label, l.name));
      const event = (draft.storeRefs || []).find((e) => same(e, l.name));
      return rm || event ? [op('S', rm?.label ?? event, l, rm ? { key: rm.key } : { event })] : [];
    }),
  ];
}

export const hasLoad = isSet;

/**
 * The answer must reflect the latest write (EC), so no cache or replica may give it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const isStrict = (op) => Boolean(op.consistency?.endsWith('EC'));
/**
 * Copies that may lag are fine (EL). With nothing written, neither holds.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const mayLag = (op) => Boolean(op.consistency?.endsWith('EL'));
/**
 * A command can wait in a queue unless it is strict or its caller waits for the commit.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
const canQueue = (op) => !isStrict(op) && op.slo?.measure !== 'commit';
/**
 * A burst goes through a queue only when the text says the command may wait.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export const isQueued = (op) => op.kind === 'C' && op.scale.burst > 1 && mayLag(op) && canQueue(op);
/**
 * Whether an operation's line has the named option.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(p) where p = the operation's options
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const hasOption = (op, name) => op.options.some((o) => o.name === name);
