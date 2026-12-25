'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderGraph } = require('../lib/diagram/graph');

// The x of each box, from the first shape in its <g class="nd">.
const xOf = (svg) => Object.fromEntries([...svg.matchAll(/class="nd" data-id="(\w+)"[^>]*>(?:<a[^>]*>)?<[a-z]+ x="([\d.]+)"/g)].map((m) => [m[1], +m[2]]));

test('a box outside every group but in a group\'s columns moves past the group when the group feeds it, else before it (#294)', () => {
  const node = (id) => ({ id, kind: 'command', label: id });
  const edges = [['a', 'b'], ['a', 'c'], ['x', 'e'], ['b', 'y']].map(([from, to]) => ({ from, to }));
  // G spans columns 0 and 1; c (fed by a) and e (fed by x, outside G) start in column 1; y in column 2 is past G; H has no box here.
  const groups = [{ id: 'G', label: 'G', members: ['a', 'b'] }, { id: 'H', label: 'H', members: ['gone'] }];
  const x = xOf(renderGraph({ title: 't', nodes: ['a', 'b', 'c', 'x', 'e', 'y'].map(node), edges, groups }));
  assert.ok(x.a < x.b && x.b < x.y && x.y < x.c, `c moves to a new column past every other: ${JSON.stringify(x)}`);
  assert.equal(x.e, x.a, 'e moves to the first column');
  assert.equal(x.x, x.a);
});
