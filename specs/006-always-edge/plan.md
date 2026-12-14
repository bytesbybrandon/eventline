# Implementation Plan: Events recorded on every outcome with `--[always]-->`

**Branch**: `feat/always-edge-57` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

The parser reads an `always` edge into a new per-command field, `always: { emits, line }` or `null`, instead of a branch.
One pure helper, `Model.recordings(cmd)`, returns a command's branches plus its `always` group, and every reader that asks "what does this command record" switches to it.
Readers that reason about branches as exclusive outcomes (`missing-default`, `many-events`, `default-rejects`, `rejection-uncovered`, branch counts) keep reading `cmd.branches` and so ignore `always`, as FR-002 and FR-007 require.
The `no-events` rule gains a message for a command whose branches all refuse while it has an `always` edge.
The board hangs `always` events marked `always`; the one playground highlighter (also loaded by the modeling app) and the docs grammar color `always`.
The release is 1.9.0.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `node --test` via `npm test`, including the guarantee goldens.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB; `parseCommand`, the rule groups, `buildBoard` and its phases are P0.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes.
**Scale/Scope**: about ten reader sites, two editor patterns, one docs section.

## Constitution Check

Before research:

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the helper lives in `lib/model.js`, no I/O | pass |
| II. Model is the source of truth | `always` events are drawn only because the model states them | pass |
| III. One implementation | one helper for every reader; browser bundle rebuilt | pass |
| IV. Performance | one extra array per command per reader call, O(1) per command; bench before and after | pass |
| V. Generated docs | no new catalogue rule (reuses `no-events`), so `docs/RULES.md` regenerates unchanged except the message if it appears there | pass |
| VI. Verified changes | `npm test`, `build-site.js`, `build-rules-doc.js`, bench, goldens regenerated and reviewed | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/006-always-edge/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/parse-output.md
├── quickstart.md
└── checklists/language.md
```

### Source Code (repository root)

```text
lib/parser.js              # parseCommand: always edge; parsePolicy: always is an error
lib/model.js               # Model.recordings(cmd); emittedBy uses it (branch: 'always')
lib/rules/core.js          # no-events message for always + all refusals
lib/rules/profile.js       # recordings in eventFields, scenario emits, knownPayload, unsourced-event-field, event contract
lib/commands/commands.js   # emits column uses recordings
lib/commands/deps.js       # dependedBy uses recordings
lib/diagram/system.js      # eventsOf uses recordings
lib/diagram/board.js       # groups merge always; emittedBy and hangEvents use recordings; sub and edge label "always"
site/playground.js         # TOKEN colors always like default
docs-site/src/code/eventline.tmLanguage.json  # clause colors always
docs/LANGUAGE.md           # always under Guard Rules
package.json               # 1.9.0
test/always.test.js        # new: parse, errors, checks, board, editors
test/fixtures/guarantee/*  # regenerated: commands gain "always": null
site/eventline.js          # rebuilt
```

**Structure Decision**: a separate field plus one helper, so "branch" keeps meaning an exclusive outcome everywhere.

## Complexity Tracking

None.
