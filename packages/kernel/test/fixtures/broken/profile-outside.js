'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const base = example.rules[0];
module.exports = defineExtension({ ...example, rules: [{ ...base, check: () => [{ message: 'x', rule: 'strict-only' }] }, { ...base, id: 'strict-only', profile: 'strict', check: () => [] }] });
