'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const parse = (text, ctx) => example.block.parse(text, ctx).filter((e) => !('element' in e));
module.exports = defineExtension({ ...example, block: { parse } });
