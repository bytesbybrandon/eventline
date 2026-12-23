# Implementation Plan: Re-adopt the Dyad engine at its latest commit

**Branch**: `feat/dyad-engine-226` (spec); each phase gets its own branch from `main` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-dyad-engine/spec.md`

## Summary

Record what Dyad's engine at `e073b39` draws for every scenario, before any engine code changes.
Then bump eventline, copy Dyad's `src/engine/` over archline's `src/` unchanged in one commit (spec 001's precedent), and move it into archline's structure until archline's recording equals Dyad's byte for byte.
Then apply the owner's decisions, then the identity and format changes, each as a listed difference from the recording.
Six pull requests, each test-first, each green on `node --test`, the measure gate and the disclosure check.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (CI uses 24); Dyad's engine is already JavaScript, so nothing is converted.

**Primary Dependencies**: `eventline-axi` and `@productline/kernel`, both pinned exactly (1.28.1 and 0.1.2 on 2026-12-23, re-checked with `npm view` when phase 1 starts).

**Storage**: browser `localStorage`, files and share links, through the document store and codec (spec 007).

**Testing**: `node --test`: recordings, command slices, codec, adapters, arrows, findings, dependencies, scaling, vendor parity, CLI; the measure gate of #245; `node scripts/bench.js` outside the test run.

**Target Platform**: Node CLI and the static browser site.

**Performance Goals**: SC-006 (10x edit loop under 50 ms, 50x under 250 ms, 50x over 10x ratio at most 1.1 times model growth per PR #256, array work at most 6 times).

**Constraints**: `src/domain/` pure; layer rules; complexity ceiling 30; no upgrades; docs one sentence per line, no em dashes.

**Scale/Scope**: Dyad's engine is 3,389 lines in 31 files; 26 commands; about 15 new scenario groups; 10 test files gain or change tests; 8 ADRs; 6 pull requests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure decision core | Dyad's domain reads no clock, randomness or storage (only `adapters/ports.js` does); `@productline/kernel` is pure (its `test/purity.test.js`) | pass |
| II. Facts in, view derived | phase 2 saves `arch`, `draft`, `positions`, `history` and amends principle II to "the imported eventline model" and the timeline, dropping requirements; phase 4 saves `source` in place of `draft`, which the same wording covers | pass after amendment; owner question 2 |
| III. Dependencies point inward | Dyad's `arch/groupings.js` and `arch/modules/data.js` import `elementKey` from `adapters/eventline.js`, and `domain/decider.js` imports `../arch/`: both fixed in phase 2 by the spec 003 moves; principle III amended to allow the kernel package in the domain | pass after phase 2 |
| IV. Typed errors | spec 006's kinds are kept; the codec's missing parser is a `ServiceError` | pass |
| V. Behavior pinned | the reference recording comes first; phase 2 equals it; later changes are Appendix B items | pass |
| VI. eventline states, archline adds | exact pin, vendored bundle parity, no fork; wording amended from "requirement" to "`.arch` statement" | pass after amendment |
| Additional constraints | runtime dependencies become `eventline-axi` and `@productline/kernel`: amended in phase 2 | pass after amendment |

The constitution goes to 2.0.0 in phase 2 (principle II redefined) and gets its principle III wording in the same amendment.

## Project Structure

### Documentation (this feature)

```text
specs/009-dyad-engine/
├── spec.md
├── plan.md
├── tasks.md
├── review.md
└── checklists/requirements.md
```

### Source Code (`products/archline/`, at the end)

```text
src/
├── index.js                     # Dyad's exports + RULES, encodeDocument, document store, error constructors
├── domain/
│   ├── keys.js                  # the only maker of draft keys (#id, context-qualified names)
│   ├── commands/                # 26 slices, spec 008's pattern
│   ├── decider.js               # Map dispatcher, evolve, withArch, DOC_VERSION 7
│   ├── graph.js                 # Dyad's graph with spec 005's index
│   ├── projection.js, history.js, data.js, load.js, ops.js, compute.js, entry.js,
│   │   availability.js, tenancy.js, cdn.js, failure.js, flow.js, result.js, style constants
│   └── arch/                    # lexer, extension (kernel), rules, edit, groupings, modules/{style,deploy,data,ops,flow}
├── features/archline.js         # createArchline with the timeline
└── adapters/                    # eventline (typed errors, same-name scoping), document-codec (format 7, injected parser),
                                 # document-store, ports
