# Implementation Plan: Give a service a team that the diagrams, outputs and completion use

**Branch**: `feat/service-team-91` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

A new pure helper, `serviceTeam(service)` in `lib/summary.js`, returns the trimmed `team` string, or `''` when `team` is missing, bare (`true`) or empty.
`serviceAttributes` skips the `team` key.
`actors` adds a `team` column after `scope`; `parse` adds `team` after `name` in its services table.
In `lib/diagram/system.js`, a helper `serviceSub(service, schedule)` builds `team <team>` or `service`, followed by `, runs <schedule>` when there is one.
`people()` uses it for declared services, so context, containers and dataflow show the team.
The worker loops in `containers` and `dataflow` reuse the box `people()` already made for a declared service and set its line with the schedule, instead of pushing a second box (containers) or skipping the line (dataflow).
In containers, that box is added to the system group, since a service is part of the system.
The `service` completion snippet becomes `service  { team: name }` with the caret at 8.
The docs and the release note follow FR-008 and FR-010.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/cli-commands.test.js`, `test/app-complete.test.js`, `test/diagram.test.js`, `test/site.test.js`).
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: `context`, `containers` and `dataflow` are P0; the change adds one lookup per worker into the boxes already built, O(n) over boxes per worker, the same as the `nodes.find` dataflow already does. `node scripts/bench.js` before and after, both tables in the PR.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; no version bump in the branch.
**Scale/Scope**: four source files, two docs, three test files.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | helpers are pure; `system.js` requires `summary.js`, both in `lib/` and bundled | pass |
| II. Model is the source of truth | the team is drawn only when declared; no inferred owner | pass |
| III. One implementation | `serviceTeam` is shared by `actors`, `parse` and the diagrams | pass |
| IV. Performance | P0 functions touched; bench before and after | pass, pending bench |
| V. Generated docs | no rule added, so `RULES.md` is not regenerated | pass |
| VI. Verified changes | tests, site build, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/011-service-team/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/summary.js              # serviceTeam helper; serviceAttributes skips team
lib/commands/actors.js      # team column after scope
lib/commands/parse.js       # services table name, team, attributes
lib/diagram/system.js       # serviceSub; people() line; one box per service in containers and dataflow
site/app/complete.js        # service snippet
docs/ACTORS.md              # lines 40, 81, 83 and a Service attributes table
EVENTLINE-AXI.md            # lines 135 and 136
test/cli-commands.test.js   # lines 64 to 70, 73, 74, 81, 113; bare and empty team
test/app-complete.test.js   # line 66
test/diagram.test.js        # new: SC-001 in three diagrams; bare, empty, scheduled without team
site/eventline.js           # rebuilt by node scripts/build-site.js
```

**Structure Decision**: `serviceTeam` sits beside `serviceAttributes` in `lib/summary.js`, which both commands already load; `serviceSub` is local to `lib/diagram/system.js`, its only user.

## Complexity Tracking

`containers` and `dataflow` are already over their CC budget (20 and 18 against 8).
The change replaces one inline ternary in each worker loop with a call to `serviceSub` and a reuse check, so CC should not rise; the measured values are updated in the annotations.
