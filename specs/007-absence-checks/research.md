# Research: absence checks

## R1: Where the docs go

- **Decision**: a bold "Absence checks" part at the end of Primitive 1 in `docs/LANGUAGE.md`, after its example.
- **Rationale**: readers look for decision rules under commands; Guard Rules already sits there.
- **Alternatives considered**: the glossary (defines `*` but does not teach patterns); a new page (too small).

## R2: Message wording

- **Decision**: `Command "X" marks on [...] fact "F" @optional; a plain on fact must have happened. To decide on something that may not have happened, read F*(args) and branch on count(F), or read a read model with from [...]`.
- **Rationale**: names the fact (FR-004) and gives both fixes (FR-003).
- **Alternatives considered**: keeping the read-model advice first; rejected because read models lag for write-side checks.

## R3: Which test changes

- **Decision**: `test/syntax.test.js` line 215 matches `/two/` in the message, which comes from the fact name in its fixture; it keeps passing if the fact name stays in the message, so it may need no change.
- **Rationale**: SC-003 allows only wording tests to change.
