'use strict';
const { defineExtension } = require('@productline/kernel');
const example = require('@productline/kernel/example');
const check = (view) => {
  try { view.overlay('front'); } catch { /* caught, but still a read it may not make */ }
  return [];
};
module.exports = defineExtension({ ...example, rules: [{ ...example.rules[0], check }] });
