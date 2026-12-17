'use strict';

/* The productline kernel: the contract extensions and hosts share.
 * It stays pure, with no file system, network or process access, so a product can bundle it for the browser.
 * test/purity.test.js runs it in a sandbox that has none of those.
 * The conformance suite (./conformance.js) and the example extension (./example.js) are separate entries.
 */
const ids = require('./lib/ids');
const { defineExtension } = require('./lib/extension');
const { createRegistry } = require('./lib/registry');
const { runCarrier } = require('./lib/carrier');
const { buildOverlay, createView } = require('./lib/overlay');
const { runRules } = require('./lib/rules');
const { TIERS, SEVERITIES, finding, acceptRule, canAccept, KernelError } = require('./lib/diagnostics');
const { createSourceMap } = require('./lib/source-map');
const { resolveProfiles } = require('./lib/profiles');

module.exports = {
  ids: Object.freeze({ ID: ids.ID, isId: ids.isId, KINDS: ids.KINDS, elementKey: ids.elementKey, createIndex: ids.createIndex }),
  defineExtension,
  createRegistry,
  runCarrier,
  buildOverlay,
  createView,
  runRules,
  TIERS,
  SEVERITIES,
  finding,
  acceptRule,
  canAccept,
  KernelError,
  createSourceMap,
  resolveProfiles,
};
