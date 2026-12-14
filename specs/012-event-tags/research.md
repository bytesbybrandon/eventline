# Research: event tags

## R1: How the parser reads `@tags`

- **Decision**: after the field list, the declaration parser calls the existing `parseAnnotations`. A `@tags(...)` comes back as positional strings, because its entries use `:` and not `=`; each string is split at its first `:` into name and value, and a string with no `:` is the shorthand. A repeated `@tags` comes back as a list, which is the "second `@tags`" error; an empty list, or a `key=value` entry, is an error too.
- **Rationale**: reuses the scanner that already reads annotations on the next line and in any order, so FR-001's placement rules need no new code.
- **Alternatives considered**: a dedicated scanner for `@tags`, which would duplicate whitespace and next-line handling.

## R2: Widening the declaration match

- **Decision**: the `event` form's lookahead accepts `@tags` after the event name as well as `{`, a comment or the end of the line.
- **Rationale**: `event name @tags(...)` is a parse error today ("Expected a statement"), so the widening changes no model that parses now, and lets the declaration parser give FR-007's message. Only `@tags` is added, so `event name @other` keeps today's meaning.
- **Alternatives considered**: accepting any `@`, which would turn other unparsable lines into declarations.

## R3: Value forms

- **Decision**: a value matches `^name$` or `^sorted\(name(, name)+\)$` after squashing spaces; `fields` is the names in written order without repeats.
- **Rationale**: the closed set the owner chose; a regex keeps it linear and exact.

## R4: Where tags live in output

- **Decision**: `events[].declared.tags` in `parse -f json`; the parsed declaration also holds `tags`. Both are omitted when empty, and the declaration's other annotations are kept in `annotations` only when written.
- **Rationale**: tags are part of the declaration; omitting empties keeps the guarantee goldens, which snapshot `declarations` and `events`, unchanged.

## R5: Rule placement and lines

- **Decision**: `tagIssues(model)` in `lib/rules/core.js`, appended to `check`'s output after the existing groups. `unsourced-tag-value` reports once per tag and missing name at the declaration's line; `tags-on-recording` walks `Model.recordings(cmd)` and policy rules and reports at the branch, `always` edge or rule line.
- **Rationale**: core rules run in every profile; appending keeps the order of existing findings.

## R6: Editor coloring

- **Decision**: no change. The playground (`site/playground.js`), the docs site grammar (`docs-site/src/code/eventline.tmLanguage.json`) and the docs source highlighter already color any `@name` as an annotation.
- **Rationale**: FR-014 is already met; a test asserts `@tags` is colored in the playground.

## R7: Unknown annotations on a declaration

- **Decision**: kept and not read, as on recordings.
- **Rationale**: matches recordings; a typo such as `@tag(...)` is not reported, which is noted as a follow-up rather than added scope.
