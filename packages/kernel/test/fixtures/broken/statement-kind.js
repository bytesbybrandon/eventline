'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const parse = (text, ctx) => [...example.block.parse(text, ctx), { kind: 'front.unit' }];
module.exports = defineExtension({ ...example, block: { parse }, sidecar: { parse } });
