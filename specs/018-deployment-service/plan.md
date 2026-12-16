# Implementation Plan: Draw a policy worker as its service in the deployment diagram

**Branch**: `feat/deployment-service-96` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`deployment()` builds one list of region workers before the region loop: each policy worker that matches a declared service, in any case, joins one entry with the service's name, the box kind `actor`, the containers line and the triggers of every spelling; any other worker stays as today.
`regionReaders` draws that list instead of the raw worker map.
`linkIndex` in `lib/diagram/links.js` learns which policy workers are declared services, and the board, deployment, containers and dataflow link functions and `elements()` use it, so default links, `@link` and source lines reach the `service:<slug>` boxes and the merged deployment box.
Two docs change, and the site is rebuilt.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/diagram.test.js`, `test/links.test.js`, guarantee and site tests unchanged).
**Target Platform**: library bundled for the browser as `site/eventline.js`, and the CLI.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB; the change is O(w·s) for w workers and s services, the same lookup containers already does.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: two source files, two docs, two test files, the rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | only `lib/diagram/` changes, no file or network access | pass |
| II. Model is the source of truth | a service box is drawn only where the model names it as a policy worker; services with no policy stay out | pass |
| III. One implementation | the line comes from `serviceSub`; the match is the containers match; one worker-to-box rule in `linkIndex` serves every link function | pass |
| IV. Performance | P0 functions touched get budget blocks; bench before and after | pass |
| V. Generated docs | no rule changes, so `docs/RULES.md` is untouched | pass |
| VI. Verified changes | test-first, site build, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/018-deployment-service/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/system.js   # regionWorkers helper; deployment() builds it once; regionReaders draws it
lib/diagram/links.js    # linkIndex: serviceBox, deployBox, serviceBoards; BOARD_LINKS pol:/policy:; fromContainers, fromDataflow, fromDeployment; elements(model, inv, ix)
docs/ACTORS.md          # second and third service effects
EVENTLINE-AXI.md        # deployment row of the diagram table
test/diagram.test.js    # new deployment test; line 444 leaves the "do not change with a team" test
test/links.test.js      # SC-005 test
site/eventline.js       # rebuilt
.documentation/project.json  # docs-steward maintain mode
```

**Structure Decision**: the merge lives in `system.js` beside `workersOf`, and the worker-to-box rule lives in `linkIndex`, which every link function already receives as `ix`. `elements()` gains `ix` as a third argument; `linkMap` already builds it, and `sourceRanges` builds it once.

## Complexity Tracking

`regionWorkers` is new, about CC 4.
`regionReaders` drops one call and stays CC 5 or less.
`fromContainers` (CC 7) and `fromDataflow` (CC 6) each gain one `if`; `fromContainers` reaches CC 8, at its target, and the measured value is recorded honestly.
`linkIndex` is at CC 8 today; the service maps go in a new helper `serviceIndex(model)` so `linkIndex` stays at 8.
