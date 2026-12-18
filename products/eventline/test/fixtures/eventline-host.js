'use strict';
/* eventline's host definition for the conformance suite (#161). The suite's sandbox cannot read package.json, so the version is
 * written here; it matters only for requires, and the host requires nothing. */
module.exports = { ...require('../../lib/rules/host').HOST, version: '1.23.0' };
