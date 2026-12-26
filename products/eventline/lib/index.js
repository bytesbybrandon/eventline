'use strict';

/* Public API: parse a model, check it, draw it. Pure functions, no I/O, safe to bundle for a browser. */
const { parse, ParseError } = require('./parser');
const { check, RULES } = require('./rules');
const { render, KINDS } = require('./diagram');
const { linkMap } = require('./diagram/links');
const { KEYWORDS, SERVICE_KINDS, USUAL_TYPES, ANNOTATION_TABLE, ANNOTATIONS, declarationPattern } = require('./keywords');
const { EXPLANATIONS } = require('./explanations');
const { responseOf } = require('./model');
const { blockComments } = require('./comments');
const { flowPaths } = require('./flows');
const { contexts, contextOf, contextTies } = require('./summary');

module.exports = { parse, ParseError, check, RULES, render, linkMap, KINDS, KEYWORDS, SERVICE_KINDS, USUAL_TYPES, ANNOTATION_TABLE, ANNOTATIONS, EXPLANATIONS, declarationPattern, responseOf, blockComments, flowPaths, contexts, contextOf, contextTies };
