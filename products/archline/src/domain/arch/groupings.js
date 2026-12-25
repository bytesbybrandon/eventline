// What `group` (style: services share one store) and `unit` (deploy: services ship as one) have in common.
import { namedKey } from '../keys.js';
import { isName } from './lexer.js';

export const GROUP_LABEL_MAX = 40;

/**
 * A grouping's id comes from its name, so the text alone says which node is which.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = characters in the label
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const slug = (label) => String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/**
 * The key of the microservice with this name: by the @id the draft's ids give it, else by the name (spec 011).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = ids, from namedKey
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const serviceKey = (name, ids) => namedKey('microservice', ['service'], name, ids);

/**
 * Reads a group or unit statement into a grouping with its id, label and unique services, or reports what is wrong.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(b + v) where b = block keys, v = services listed
 * - Cyclomatic Complexity (CC): 10 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 22.5 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function parseGrouping(st, ctx, share, into) {
  const kw = st.keyword;
  if (st.args.length !== 1 || !isName(st.args[0])) return ctx.fail(`${kw} needs one name, then a block: ${kw} Social { services: A, B }`);
  const label = st.args[0].v.trim();
  if (!label || label.length > GROUP_LABEL_MAX) return ctx.fail(`A ${kw} name has 1 to ${GROUP_LABEL_MAX} characters`);
  const id = slug(label);
  if (!id) return ctx.fail(`"${label}" needs at least one letter or digit`);
  if (!st.block) return ctx.fail(`${kw} ${label} needs a block: { services: A, B }`);
  const other = [...st.block.keys()].find((k) => k !== 'services');
  if (other) return ctx.fail(`${kw} takes services only; "${other}" is not a key`);
  const seen = new Set();
  const services = (st.block.get('services') || []).filter((s) => !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
  if (services.length < 2) return ctx.fail(`${kw} ${label} needs at least two services`);
  into.push({ id, label, share, services, line: st.line, endLine: st.endLine });
}

/**
 * A grouping as the document holds it, its services as keys.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(v · i) where v = its services, i = ids, a serviceKey per service
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const toGrouping = (g, ids) => ({ id: g.id, label: g.label, share: g.share, services: g.services.map((s) => serviceKey(s, ids)), line: g.line });

/**
 * Names must differ, and a service can be in one grouping only. Each conflict is reported on the later statement.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(g log g + v) where g = groupings, v = services across them
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function groupingConflicts(list) {
  const byId = new Map();
  const byService = new Map();
  const out = [];
  for (const g of [...list].sort((a, b) => a.line - b.line)) {
    const prev = byId.get(g.id);
    if (prev) out.push({ at: g, other: prev, message: `The name ${g.label} is already used on line ${prev.line}` });
    else byId.set(g.id, g);
    for (const s of g.services) {
      const p = byService.get(s.toLowerCase());
      if (p) out.push({ at: g, other: p, message: `${s} is already in ${p.label} (line ${p.line}); a service belongs to one group or unit` });
      else byService.set(s.toLowerCase(), g);
    }
  }
  return out;
}

/**
 * The lowercase names of the model's services.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S) where S = services
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const knownServices = (services) => new Set(services.map((s) => s.label.toLowerCase()));

/**
 * A hint listing the model's services, or saying it has none yet.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S) where S = services
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 2.5 measured; threshold <= 10
 * - Caching: none
 */
export function servicesHint(services) {
  return services.length
    ? `The imported model's services: ${services.map((s) => s.label).join(', ')}`
    : 'The imported model has no services yet; they come from eventline contexts and boundaries';
}

/**
 * A name that isn't a service of the imported model is kept (it comes back if the model regains it), but flagged.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + v + x · S) where S = services, v = grouped names, x = unknown names, a hint per one
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function unknownServices(list, services) {
  if (!services) return [];
  const known = knownServices(services);
  return list.flatMap((g) => g.services
    .filter((s) => !known.has(s.toLowerCase()))
    .map((s) => ({ at: g, message: `${s} is not a service of the imported model. ${servicesHint(services)}` })));
}
