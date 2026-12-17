# Implementation Plan: Kernel package

**Branch**: `feat/kernel-156` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

`packages/kernel` gets about a dozen small pure modules under `lib/`, re-exported from `index.js`, plus two entries outside `index.js`: `example.js` (the example extension) and `conformance.js` (the Node-only suite).
The id form lives alone in `lib/id-form.js`, which eventline's parser requires as `@productline/kernel/id-form`; that module is the only kernel code in `site/eventline.js`.
The site bundler resolves `@productline/kernel/...` with Node's own resolution, which follows the kernel's `exports` map.
eventline lists the kernel as a runtime dependency, `publish.yml` refuses an `eventline-axi` release whose kernel version is not on npm, and the constitution, CONTRIBUTING.md and ARCHITECTURE.md say so.
Nothing in eventline's output changes.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22 in CI and development; the kernel runs in any ES2020 engine, including the browser and a bare `vm` context.
**Primary Dependencies**: none in the kernel; eventline gains `@productline/kernel` (workspace, 0.0.0).
**Storage**: none.
**Testing**: `node --test` through the root `npm test`; kernel tests in `packages/kernel/test/`, eventline tests in `products/eventline/test/`.
**Target Platform**: Node library; `lib/id-form.js` is also bundled for the browser.
**Project Type**: npm workspace with a library package and a product.
**Performance Goals**: nothing on eventline's edit path changes in this issue; kernel functions #157 will put on that path are linear: `createIndex` O(e) with Maps, `resolve` O(1) on a hit and O(e x L) only on a miss (suggestion), `buildOverlay` O(entries), `resolveProfiles` O(profiles + rules).
**Constraints**: kernel pure (no Node module, no `process`); `site/eventline.js` within 60,000 bytes gzip; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: about 13 new kernel modules, 2 entries, 11 kernel test files; 1 line in the parser, 1 test assertion, the bundler, `publish.yml`, 4 docs, 2 package manifests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/index.js` reaches only `@productline/kernel/id-form`, which requires nothing and does no I/O; the kernel's `index.js` passes the `vm` purity test; `conformance.js` is outside both | pass |
| II. The model is the only source of truth | no diagram or model change | pass |
| III. One implementation | the browser bundle and the CLI read the same id form module | pass |
| IV. Performance | parser change is a constant moved to another module; bench before and after; bundle +34 bytes gzip measured, accepted by the owner | pass |
| V. Generated docs | no rule changes; ARCHITECTURE.md is hand-written, no new `docs/` file | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench, disclosure scan of `packages/kernel` | pass |
| Additional Constraints: `commander` as the only runtime dependency | violated by design (spec FR-019); amended to name `@productline/kernel` as a PATCH (1.0.1) in this PR, owner-approved in Clarifications Q1 | justified, see Complexity Tracking |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/045-kernel-package/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/kernel-api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
packages/kernel/
├── package.json            # exports ./id-form ./example ./conformance; files; publishConfig.access public; private stays
├── README.md               # npm page: what the kernel is, the contract, one example
├── index.js                # re-exports the parts (contract in contracts/kernel-api.md)
├── example.js              # the example extension (spec FR-016)
├── conformance.js          # Node-only suite (spec FR-015)
├── lib/
│   ├── id-form.js          # ID, isId; requires nothing
│   ├── words.js            # kind words, count words, "a, b and c", edit distance, nearest
│   ├── ids.js              # KINDS, elementKey, createIndex (resolve, keyOf)
│   ├── version.js          # parseVersion, parseRange, satisfies
│   ├── diagnostics.js      # TIERS, SEVERITIES, finding, KernelError, kernel messages, acceptRule, canAccept
│   ├── source-map.js       # createSourceMap
│   ├── readonly.js         # read-only Proxy wrapper with a WeakMap cache
│   ├── extension.js        # defineExtension, host validation
│   ├── registry.js         # createRegistry: validation, order, cycles, profile checks
│   ├── carrier.js          # runCarrier, ctx
│   ├── overlay.js          # buildOverlay, createView
│   ├── rules.js            # runRules
│   └── profiles.js         # resolveProfiles
└── test/
    ├── purity.test.js      # extended to example.js
    ├── fixtures/           # host definition at 1.22.0; broken example copies, one per conformance check
    └── ids, version, extension, registry, carrier, overlay, rules, diagnostics, source-map, profiles, conformance .test.js

products/eventline/
├── package.json                    # dependencies: "@productline/kernel": "0.0.0"
├── lib/parser.js                   # const { ID } = require('@productline/kernel/id-form')
├── scripts/build-site.js           # bundle() resolves @productline/kernel/... too
├── test/api.test.js                # pure entry may require exactly @productline/kernel/id-form
├── test/site.test.js               # bundle holds no kernel registry, overlay or profile strings
├── site/eventline.js               # rebuilt
├── docs/ARCHITECTURE.md            # "The kernel" section
└── PERFORMANCE-STANDARDS.md        # bundle row updated with the new size

.github/workflows/publish.yml       # refuse eventline-axi when its kernel version is not on npm
CONTRIBUTING.md                     # release order, first manual publish, trusted publisher
specs/constitution.md               # Additional Constraints names the kernel; 1.0.1
package-lock.json                   # workspace link for the new dependency, by hand (no npm install)
```

