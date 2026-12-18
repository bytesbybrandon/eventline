'use strict';

/*
 * Which rules run, and at what severity, under a list of profiles (#160).
 * Composition is the kernel's resolveProfiles; without extensions it runs against eventline's catalogue as a fixed host,
 * so the pure entry and the browser never load the kernel's registry. With extensions, lib/rules/extensions.js passes its registry.
 */
const { resolveProfiles } = require('@productline/kernel/profiles');
const { HOST: DEFINITION } = require('./host');

const HOST = {
  profiles: () => new Map(Object.entries(DEFINITION.profiles).map(([name, def]) => [`eventline:${name}`, def])),
  rules: () => DEFINITION.rules.map((r) => ({ namespace: 'eventline', id: r.id, severity: r.severity, profile: r.profile })),
};
const CACHE = new Map();

/* The profile list of check() or the board's options: profile, profiles, or core. */
function listOf(opts = {}) {
  if (opts.profile !== undefined && opts.profiles !== undefined) throw new Error('Pass profile or profiles, not both');
  if (opts.profiles !== undefined) return opts.profiles.length ? [...opts.profiles] : ['core'];
  return [opts.profile || 'core'];
}

/**
 * The resolved profiles of a list: against the registry when extensions are loaded, else eventline's own, cached per list.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(1) for a list seen before; O(R + P) the first time, R = rules, P = profiles (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: CACHE, one result per list without a registry; the catalogue is fixed, so it never goes stale
 */
function resolve(names, registry) {
  if (registry) return resolveProfiles(registry, names);
  const key = names.join('\u0000');
  if (!CACHE.has(key)) CACHE.set(key, resolveProfiles(HOST, names));
  return CACHE.get(key);
}

/* Whether a resolved list includes eventline:eventmodeling, directly or through includes: the guidelines and the board's to-do read model. */
const todo = (resolved) => resolved.names.includes('eventline:eventmodeling');

module.exports = { listOf, resolve, todo };
