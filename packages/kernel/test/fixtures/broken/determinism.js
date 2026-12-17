'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
let n = 0;
module.exports = defineExtension({ ...example, annotations: { owner: { ...example.annotations.owner, parse: (raw) => ({ team: raw.trim(), seen: n++ }) } } });
