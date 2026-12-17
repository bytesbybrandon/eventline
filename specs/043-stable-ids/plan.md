# Implementation Plan: Optional stable ids with @id(...) on every element

**Branch**: `feat/stable-ids-154` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The parser gains one shared reader, `idFrom(annotations, line)`, that takes `@id` out of a statement's annotations, checks its form from the raw text and returns `{ id }` or `{}` (FR-002, FR-005, FR-006).
Every statement that can carry an id calls it: commands, read models, boundaries, policies, event declarations, and the newly annotated actors, services, contexts and read-model starts (FR-001, FR-003).
One guard, `noId(ann, line, message)`, rejects `@id` where it cannot go, called at each call site of `parseEmissions` and `parseFact`, so each position gets its own message (FR-007).
A new `idIssues(model)` in `lib/rules/core.js` builds one map of elements (FR-010) and one map of ids in a single pass and reports `duplicate-id` and `id-conflict` (FR-008, FR-009, FR-009a); `idCoverage(model)` in `lib/rules/profile.js` reuses the same element list for `id-coverage` (FR-011).
`Model.finalize` copies a declaration's `id` to `events[].declared.id`.
The three rules join `lib/rules/catalogue.js`, `docs/RULES.md` is regenerated, docs/LANGUAGE.md gets the `### Stable ids` section and grammar, and the site bundle is rebuilt.
No diagram, export or CLI table change.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` from the repository root; a new `products/eventline/test/stable-ids.test.js` covers every spec scenario and fixture F1 to F7; the catalogue example tests in `test/rules.test.js` and `test/block-comments.test.js` check the new examples; a byte comparison of `parse -f json` for every example against main proves FR-014.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js` (parser and rules are bundled).
**Project Type**: library plus CLI plus static site, in the npm workspace at `products/eventline`.
**Performance Goals**: P0 (parse, check and board under 50 ms at 30 kB); `idFrom` is O(r) in the annotation's text and runs only when `@id` is written; `idIssues` and `idCoverage` are one O(s) pass over statements with Map lookups.
**Constraints**: `lib/` stays pure; the bundle stays under 60,000 bytes gzip (56,004 today, 3,996 bytes of headroom shared with #155); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: parser changes in seven statement parsers and five call sites, one rule function and one profile rule, three catalogue entries, one model line, docs, one test file, the rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the reader, guard and rules touch only text and the parsed model | pass |
| II. Model is the source of truth | ids are output only where written; diagrams do not read them | pass |
| III. One implementation | the CLI, the playground and the docs site run the same bundled parser and rules | pass |
| IV. Performance | O(r) per written `@id`, one O(s) pass in check; bench before and after | pass |
| V. Generated docs | `docs/RULES.md` regenerated from the catalogue | pass |
| VI. Verified changes | tests first, site build, example byte comparison, bench, CI | pass |

After design: unchanged.

## Baseline (before)

`node scripts/bench.js` on this branch before the first code change, three runs, median per cell.
The machine is shared with the #155 lane, so the run used a quiet window the team lead cleared.

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.62      0.48      1.94      2.05      1.18
10x        26019    1.96      1.75      14.44     13.23     7.51
50x        132419   7.27      8.87      132.93    127.64    49.35
50x+@link  132501   5.40      12.71     135.78    140.49    53.36
50x+@board 132501   6.24      20.43     141.42    132.09    45.56
50x-shared 131177   5.84      7.01      52.80     59.17     191.61
site/eventline.js: 180.5 kB raw, 56.0 kB gzip
```

`zlib.gzipSync` of the whole `site/eventline.js` on main: 56,004 bytes.

## Project Structure

### Documentation (this feature)

```text
specs/043-stable-ids/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (under products/eventline/)

```text
lib/parser.js            # idFrom, noId; id on commands, views, boundaries, policies (incl. from-start), declarations;
                         # annotations on actors, services, contexts, bare declarations, from-starts; noId at emission and fact call sites
lib/model.js             # finalize copies d.id to events[].declared.id
lib/rules/core.js        # idElements(model), idIssues(model): duplicate-id, id-conflict; appended to coreIssues
lib/rules/profile.js     # idCoverage(model): id-coverage, inside eventmodelingIssues
lib/rules/catalogue.js   # duplicate-id, id-conflict after confidence-level; id-coverage after slice-no-scenario
docs/RULES.md            # regenerated by node scripts/build-rules-doc.js
docs/LANGUAGE.md         # ### Stable ids in section 9, grammar in section 8, Notes and annotations sentence
test/stable-ids.test.js  # every scenario, F1 to F7, examples unchanged
site/eventline.js        # rebuilt by node scripts/build-site.js
```

**Structure Decision**: the reader sits beside `takeOnce`, `appendFrom` and `returnsFrom`, which already take a command annotation out and validate its raw text; reusing `takeOnce` gives the written-twice error its existing form.
The duplicate and conflict checks sit in `lib/rules/core.js` beside `signatureIssues`, whose `context\0name` key is the command identity FR-010 asks for; coverage sits in `lib/rules/profile.js` with `slice-no-scenario`, the other counting rule, so it runs under eventmodeling, slicerm and workshop by the existing `guidelines` switch.
`idElements(model)` is exported from `core.js` so `profile.js` and, later, #155's workers use one element list.
No `contracts/` folder: the JSON fields and messages are fixed by FR-001, FR-002 and FR-005 to FR-011 of [spec.md](./spec.md), and the finding shape does not change.

## Merge order with #155

- #155 (worker declarations, `specs/044-worker-declarations`) keeps a worker's `@id` in its `annotations`.
- If this branch merges first, #155 calls `idFrom(annotations, line)` in its worker parser and adds `['workers', 'worker', ...]` to `idElements`; worker identity is the exact name, and #155 already rejects a repeated declaration.
- If #155 merges first, this branch rebases on it and does both in its own diff, with a test that a worker's id appears and joins all three rules.
- Either way the second branch reruns `node scripts/build-site.js` and rechecks the gzip budget, since both spend from the same 3,996 bytes.

## Complexity Tracking

None.
