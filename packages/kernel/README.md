# @productline/kernel

The contract that lets a tool add its own facts and rules to an [eventline](https://bytesbybrandon.github.io/productline/eventline/) event model.
It has no dependencies and is pure: no file system, network or process access, so it runs in Node and in the browser.

## An extension

```js
const { defineExtension } = require('@productline/kernel');

module.exports = defineExtension({
  namespace: 'arch',
  version: '1.0.0',
  requires: { eventline: '^1.23' },
  annotations: { op: { on: ['command', 'view'], parse: (raw, ctx) => ({ rps: Number(raw) }) } },
  block: { parse: (text, ctx) => [] },
  sidecar: { parse: (text, ctx) => [] },
  rules: [],
  profiles: { design: { includes: ['eventline:eventmodeling'], severity: {} } },
});
```

- A namespace is one id the extension owns; `eventline` and `kernel` are reserved.
- Parsers and rules are pure functions; `ctx` gives a parser the model (read only), `ref(text)` to name an element, `report(finding)` and the text's position.
- A rule sees the model, its own overlay and the overlays of the namespaces it requires, and nothing else.
- A check may report other rules of its namespace, but only rules of its own rule's profile (no profile counts as `core`); run with profiles, a rule that is off is skipped and its check is not called, so a report of another profile's rule gives `rule-failed` with cause `profile-outside`.
- A rule that throws, or reports a finding outside its namespace or of a bad shape, gives one `rule-failed` finding (namespace `kernel`, with a `cause`), and the other rules still run.
- An overlay is plain data keyed by element key (`command:#post-tweet`, or `command:postTweet` with no id) that never changes the model.

## Entries

| Entry | What it holds |
| :--- | :--- |
| `@productline/kernel` | `ids`, `defineExtension`, `createRegistry`, `runCarrier`, `buildOverlay`, `createView`, `runRules`, `finding`, `TIERS`, `SEVERITIES`, `acceptRule`, `canAccept`, `KernelError`, `createSourceMap`, `resolveProfiles` |
| `@productline/kernel/id-form` | the id form alone, for bundles |
| `@productline/kernel/nearest` | `distance` and `nearest`, the "did you mean" match, alone, for bundles |
| `@productline/kernel/profiles` | `resolveProfiles` alone, for bundles |
| `@productline/kernel/diagnostics` | `acceptRule`, `canAccept`, `finding`, `KernelError`, `TIERS` and `SEVERITIES` alone, for bundles |
| `@productline/kernel/example` | a small example extension, namespace `example` |
| `@productline/kernel/conformance` | the test helper every extension runs; Node only |

## Conformance

```js
const { conformance } = require('@productline/kernel/conformance');

conformance({ file: require.resolve('./arch.js'), host: require.resolve('./eventline-host.js'), samples });
```

It checks namespacing, isolation, determinism, carrier equivalence and purity, and throws an `AssertionError` naming the check that failed.
The purity check loads the extension in a sandbox where only its own files and `@productline/kernel` resolve.

The contract and its design are in the eventline repository: `products/eventline/docs/ARCHITECTURE.md` and `specs/045-kernel-package/`.

MIT licensed.
