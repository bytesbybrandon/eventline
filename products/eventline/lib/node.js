'use strict';

/* The Node-only entry (#159): loading a file or folder model reads files, so it stays out of the pure entry and the browser bundle. */
module.exports = { load: require('./folder').load };
