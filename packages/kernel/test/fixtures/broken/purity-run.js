'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
module.exports = defineExtension({ ...example, sidecar: { parse: (text, ctx) => (process.env.X ? [] : example.sidecar.parse(text, ctx)) } });
