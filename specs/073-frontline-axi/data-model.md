# Data Model: frontline-axi

**Date**: 2026-12-25

frontline-axi stores nothing.
These are the shapes it reads from the engine and prints.

## Engine result (from `frontline()`)

Unchanged fields: `model`, `overlay`, `screens`, `noScreen`, `coverage`, `findings`, `report`, `html` (spec 070 data-model).
New field (FR-005):

| Field | Type | Meaning |
|---|---|---|
| `otherGaps[]` | `{ id, message, line }` | one model-level gap |
| `otherGaps[].id` | `typed-input` \| `actor-without-screen` \| `no-flow` | the kind of gap |
| `otherGaps[].message` | string | the report sentence without its citation and final full stop |
| `otherGaps[].line` | number \| `null` | the model line; `null` for `no-flow` |

Order: every `typed-input` (stated screens in order, then their command parts, then each part's gaps), then every `actor-without-screen` in actor order, then `no-flow`, as `otherGaps()` emits today.

## Finding row (`check`)

| Column | From |
|---|---|
| `kind` | `coverage`, `gap` or `finding` |
| `severity` | `info` for coverage and gap rows; the finding's own for `finding` rows, or `accepted` when `check()` marked it accepted |
| `rule` | the coverage item's id, the gap's id, or the finding's rule |
| `message` | the coverage finding's message, the gap's message, or the finding's message, with ` (accepted: <reason>)` when accepted |
| `line` | `typeof line === 'number' ? line : null`, printed blank when `null` |

## Counts (home view)

| Key | Rule |
|---|---|
| `stated_screens` | screens with `stated` |
| `suggested_screens` | screens without `stated` |
| `coverage` | coverage findings across the five items |
| `gaps` | `otherGaps` entries |
| `errors` | `finding` rows with severity `error` and no `accepted` |
| `warnings` | `finding` rows with severity `warn` and no `accepted` |
| `infos` | `finding` rows with severity `info` and no `accepted` |

## Screen row (`screens`)

| Column | From |
|---|---|
| `name` | the screen's name |
| `kind` | `stated` or `suggested` |
| `used_by` | the screen's actors' names joined by `, `, empty when none |
| `parts` | the number of parts |

`copy` rows are `{ screen, trigger }` for each line of a suggested screen's `copy`; `no_screen` rows are `{ name, by, line }` from `noScreen`.

## Exit

| Code | Meaning |
|---|---|
| 0 | done; for `check`, no unaccepted error finding |
| 1 | the model does not parse, or `check` found an unaccepted error |
| 2 | a bad invocation, a folder as model, or `-o` naming the model |
| 70 | an unexpected throw |
| 74 | the model cannot be read or `-o` cannot be written |
