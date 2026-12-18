# Implementation Plan: Open rule catalogue with tiers and namespaces, and composable profiles

**Branch**: `feat/open-catalogue-160` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

The catalogue gains `namespace` and `tier` on every entry and owns eventline's four profile definitions; the per-rule `slicerm` field is derived from `eventline:slicerm`'s severity map at the same key position.
A new pure module, `lib/rules/profiles.js`, turns `profile` or `profiles` into the kernel's resolved profiles: without extensions it calls `resolveProfiles` from the new subpath `@productline/kernel/profiles` with the catalogue as a fixed host and caches the result per list; with extensions it resolves against the registry `run()` builds.
`check()` takes its rule sets, severities and workshop demotion from the resolved profiles instead of the `slicerm` and `workshop` branches; `@accept` is read with `acceptRule` and `canAccept` from the new subpath `@productline/kernel/diagnostics`.
With extensions, `run()` also runs the loaded rules through the kernel's `runRules`, which now catches per rule and reports `rule-failed` with a `cause`; extension rule findings get eventline's shape and go through `accepted()`.
The board and `render` take `profiles` and `extensions`, and draw the to-do read model when the resolved list includes `eventline:eventmodeling`.
The CLI makes `--profile` repeatable, prints other namespaces' rules as `ns.rule`, and gives `rules` `--extension` and two columns.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: `@productline/kernel` (workspace: `resolveProfiles`, `acceptRule`, `canAccept`, `runRules`, `createRegistry`, `KernelError`), `commander`; no new dependency.
**Storage**: none.
**Testing**: `node --test` through the root `npm test`; CLI tests spawn `bin/eventline-axi`; guarantee goldens regenerated once on purpose for the two new fields.
**Target Platform**: Node library and CLI; `lib/index.js` and what it reaches, minus the stubbed `lib/rules/extensions.js`, is the browser bundle.
**Project Type**: npm workspace (`products/eventline`, `packages/kernel`); the kernel changes (two subpaths, per-rule catching, conformance).
**Performance Goals**: P0 edit loop within budget: profile resolution is cached per list, so a `check` without extensions does one `Map` lookup more than today; `enrich()` reads a severity from the resolved profiles instead of a branch; `accepted()` parses each `@accept` once with `acceptRule`.
**Constraints**: the pure entry stays pure; `site/eventline.js` within 64,000 bytes gzip (prototype: +929 bytes, 61,476); every existing finding field keeps its value; `validate` text output and diagrams unchanged; docs one sentence per line, no em dashes; no version bump; changed P0 functions keep their budget blocks.
**Scale/Scope**: kernel (`lib/rules.js`, `conformance.js`, `package.json` exports, three test files); eventline `lib/rules/{catalogue,profiles,index,profile,annotations,extensions}.js`, `lib/diagram/{board,index}.js`, `lib/commands/{validate,rules,diagram}.js`, `bin/eventline-axi`, `scripts/build-rules-doc.js`, four docs; one new test file and additions to about eight.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/rules/profiles.js` and the two kernel subpaths are pure (the kernel's purity test covers them); the registry stays in the stubbed `lib/rules/extensions.js` | pass |
| II. The model is the only source of truth | the board draws the to-do read model under the same condition as today, read from the resolved list | pass |
| III. One implementation | the browser and the CLI compose profiles with the same kernel `resolveProfiles` (Q1); eventline's own composition branches are removed | pass |
| IV. Performance | P0 functions changed (`check`, `enrich`, `accepted`, `acceptIssues`, `uncheckedNamespaces`, `buildBoard`); bench before and after; bundle measured | pass |
| V. Generated docs | catalogue still the one list; `docs/RULES.md` regenerated with the two columns; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, `node scripts/build-rules-doc.js`, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/049-open-catalogue/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
packages/kernel/
├── package.json                 exports ./profiles and ./diagnostics
├── lib/rules.js                 per-rule catching, rule-failed with cause
├── conformance.js               reads rule-failed findings instead of catching a throw
└── test/{rules,conformance,exports,purity}.test.js
products/eventline/
├── bin/eventline-axi            repeatable --profile; rules --extension
├── lib/rules/catalogue.js       namespace, tier, PROFILE_DEFS, derived slicerm
├── lib/rules/profiles.js        new: options to resolved profiles, cached
├── lib/rules/index.js           check() on resolved profiles; extension rule findings
├── lib/rules/profile.js         acceptIssues with acceptRule and the loaded rules
├── lib/rules/annotations.js     unchecked-namespace counts accepts
├── lib/rules/extensions.js      host from the catalogue; run() runs rules; registry for the board
├── lib/diagram/{board,index}.js profiles and extensions
├── lib/commands/{validate,rules,diagram}.js
├── scripts/build-rules-doc.js   namespace and tier columns; slicerm from the profile
├── docs/{RULES,ARCHITECTURE,LANGUAGE}.md, EVENTLINE-AXI.md
└── test/open-catalogue.test.js  new
```

