# Research: list-read-guard

## R1: Detecting a field read

- **Decision**: a guard reads a field of a read when it matches `(^|[^\w-])KEY\.[\w-]`, where KEY is the alias, or the read model name when there is no alias, with regex characters escaped.
  This reuses the whole-word boundary of `lagging-guard` (letters, digits, `_` and `-` are word characters) and adds the `.` and one word character.
- **Limit**: a guard that uses the alias with no dot, such as `m == targetId` or `m != null`, stays quiet; `count(m)` and `liked(m, targetId)` stay quiet by the same token.
- **Rationale**: FR-002 and the clarified answer that any word after the dot counts.
- **Alternatives considered**: matching only the read model's declared shape fields; rejected by the owner (Q2).

## R2: Which reads are checked

- **Decision**: only a command's `from [...]` read whose name resolves to a declared read model with `view.query.returns` equal to `list` or `page`.
  An undeclared name already gets `from-facts`; an invalid `returns` already gets `query-returns`; neither is checked.
  Policies are not checked, because a policy processes a list read model row by row.
- **Rationale**: FR-001, FR-003, FR-006.

## R3: Where the finding goes and how it reads

- **Decision**: on the command's line, after the read's `readIssue` finding:
  `Command "X" decides "<guard>" from a field of read model "R", which returns a <list|page> of rows per key, so the guard reads a set as one record. Ask about the whole set with count(<key>), read a one read model keyed by both values, or decide from the events with a * fact in on [...] and count(...)`.
- **Rationale**: FR-004 and FR-007; the command line is where `@accept` attaches, as for `lagging-guard`.

## R4: Catalogue example

- **Decision**: bad is the issue's `Matches` model with `--[m.targetId != targetId]--> reject NOT_MATCHED`; good keeps the same read model and decides with `--[count(m) == 0]--> reject NOT_MATCHED`, so the good example differs only in the guard.
  `test/rules.test.js` already asserts the bad one is reported and the good one is not, under `slicerm`.
- **Note**: the good example can still get `lagging-guard`, which the catalogue test does not check; that is the intended both-fire behavior (Q3).

## R5: Effect on shipped content

- **Decision**: no change expected.
  Today `Matches` in `examples/swipe-right.dsl`, `docs/CONSISTENCY.md` and `docs/LANGUAGE.md` is the only `list` read model, and nothing reads it in `from [...]`; `OpenInvoices` in `docs/LANGUAGE.md` is `list` and is not read either.
  The new test asserts this for every example and every docs code block.

## R6: Release

- **Decision**: no version bump in this change; the PR body carries a release note that `list-read-guard` can warn on existing models that guard on a field of a `list` or `page` read.
