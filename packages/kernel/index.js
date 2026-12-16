'use strict';

/* The productline kernel: code the products share.
 * It stays pure, with no file system, network or process access, so a product can bundle it for the browser.
 * test/purity.test.js runs it in a sandbox that has none of those.
 */
module.exports = {};