## Design

### Kernel

- `package.json` exports `./profiles` (`lib/profiles.js`) and `./diagnostics` (`lib/diagnostics.js`); `test/exports.test.js` pins both, `test/purity.test.js` already walks `lib/`.
- `runRules` wraps each rule: its findings are collected in a local list; a throw, or the `KernelError` that `rule-outside` and `finding-shape` raise today, drops that list and pushes `kernel('Rule <ns>.<id> failed: <message>', 'rule-failed', { line: null, endLine: null, subject: null, category: null, cause })`, `cause` being the `KernelError`'s first finding's rule or `thrown`.
- `conformance.js` replaces its `try`/`catch` around `runRules` with a scan of the result: a `rule-failed` with `cause: 'rule-outside'` fails `namespacing` with the original kernel message (the text after `failed: `, which `rule-failed` keeps verbatim); any other `rule-failed` fails a new check named `rules`.
- `test/rules.test.js`: the two `assert.throws` in "a check may report another rule of its namespace, but not one outside it" become `rule-failed` assertions; new tests for `thrown` and `finding-shape`, and that the other rules still run. `test/conformance.test.js`: the namespacing fixture keeps its expected message; a new fixture with a throwing rule expects `rules: ...`.

### `lib/rules/catalogue.js`

- `PROFILE_DEFS = { core: {}, workshop: { includes: ['eventline:eventmodeling'], demote: 'info' }, eventmodeling: {}, slicerm: { includes: ['eventline:eventmodeling'], severity: { 'eventline.event-contract-mismatch': 'warn', 'eventline.slice-multiple-views': 'warn', 'eventline.automation-reads-event': 'warn' } } }`.
- `R()` builds `{ id, namespace: 'eventline', tier: 'core', profile, severity, category, title, why, fix, ...(slicerm level for id from PROFILE_DEFS ? { slicerm } : {}), ...extra }`; the three literal `slicerm:` fields go.
- `PROFILES` stays `['core', 'workshop', 'eventmodeling', 'slicerm']` for the playground and tests.

### `lib/rules/profiles.js` (new, pure)

- `listOf(opts)`: both given throws `Pass profile or profiles, not both`; `profile` gives `[profile]`; `profiles` gives the list; neither gives `['core']`; `[]` gives `['core']`.
- `resolve(names, registry)`: without a registry, resolves against a fixed host `{ profiles: () => <PROFILE_DEFS as eventline:name>, rules: () => <catalogue as { namespace, id, severity, profile }> }`, cached in a `Map` keyed by `names.join('\u0000')`; with a registry (from `run()`), resolves uncached. Unknown names throw the kernel's `KernelError` with the issue's message.
- `todo(resolved)`: `resolved.names.includes('eventline:eventmodeling')`.

### `lib/rules/index.js`

