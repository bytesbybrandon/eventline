'use strict';

/* The parse-only entry (#282): a browser that only parses gets the parser without the rules and the diagram the main entry requires. */
module.exports = { parse: require('./parser').parse };