(src/kernel/ deleted; src/domain/requirements.js deleted)
scripts/build-site.js            # bundles @productline/kernel for the site, after eventline's bundler
scripts/record-reference.js      # records Appendix C against an engine directory
site/vendor/eventline.js         # eventline 1.28.1 release bundle
site/vendor/kernel.js            # built by scripts/build-site.js
site/LICENSE                     # AGPL-3.0-only
test/golden/dyad-e073b39.json    # the reference recording
test/commands/*.test.js          # one per command
docs/adr/00XX-*.md               # eight ADRs, numbered at merge
docs/design/archline-extension.md
```

**Structure Decision**: archline's layers from spec 003, holding Dyad's files; only the file moves of FR-004 change paths.

## Phases

Each phase is one pull request from `main`, merged before the next starts, and starts with the tests that fail.

Every pull request checks:

- The tests that fail came first.
- `node --test`, the measure gate and the disclosure check are green.
- `scripts/record-reference.js` was re-run when Appendix A or C changed.

### Phase 0: Record Dyad (PR 1)

- Add a second harness beside today's, used only by the recording script until phase 2: `test/support/dyad-scenarios.js` (Appendix C), `test/support/dyad-api.js` (every command of Appendix A, built from an engine entry module passed in) and `test/support/dyad-normalize.js` (the recording shape of Appendix C, with the document facts read from the state's fields, not from `encodeDocument`, which Dyad does not export, and without `version`).
- Today's `scenarios.js`, `new-api.js`, `normalize.js` and `behavior.json` stay as they are, so `test/golden.test.js` keeps passing on archline's engine.
- Add `test/fixtures-1.28/` (outside `test/fixtures/`, whose every entry `test/vendor.test.js` reads as a file) with every fixture written for eventline 1.28 (`@arch.shard`, `@arch.cache`, no `slo` or `region`), starting from Dyad's `src/examples/` where it has the file; the Appendix C scenarios use only these.
- Add `scripts/record-reference.js --engine <dir>`: it copies the engine into a scratch folder outside the workspace, installs eventline-axi 1.28.1 and `@productline/kernel` 0.1.2 there from the npm registry (inside the workspace npm would link the source on `main`), runs the harness and writes the recording.
- Record Dyad at `e073b39` into `test/golden/dyad-e073b39.json`; record twice and compare.
- Add the tests of Appendix D and ENGINE-CHANGES "Suggested new tests" as `todo` tests naming the phase that turns them on, importing the engine as a namespace so missing exports do not stop the file; check each passes when run against Dyad by the script.
- Check Appendix A's codes against Dyad with those tests, and correct the appendix where Dyad differs.
- archline's code, today's fixtures and its own recordings do not change, so CI stays green.

### Phase 1: eventline 1.28.1 and packaging (PR 2)

- Test first: the vendor parity test against the new pin fails on the old bundle.
- Depend on `eventline-axi` 1.28.1 and `@productline/kernel` 0.1.2 by their registry tarball URLs, so archline installs the published releases rather than workspace links (FR-020); vendor the eventline release bundle (`products/eventline/site/eventline.js` at tag `eventline-axi@1.28.1`) with its SHA-256; add the FR-020 drift check: the dependencies, lockfile entries and installed copies are the pinned registry releases.
- Move the files of `test/fixtures-1.28/` over the matching files of `test/fixtures/` and `site/examples/`, point `dyad-scenarios.js` and the phase 0 tests at `test/fixtures/`, and delete the folder, so the reference and archline use the same text; re-pin `test/golden/projection-pin.json` and list each change to it and to `behavior.json` in the PR, each tied to the eventline release.
- Shape `package.json` like eventline's (FR-024), add `site/LICENSE` (AGPL-3.0-only) and the README exception line.
- The kernel stays local here: the package's API (`finding`, `defineExtension` with registries) differs from `src/kernel/` (`diagnostic`, `defineModule`), and Dyad's code already uses the package, so the swap comes with phase 2 instead of rewriting modules that phase 2 replaces.

### Phase 2: Adopt (PR 3, the large one)

Starts after #249, #251 and PR #256 have merged or closed (see Carry-over).

1. Commit Dyad's `src/engine/` at `e073b39` over `src/` unchanged; delete `src/kernel/`, `src/domain/requirements.js` and the tests of Requirements (`req.*` scenarios, `record-requirement` slice tests, the CLI `apply` test); keep archline-only adapters (`document-store.js`, the error constructors) and the other tests.
2. Pin `@productline/kernel` 0.1.2; move `arch/` to `src/domain/arch/`; make `keys.js` the only maker of keys and point `arch/groupings.js` and `arch/modules/data.js` at it; update the dependency test to allow the kernel package in the domain.
   The dependency test passes.
3. Re-apply spec 006's typed errors to Dyad's adapters and `createArchline`, spec 007's document store and contracts, and #246 and #248's codec structure, with `DOC_VERSION` 7 and `encodeDocument` saving `version`, `arch`, `draft`, `positions` and `history`.
4. Re-apply spec 005's index to Dyad's `graph.js` (`addNode`, `addEdge`, `dropEdges`, `dropNode`, `dropping`, plus `addGroup` for `addZones` and a helper for `expandFunctions` in `domain/compute.js`, which assigns `g.nodes` and `g.edges`), extend the graph-mutation test to `g.groups`, and leave `test/golden/projection-pin.json` `todo` until step 9, when it is re-pinned once on the rewritten bench documents and the new harness.
5. Slice the 26 commands per spec 008; split functions per #244 and #249 until the measure gate passes; add budget blocks.
6. Remove Requirements: the site's requirement panel, the CLI's `apply` (replaced by `edit-arch`), the requirement tests; rewrite the bench and array-work edit loop (FR-016) with #252's method.
7. Build `scripts/build-site.js` and `site/vendor/kernel.js` from archline's installed registry copy of `@productline/kernel` 0.1.2, with an import map in `site/index.html` and a SHA-256 check.
8. Turn on Appendix D's tests that need no Appendix B item; run `test/findings.test.js` and mark each finding per Appendix E, leaving B6 items `todo` for phase 3.
9. Golden: the Dyad harness becomes `test/support/scenarios.js`, `new-api.js` and `normalize.js`, and archline's recording of Appendix C equals the `scenarios` field of `dyad-e073b39.json` byte for byte (SC-002); `projection-pin.json` is re-pinned here.
10. ADRs: kernel in the domain (supersedes ADR-0010), Requirements removed, `arch.data`, `arch.ops`, `arch.flow`, serverless and `run`, the timeline as facts; constitution 2.0.0; `docs/guardrails/ARCHITECTURE.md` boundaries and layer rules.

Tests that the copy breaks are marked `todo` in step 1 with the step that restores them, for example the dependency test (step 2), codec and port tests (step 3), the graph-mutation and array-work tests (steps 4 and 6), spec 008's slice tests (step 5) and `golden.test.js` (step 9); the decider, apply-draft, features, vendor, bench, findings and CLI tests are among the others, each marked with its step.
Each step turns its tests back on, and the pull request's last commit has no `todo` left except phase 3's B items; CI is required green on that commit, not on each one.

### Phase 3: Owner decisions (PR 4)

- One failing test per Appendix B item B1 to B7 and B11, then the change; the recording diff in the PR names each item.
- B6: each carried spec 002 finding Dyad does not satisfy, per Appendix E.
- ADR-0009 updated for the bus middle ground, relays and units.

### Phase 4: Identity and format 7 (PR 5)

- B8 same names in two contexts (adapter scoping, shown names, `.arch` qualified names and warnings, lookups in a policy's own context).
- B9 keys from `keys.js` (`#id`, context-qualified names).
- B10 and #229 (codec tests only, since recordings hold no `version` and read the source from the state): the saved document keeps `source` in place of `draft`, still version 7 because no release falls between phases 2 and 4 and archline keeps no upgrades; `decodeDocument(text, { parse })` re-translates; the site and the CLI inject the parser; text-only share links open.
- ADR for format 7, source-only saving and id keys (supersedes the format part of ADR-0008); principle II needs no change.

### Phase 5: Docs and close (PR 6)

- Copy `docs/archline-extension.md` to `docs/design/archline-extension.md`, marking planned the parts spec FR-027 lists; update `docs/design/EVENT-MODEL.md`, `docs/architecture/README.md`, `README.md`, `PERFORMANCE-STANDARDS.md` (bench tables, audit), `docs/project/ENGINE-PORT-PLAN.md`.
- Close #226, #227, #228 (UI items moved to #232) and #229; comment on #230 and #231 with what Dyad does and leave them open; update #233.
- Run `docs-steward maintain`.

## Carry-over of work in flight

| Work | State on 2026-12-23 | How it is carried |
|---|---|---|
| #237, spec 008, PR #255 | merged | phase 2 step 5 applies its pattern (slice file, `test/commands/` file, `Map` dispatcher, whole-result asserts) to all 26 commands; its `record-requirement` slice is deleted with Requirements |
| #244, PR #253 | merged | phase 2 step 5 splits Dyad's `applyDraft` and the projection steps with the same small-step functions where Dyad's code matches, guarded by the reference recording |
| #245, PR #250 | merged | phase 2 must pass its gate (FR-017) |
| #249 | open | if merged first, its splits are kept where the file survives the copy; either way the gate holds for every file phase 2 brings |
| #251, PR #257 | merged | phase 2 keeps one `.arch` parse per change in `evolve` and `withArch`, using its approach if merged |
| #252, PR #254 | merged | phase 2 reports SC-006 with its median-and-spread method |
| PR #256 (near-linear target 1.1 times model growth, refs #225) | merged | merges first; SC-006 uses its target and its `draftSize` and `nearLinear` checks |
| specs 002 to 007, PRs #238, #239, #242, #243, #246, #248 | merged | re-applied in phase 2 steps 2 to 4 and phase 3 (B6) |

Phases 0 and 1 touch only the harness, fixtures, dependencies and packaging, so they can merge while that work is open; phase 2 waits.
If one item is still open when phase 2 is ready, the owner is asked whether to wait or to let it rebase onto phase 2.

## Open questions

1. **How do events reach a worker or read model of another service in request-response split topologies, which have no bus?**
   Dyad: the recording service calls the worker, and a read model projects from the store that records its events, which is another service's store.
   Spec 002 SC-003 forbids a consumer reading another service's store.
   Recommendation: keep Dyad's drawing, since it is canonical and "services call each other directly" fits it, and limit spec 002's no-cross-store check to topologies with a bus.
   Decided (coordinator, 2026-12-23, reversible, owner told): as recommended; phase 3 builds on it.
2. **Is the timeline a fact?**
   Dyad saves `history` in the document, with `changes` computed from the projections before and after each change, so it cannot be derived later.
   Recommendation: yes, and amend principle II to list it (FR-022).
   Decided (coordinator, 2026-12-23, reversible, owner told): yes; constitution 2.0.0 lists it in principle II (phase 2).

## Risks

- Phase 2 size: 3,389 lines to restructure under a complexity gate while staying byte-identical.
  Mitigation: small commits, each step turning its tests back on, and the reference recording as the oracle.
- The timeline doubles projections in the edit loop.
  Mitigation: SC-006 is measured in phase 2, and if it misses, `record` takes the views the caller already has.
- The browser cannot load the kernel's CommonJS.
  Mitigation: the vendored bundle and import map of phase 2 step 7, checked by a browser smoke test.
- Work in flight lands later than planned.
  Mitigation: phases 0 and 1 do not wait for it.

## Estimate

Agent wall-clock to PR-ready; CI is about 3 minutes per run; tokens are rough.

| Phase | p50 | p90 | Main risk |
|---|---|---|---|
| 0 Record | 1.5 h | 3 h | running Dyad's engine outside its app, harness covering 26 commands |
| 1 eventline and packaging | 1 h | 2 h | translation changes from eventline 1.28 |
| 2 Adopt | 5 h | 10 h | byte equality while slicing and splitting under the gate |
| 3 Owner decisions | 2.5 h | 5 h | bus and unit changes rippling into data, ops and flow |
| 4 Identity and format | 2.5 h | 5 h | name scoping across the adapter and `.arch` |
| 5 Docs and close | 1 h | 2 h | none |

Total about 13.5 h p50 and 27 h p90, about 4 to 8 million tokens.
Owner touch-points: the two open questions (one wait, before phase 2); merges are made by the agent after green CI and an independent agent review, and reported after.
