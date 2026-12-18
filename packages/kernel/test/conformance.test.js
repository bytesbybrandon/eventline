'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { conformance } = require('@productline/kernel/conformance');

const host = path.join(__dirname, 'fixtures/host.js');
const fixture = (name) => path.join(__dirname, 'fixtures/broken', `${name}.js`);
const samples = {
  model: { commands: [{ name: 'postTweet', id: 'post-tweet', line: 3 }, { name: 'follow', line: 9 }] },
  elements: [
    { kind: 'command', name: 'postTweet', id: 'post-tweet', line: 3 },
    { kind: 'view', name: 'Feed', line: 5 },
    { kind: 'command', name: 'follow', line: 9 },
  ],
  inline: [
    { element: 'command:#post-tweet', kind: 'command', name: 'owner', raw: 'team-a', line: 3 },
    { element: 'view:Feed', kind: 'view', name: 'owner', raw: 'team-b', line: 5 },
  ],
  block: 'owner #post-tweet team-a\nowner Feed team-b\nnote one deployable unit',
  sidecar: '// ops\nowner postTweet team-a\nowner Feed team-b\nnote one deployable unit',
};
const run = (file) => conformance({ file, host, samples });

test('the example extension passes every check', () => {
  assert.doesNotThrow(() => run(require.resolve('@productline/kernel/example')));
});

const broken = [
  ['namespacing', 'namespacing', /^namespacing: Rule example.unowned-command reported a finding for front/],
  ['statement-kind', 'namespacing', /^namespacing: statement kind front.unit names namespace front/],
  ['isolation', 'isolation', /^isolation: example rule unowned-command read front, which example does not require/],
  ['determinism', 'determinism', /^determinism: the same samples gave different results on a second run/],
  ['equivalence', 'carrier equivalence', /^carrier equivalence: the block facts differ from the inline facts at command:#post-tweet/],
  ['purity-load', 'purity', /^purity: purity-load.js requires fs; an extension must stay pure/],
  ['purity-run', 'purity', /^purity: process is not defined/],
  ['rule-throws', 'rules', /^rules: Rule example.unowned-command failed: no owners today/],
  ['profile-outside', 'rules', /^rules: Rule example.unowned-command failed: Rule example.unowned-command reported example.strict-only, which is in profile strict, not core/],
];
for (const [name, check, message] of broken) {
  test(`a copy that breaks ${check} (${name}) fails naming it`, () => {
    assert.throws(() => run(fixture(name)), (e) => e.name === 'AssertionError' && message.test(e.message));
  });
}

test('the host definition can be checked itself', () => {
  assert.doesNotThrow(() => conformance({ file: host, host: true, samples: { model: {}, elements: [] } }));
});
