// What the whole system promises: an availability target and the zones it runs in, from the .arch text's `target` and
// `zones` lines.
import { addNode } from './graph.js';
import { addZones, ensureLoadBalancer, scaleApi } from './entry.js';

export const MAX_ZONES = 10;
export const TARGET_HINT = 'Write an availability target from 90% to 99.9999%, such as 99.95%';
export const ZONES_HINT = `zones takes a whole number from 2 to ${MAX_ZONES}, such as zones 3`;

/**
 * "99.95%" -> 99.95, or null when it isn't a target.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text, one anchored regex
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 80% measured; target >= 90%, below target
 * - CRAP Score: 4.1 measured; threshold <= 10
 * - Caching: none
 */
export function parseTarget(text) {
  const m = /^(\d{2}(?:\.\d{1,4})?)\s*%?$/.exec(String(text ?? '').trim());
  return m && Number(m[1]) >= 90 ? Number(m[1]) : null;
}

/**
 * Whether n is a whole number of zones from 2 to MAX_ZONES.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const isZones = (n) => Number.isInteger(n) && n >= 2 && n <= MAX_ZONES;

/**
 * The fewest instances and zones that a target and a number of zones (either may be null) ask for.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function minimumFor(target, zones) {
  const spread = zones ?? (target >= 99.999 ? 2 : 1);
  return { instances: Math.max(spread, target >= 99.99 ? 2 : 1), zones: spread };
}

/**
 * Runs after sizing, so it only raises counts.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + n · t + z) where n = instances, t = edges of the first API, z = zones
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function applyAvailability(g, { target, zones }) {
  const minimum = minimumFor(target, zones);
  if (target) addNode(g, { id: 'r:health', role: 'health', kind: 'ops', label: 'Health Checks / Failover', detail: `target ${target}%` });
  if (minimum.instances > 1) {
    ensureLoadBalancer(g);
    scaleApi(g, minimum.instances);
  }
  if (minimum.zones > 1) addZones(g, minimum.zones);
}
