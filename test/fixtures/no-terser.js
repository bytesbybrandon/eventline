'use strict';

/* Preload for test/site.test.js: makes require('terser') fail as if the dev dependency were not installed. */
const Module = require('node:module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === 'terser') throw Object.assign(new Error("Cannot find module 'terser'"), { code: 'MODULE_NOT_FOUND' });
  return resolve.call(this, request, ...rest);
};