**Structure Decision**: one module per part under `lib/`, so the id form stays alone for the bundle and each part has one test file; `example.js` and `conformance.js` sit beside `index.js` because they are separate entries, and `conformance.js` must never be reachable from `index.js`.

## Bench and bundle

- `node scripts/bench.js` on a quiet machine before any change and after, both tables in the PR; the parser change is a moved constant, so no difference beyond noise is expected.
- `site/eventline.js` gzip measured before (58,773) and after (expected about 58,807), in the PR and in PERFORMANCE-STANDARDS.md's bundle row.
- A test in `products/eventline/test/site.test.js` asserts the built bundle contains none of the kernel's registry, overlay and profile message texts (`require each other`, `is defined twice`, `is written twice`, `Unknown profile`), so registry code cannot slip in; names are mangled by terser, so the test looks for strings, which survive.

## Test strategy

- Test first, per module, with hand-written element lists and definitions; every message in spec FR-005, FR-009 and FR-012a is asserted verbatim.
- `purity.test.js` keeps loading `index.js` in a bare context and also loads `example.js` there.
- Conformance: the example passes; each fixture in `test/fixtures/broken/` (namespacing, isolation, determinism, carrier equivalence, purity at load, purity inside a parser) fails with its named reason.
- eventline: `stable-ids.test.js` untouched and passing; `api.test.js` allows only the id-form subpath; `site.test.js` budget and the no-registry strings; `guarantee.test.js` goldens unchanged; `parse -f json` for every example compared with main in the quickstart.

## Notes for #157 to #161

- #157 builds the element list from the model (one entry per element, policies named by `Model.policyLabel`) and calls `runCarrier(..., 'annotation', ...)`, which already reports undeclared names and wrong kinds; `keyOf` reports a fact on an ambiguous element.
- #158 and #159 pass block and sidecar text to `runCarrier` with `file` and `line`; entries come back with `source` in the file's numbering, and `createSourceMap` maps joined `.dsl` lines.
- #160 builds eventline's host definition from `lib/rules/catalogue.js` (core rules carry `profile: 'core'`) and calls `resolveProfiles`; `runRules(..., { profiles })` filters findings but does not skip checks.
- #161 registers the eventmodeling and slicerm rule sets through `host.rules` with `check`; one check may report several rule ids of its namespace; the conformance suite takes `host: true`.
- The kernel is outside `site/eventline.js` except `lib/id-form.js`; any later issue that bundles more must measure it.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| A second runtime dependency of eventline-axi | spec FR-019: the parser reads the kernel's id form, and #157 to #161 need the kernel at runtime | a copy of the id form checked by a test (Clarifications Q1, option B) does not meet the issue's acceptance criterion and only delays the dependency to #157 |
