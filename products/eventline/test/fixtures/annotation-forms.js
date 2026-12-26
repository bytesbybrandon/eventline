'use strict';

/* Each annotation as a writer would finish it, for tests that need the places of its form filled. */
const { ANNOTATION_TABLE } = require('../../lib/index.js');
const FILL = { awaits: '(go)', append: '(went)', returns: '(went)', tags: '(one: id)', id: '(stable)', correlate: '(id)', dedupe: '(id)', fresh: '<5s>', conflict: '(fail)', split: '(refuse)', update: '(async)', query: '(returns=list)', trigger: '(type=ui, name="X")' };
module.exports = (name) => `${name}${FILL[name] || ANNOTATION_TABLE[name].form.replace('|', '')}`;
