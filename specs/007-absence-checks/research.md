# Research: absence checks

## R1: Where the docs go

- **Decision**: a bold "Absence checks" part at the end of Primitive 1 in `docs/LANGUAGE.md`, after its example.
- **Rationale**: readers look for decision rules under commands; Guard Rules already sits there.
- **Alternatives considered**: the glossary (defines `*` but does not teach patterns); a new page (too small).

## R2: Message wording

- **Decision**: one finding per `@optional` fact in `on [...]`, on the command's line.
  A plain fact: `Command "X" marks on [...] fact "F" @optional; a plain on fact must have happened. To decide on something that may not have happened, read F*(args) and branch on count(F), or read a read model with from [...]`; with no arguments the form is `F*`.
  A `*` fact: `Command "X" marks on [...] fact "F*" @optional; a * fact can already be empty, so drop @optional`.
- **Rationale**: names the fact (FR-004), gives both fixes for a plain fact (FR-003), and gives a fix that fits a `*` fact (spec Edge Cases).
- **Alternatives considered**: one finding per command naming all facts; rejected because each fact needs its own suggestion.

## R3: Which tests change

- **Decision**: none. `test/syntax.test.js` matches `/two/`, which is the command name in its fixture; the new messages keep the command name.
- **Rationale**: SC-003 allows only wording tests to change, and none quotes the old wording.

## R4: Proving the example is clean

- **Decision**: the example is a full model, not a `// fragment`, and `test/absence.test.js` extracts it from `docs/LANGUAGE.md` and asserts no errors or warnings under core, workshop, eventmodeling and slicerm.
- **Rationale**: the docs examples check only fails on errors under core and skips fragments, so it cannot prove FR-002 alone; the CLI has four rule sets.

## R5: What `*` means without a window

- **Decision**: the new section says it directly: `F*(args)` reads every matching event, which may be none; a window such as `window: 60s` narrows it.
- **Rationale**: the glossary defines `*` with a window only.
