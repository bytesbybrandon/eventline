'use strict';

/* The models the guarantee test pins and the format test formats (#30): every example, the forms fixture and a few inline models,
 * plus every way a statement can fail to parse. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..', '..');
const dir = __dirname;

const MODELS = {
  ...Object.fromEntries(fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [`example-${f.slice(0, -4)}`, fs.readFileSync(path.join(root, 'examples', f), 'utf8')])),
  forms: fs.readFileSync(path.join(dir, 'forms.dsl'), 'utf8'),
  unscoped: 'system Plain {\n  region: a, b\n}\nuser -> go(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id }\nx-done { id } -> w -> other(id)\n',
  undrawable: 'user -> go(id) @link(to="deployment") @link(to="contextmap")\n  -[default]-> [x-done { id }]\n',
  stray: 'system Stray {\n  region: a\n}\nuser -> go(id) in Ghost(id)\n  -[default]-> [x-done { id }]\nview V(id) = [x-done(id)] => { id } @cache(key="v")\n',
};

/* Every way a statement can fail to parse, with its message and line. */
const BROKEN = [
  'context A {\n  context B {\n  }\n}',
  'context A {\n  system S {\n  }\n}',
  'policy P = user -> go(id)\n  -[default]-> [x-done { id }]',
  'policy P = x-done { id } -> w -> go(id)\npolicy P = y-done { id } -> w -> go(id)',
  'policy P = x-done { id } -> w -> go(id)\nuser -> P(id)\n  -[default]-> [y-done { id }]',
  'event a-b\nevent a-b',
  'scenario "alone" {\n  Given nothing\n}',
  'foo bar',
  'from x',
  'x-done --[a]-> w -> go()',
  'every 5 fortnights -> w -> go()',
  'user -> go(id\n',
  'readmodel from [X] -> w -> go()',
  'view from [X] -> w -> go()',
];

module.exports = { MODELS, BROKEN };
