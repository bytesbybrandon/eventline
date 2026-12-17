# Implementation Plan: Namespaced annotations and a warning for unknown annotations

**Branch**: `feat/namespaced-annotations-157` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

`parseAnnotations()` learns `@ns.name` and `@ns.name(...)`: it slices the raw text from the text as written and returns the entries on a non-enumerable `namespaced` property of the annotations object, so no existing reader of `annotations` sees them.
Each element builder copies the list onto the element; facts and emissions refuse it.
A frozen `ANNOTATIONS` list joins `lib/keywords.js`.
A new pure module `lib/rules/annotations.js` reports `unknown-annotation` and `unchecked-namespace`, using the kernel's `nearest` through a new subpath `@productline/kernel/nearest`.
A new Node-side module `lib/rules/extensions.js` builds the host definition and the element list, loads the extensions with `createRegistry` and runs `runCarrier` for each namespaced annotation of a loaded namespace.
`check()` requires it lazily, only when `extensions` is given, and the site bundler replaces it with a stub that throws, so the browser bundle holds none of the kernel's registry or carrier code.
The bundle budget rises from 60,000 to 64,000 bytes gzip.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: `@productline/kernel` (workspace); no new dependency.
**Storage**: none.
**Testing**: `node --test` through the root `npm test`.
**Target Platform**: Node library and CLI; `lib/` minus `lib/rules/extensions.js` is bundled for the browser.
**Project Type**: npm workspace (`products/eventline`, `packages/kernel`).
**Performance Goals**: P0 edit loop under 50 ms at 30 kB, unchanged within noise. `parseAnnotations` gains one character test per annotation; `annotationIssues` is O(elements + annotations), with the nearest-match O(k x L) only for an unknown name (k = 38 known names); the extension step is O(elements + namespaced annotations) and runs only when extensions are given.
**Constraints**: the pure entry stays pure; `site/eventline.js` within 64,000 bytes gzip and free of the kernel's registry and carrier messages; `parse -f json` and guarantee goldens unchanged for models without namespaced annotations; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: 2 new eventline modules, edits to the parser, keywords, model, rules index, catalogue, bundler, two highlighters; 1 new kernel module and its subpath; docs and tests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/index.js` statically reaches only `@productline/kernel/id-form` and `@productline/kernel/nearest`, both require nothing; `lib/rules/extensions.js` is required inside `check` only when `extensions` is given, and the kernel it reaches is pure | pass |
| II. The model is the only source of truth | diagrams ignore `namespaced`; parsed extension values never go on the model | pass |
| III. One implementation | the browser and the CLI run the same parser and the same two rules; only the extension step is Node-side, by owner decision (Q1) | pass |
| IV. Performance | bench before and after; bundle measured; budget raised by the owner to 64,000 bytes gzip | pass |
| V. Generated docs | `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/046-namespaced-annotations/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
packages/kernel/
├── package.json                 # exports gains ./nearest
├── lib/nearest.js               # new: distance, nearest (moved from words.js)
├── lib/words.js                 # re-exports distance, nearest from ./nearest
└── test/exports.test.js         # pins ./nearest; nearest.test.js asserts words and the subpath give the same functions

products/eventline/
├── lib/parser.js                # parseAnnotations: @ns.name branch; nsOn() on every element; noNs() in parseFact and parseEmissions
├── lib/model.js                 # events[].declared.namespaced from the declaration
├── lib/keywords.js              # ANNOTATIONS
├── lib/index.js                 # exports ANNOTATIONS
├── lib/rules/annotations.js     # new, pure: unknown-annotation, unchecked-namespace
├── lib/rules/extensions.js      # new, Node-side: host definition, element list, registry, runCarrier, finding mapping
├── lib/rules/ids.js             # exports KINDS for the element list (no behaviour change)
├── lib/rules/index.js           # check(model, { extensions }); subject lookup shared by enrich and the extension findings
├── lib/rules/catalogue.js       # two entries
├── scripts/build-site.js        # stub for lib/rules/extensions.js
├── site/playground.js           # TOKEN highlights @ns.name as one annotation
├── site/eventline.js            # rebuilt
├── docs/LANGUAGE.md             # "Namespaced annotations" under section 9, the known list, grammar line
├── docs/RULES.md                # regenerated
├── docs/ARCHITECTURE.md         # check with extensions, the browser stub
├── PERFORMANCE-STANDARDS.md     # 64 kB budget, bundle row
└── test/
    ├── namespaced-annotations.test.js   # parse, errors, JSON, rules, extensions, workshop
    ├── annotations-known.test.js        # FR-010 scan of lib/ against ANNOTATIONS; examples and docs produce no unknown-annotation
    ├── api.test.js                      # allows @productline/kernel/nearest from the pure entry
    └── site.test.js                     # 64,000 budget; stub present, kernel messages absent
docs-site/src/code/eventline.tmLanguage.json  # annotation pattern takes .name
```

## Design

### Parser

