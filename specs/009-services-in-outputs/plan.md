# Implementation Plan: List declared services in the actors and parse outputs and the model summary

**Branch**: `feat/services-in-outputs-93` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`actors` builds actor rows with `kind: 'actor'` and a blank `attributes`, then service rows with `kind: 'service'`, blank actor columns and an `attributes` string, and prints them through the existing formatter.
`parse` adds a `services` table after actors.
`summarize` adds `services` after `actors`, and `countLines` derives its header from the number of counts.
The home page block, the CLI reference, the actors page and the version follow.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/cli-commands.test.js`, `test/site.test.js`).
**Target Platform**: Node CLI; the summary module is also bundled.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P1 commands under 300 ms; the change is O(a + s).
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes.
**Scale/Scope**: three source files, one helper, one page, two docs, two test files.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `summary.js` stays pure; file access only in commands | pass |
| II. Model is the source of truth | services listed as declared | pass |
| III. One implementation | one attribute formatter shared by `actors` and `parse` | pass |
| IV. Performance | P1, linear | pass |
| V. Generated docs | no generated doc changes | pass |
| VI. Verified changes | tests, site build | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/009-services-in-outputs/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/outputs.md
```

### Source Code (repository root)

```text
lib/summary.js              # services count; counts[N] header; serviceAttributes helper
lib/commands/actors.js      # kind and attributes columns; service rows
lib/commands/parse.js       # services table after actors
site/index.html             # counts[7] with a services line
EVENTLINE-AXI.md            # actors columns, parse services table
docs/ACTORS.md              # services appear in actors and parse
package.json, package-lock.json  # 1.11.0
test/cli-commands.test.js   # updated actors and parse expectations; new service cases
site/eventline.js           # rebuilt
```

**Structure Decision**: the attribute formatter lives in `lib/summary.js`, which both commands already load.

## Complexity Tracking

None.