- `check(model, opts)`: `names = listOf(opts)`; with extensions, `ext = require('./extensions').run(model, opts.extensions, names)` (which resolves and runs the rules); `resolved = ext ? ext.profiles : resolve(names)`.
- Rule sets: eventmodeling rules run when `todo(resolved)`, slicerm rules when `resolved.names` includes `eventline:slicerm`; the hotspot guideline flag is `todo(resolved)`.
- `enrich(found, list, resolved)` takes `severity: resolved.severity('eventline', rule)`, adds `namespace: 'eventline'`, `tier: 'core'`; the workshop loop is removed (the kernel's `demote` does it).
- Extension rule findings from `ext.ruleFindings` get `subject`, `slice`, `endLine` from the statement list and `profile` (the rule's, `core` when none), and join eventline's findings before `accepted()`; `rule-failed` and carrier findings stay after it.
- `accepted(model, issues, list, lookup)`: an `@accept` is parsed with `acceptRule`; it marks findings with the same `namespace` and `rule`; `accept-unused` names a non-eventline rule as `ns.rule`.

### `lib/rules/profile.js` and `lib/rules/annotations.js`

- `acceptIssues(model, lookup, loaded)`: `acceptRule(text)` null is today's message; namespace `eventline` with no catalogue rule is today's message; `kernel`, or a loaded rule with `canAccept` false, is `An @accept on <who> names <ns.rule>, which cannot be accepted`; a loaded namespace with no such rule is today's message; a namespace not loaded is skipped; a missing reason is today's message.
- `uncheckedNamespaces(model, loaded)` adds a third count from every `@accept` whose namespace is neither `eventline` nor `kernel` nor loaded: `1 accept`, `2 accepts`, after annotations and blocks, line the earliest.

### `lib/rules/extensions.js`

- `host()` takes `rules` from `RULES` with `tier: 'core'` and `profiles: PROFILE_DEFS`.
- `run(model, extensions, names)`: after the carriers, `profiles = resolve(names, registry)` and `ruleFindings = runRules(registry, { model, overlays, profiles })` split into extension rule findings and `rule-failed`; returns them, `profiles`, and `registry`.
- `registryFor(extensions)`: the registry alone, cached per extension list identity, for the board.

### Board and `render`

- `buildBoard(model, opts)`: `names = listOf(opts)`; `resolved = opts.extensions && opts.extensions.length ? resolve(names, require('../rules/extensions').registryFor(opts.extensions)) : resolve(names)`; cache key `resolved.names.join('|') + '|' + showUnused`; layout with `todo(resolved)`. The `PROFILES` check and its message go.
- `render` passes `profile`, `profiles` and `extensions` through.

### Command line

- `bin/eventline-axi`: `--profile` on `validate`, `diagram`, `diagrams` and `rules` uses `collect` into a list; `rules` gains `--extension` through `folder.requireExtension`.
- `validate`: `check(model, { profiles: opts.profile, extensions })`; text output prints `rule` as `namespace === 'eventline' ? rule : namespace + '.' + rule`.
- `diagram` and `diagrams`: the own profile check goes; `render` with `profiles` and `extensions` inside the existing `try`, printing `error: <message>` and exit 1.
- `rules`: columns `id, namespace, tier, profile, severity, category, title`; with `--extension`, the registry's extension rules follow eventline's in load order (without `check`); `--profile` filters by the rule's own profile, a bare name meaning `eventline`, more than one `--profile` an error; JSON keeps every catalogue field.

### Docs

- `scripts/build-rules-doc.js`: a namespace and tier column; the stricter section's raised levels read from `PROFILE_DEFS.slicerm.severity`; the profile table written as definitions.
- `EVENTLINE-AXI.md`: repeatable `--profile`, `ns:name`, `rules --extension`, namespaced `@accept`, `namespace` and `tier`, `rule-failed`, `slicerm` deprecated.
- `docs/LANGUAGE.md`: `@accept` forms; `docs/ARCHITECTURE.md`: profiles are kernel definitions resolved in `lib/rules/profiles.js`.

## Bench and bundle

- Bench: `node scripts/bench.js` on main and on the branch, alternating in one window, three runs each; any cell over 5% apart gets the 50-repeat run. Both tables go in the PR.
- Bundle: measured after each step that touches the pure path; prototype +929 bytes gzip (61,476 of 64,000) before removing the code composition replaces; recorded in the PR.

## Test strategy

- New `test/open-catalogue.test.js`: catalogue fields (FR-001); `RULES` and `rules --format json` equal main's (read from a checked-in fixture) apart from `namespace` and `tier` (FR-002); for every example and the four profiles, `profile` and `profiles` give identical findings (SC-002); profile lists with the example extension (User Story 1); every `@accept` outcome (User Story 3); `unchecked-namespace` with accepts; extension rule finding shape; `rule-failed` through `check`; the board under each list (User Story 5); the bundle-path `resolve` cache.
- Updated: `test/cli-commands.test.js` (the `-p nope` message; repeatable `--profile`; `rules --extension`; `ns.rule` in text output), `test/api.test.js` (two allowed subpaths), `test/site.test.js` (profile code allowed, registry still banned), `test/rules.test.js` (namespace, tier), `test/guarantee.test.js` goldens regenerated for `namespace` and `tier` only.
- Kernel tests as above.

## Notes for #161

- #161 moves the eventmodeling and slicerm rule sets into `host.rules` with `check`; `PROFILE_DEFS` and the fixed host in `lib/rules/profiles.js` are where they plug in.
- The board's `todo(resolved)` replaces the `needsImpliedReadModel` coupling only for the profile decision; the rule helper question is #161's.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| Two kernel subpaths in the bundle | one implementation of composition and `@accept` parsing in the browser and the CLI (Q1, team lead) | eventline's own composition for its four profiles is a second implementation |
| A fixed host beside the registry host | the pure path cannot load `createRegistry` (stubbed) | bundling the registry costs about 5,400 bytes gzip |
