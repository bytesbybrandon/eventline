'use strict';

/* The entry of site/diagrams.js (#196): what the stubs in site/eventline.js forward to. Not part of the npm package. */
const system = require('../lib/diagram/system');
const { renderGraph } = require('../lib/diagram/graph');
const { toMermaid, toDot } = require('../lib/diagram/export');

module.exports = { ...system, renderGraph, toMermaid, toDot };
