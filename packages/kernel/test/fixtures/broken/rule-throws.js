'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
module.exports = defineExtension({ ...example, rules: [{ ...example.rules[0], check: () => { throw new Error('no owners today'); } }] });