- In `parseAnnotations`, after the name, a `.` starts a namespaced annotation: check the namespace against `ID` (kernel id form), read the name with `sc.ident`, refuse `eventline`, refuse `<`, and when `(` follows, remember the offset, call `sc.balanced()` for the bracket rules and `Unclosed "("`, and take `raw` as `sc.orig.slice(open + 1, sc.i - 1)`, the text as written.
- `line` is `sc.lineAt(at)` for the `@`.
- The entries go on a non-enumerable `namespaced` property, so `Object.keys(ann)`, `in` tests and JSON of `annotations` do not change.
- `nsOn(el, ann)` copies a non-empty list to `el.namespaced`; it is called where each element is built (command, read model, boundary, policy, declaration, worker, and `annotated()` for actors, services and contexts).
  A policy that parses annotations twice (`from [...] @a -> ...`) concatenates both lists.
- `noNs(ann, line)` in `parseFact` and `parseEmissions` throws FR-005's error for the first entry.

### Rules

- `annotationIssues(model, loaded)` walks the element lists once; for each key of `annotations` not in `ANNOTATIONS` it adds `unknown-annotation` with `nearest(name, ANNOTATIONS)`; it counts namespaced entries per namespace not in `loaded` and adds one `unchecked-namespace` each, at the first entry's line.
  `ANNOTATIONS` is also kept as a `Set` for the lookup.
- `check(model, { extensions })`: when `extensions` is a non-empty list, `require('./extensions')` runs first and returns `{ loaded, findings }`; a `KernelError` from loading propagates.
  The core findings run as today plus `annotationIssues(model, loaded)`, then `enrich`, the workshop demotion and `accepted()`; the mapped extension findings are appended last, so they skip all three.
- `subjectAt(line, list)` is taken out of `enrich` unchanged, so both paths find `subject` and `endLine` the same way.

### Extensions (Node-side)

- `host()` builds FR-014a's definition once from the catalogue and `package.json`, and caches it.
- `elements(model)` follows `lib/rules/ids.js` `KINDS` (FR-014b): one element per identity, first block's name and line, first id; it also returns, per element, the namespaced entries of all its blocks.
- For each entry whose namespace is loaded: `keyOf(element)`; on a finding, report it and skip; else `runCarrier(registry, ns, 'annotation', { name, raw, element: key, kind }, { model, index, line })`.
- Findings map to `{ severity, rule, namespace, tier, message, line: source.line, endLine, subject }` (FR-013a).
- The overlay entries `runCarrier` returns are dropped in this issue (Assumptions); #159 builds overlays from the same calls.

### Browser bundle

- `build-site.js` keeps a map `STUBS = { 'lib/rules/extensions.js': "module.exports = { run() { throw new Error('Extensions are not loaded in the browser'); } };" }` and uses the stub body instead of the file.
- `site.test.js` asserts the stub text is present and the kernel's messages are absent, and the budget is 64,000.
- Measured on the prototype: 58,807 before, about 59,900 expected after (+1,026 measured for the parser, list, rules and catalogue, plus the stub and the subpath).

## Bench and bundle

- `node scripts/bench.js` before (recorded, below) and after on a quiet machine, both tables in the PR.
- Before (2026-12-17): 1x loop 1.83 ms, 10x loop 13.12 ms, 50x loop 126.41 ms; parse 0.69 / 1.67 / 6.88 ms; check 0.49 / 1.77 / 8.53 ms; bundle 58.8 kB gzip.
- `site/eventline.js` gzip before and after in the PR and in PERFORMANCE-STANDARDS.md's bundle row, with the budget change and its reason.

## Test strategy

- Test first, one test per acceptance scenario, every message asserted verbatim.
- Parse: each element kind, bare and with value, comments and spacing in `raw`, `)` in a string, JSON locations including `events[].declared.namespaced`, a command in two blocks, every parse error and its line.
- Rules: `@slcie`, `@plannd`, `@p99`, every known name, `unchecked-namespace` once per namespace with counts and lines.
- Extensions with the kernel's example: declared, undeclared, wrong kind, the extension's own report, ambiguous commands in two contexts, one command in two blocks, two named policies on one event, workshop keeps severity, a load-time error throws.
- Known list: scan `lib/` for annotation reads; every `examples/` file and checked docs snippet has no `unknown-annotation`.
- Unchanged: `parse -f json` of every example equal to main (quickstart), guarantee goldens, `api.test.js` with the one added subpath.

## Notes for #158 to #161

- `lib/rules/extensions.js` is the Node-side home for carriers: #158 and #159 call `runCarrier` for blocks and sidecars with the same registry, host and element index.
- `annotationIssues` takes the loaded set; #158 adds block counts to `unchecked-namespace` (`not checked: arch (1 block)`).
- The host built here has catalogue rules without `check` and empty profiles; #160 gives it final tiers, severities and checks, and puts `namespace` and `tier` on every finding, generalising FR-013a.
- #161 moves the eventmodeling and slicerm rule sets into `host.rules`; the browser stub decides how much of that the bundle needs.
- The bundle has about 4,000 bytes of room under the new budget for #158 to #161.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| A bundler stub for one module | `check(model, { extensions })` in the pure entry (Q1) while the kernel's registry and carrier stay out of the browser (about 5,400 bytes gzip) | a separate Node-only `check` (Q1 option B) gives two `check` functions; injecting the kernel (option C) makes the API clumsy |
