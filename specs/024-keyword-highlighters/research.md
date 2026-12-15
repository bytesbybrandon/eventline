# Research: keyword highlighters

## R1: Where the builder lives

- **Decision**: `declarationPattern(list = KEYWORDS)` in `lib/keywords.js`, re-exported from `lib/index.js`, chosen by the owner.
- **Rationale**: it is a pure string function next to the list it reads; `eventline-source.mjs` already loads `lib/index.js`.

## R2: Escaping the committed regex literal

- **Decision**: write `/${new RegExp(source).source}/`.
- **Rationale**: `RegExp.prototype.source` already escapes `/` and line terminators, so the literal parses and matches the same strings; no hand-written escaper is needed.

## R3: The grammar's extra parts

- **Decision**: the module appends today's `(?:\s+([A-Za-z_][\w]*))?` name capture to the `declaration` pattern, built from every keyword but `event`, and builds `eventDeclaration` from `event` alone.
- **Rationale**: keeps the declared-name color for declarations and the event color for event names, as today.

## R4: Unchanged output

- **Decision**: verified before planning that the built `HEAD` line, `declaration` match and `eventDeclaration` match equal today's committed text byte for byte.
- **Rationale**: SC-002 then holds by construction; the tests still check behavior against every sample.

## R5: Version

- **Decision**: patch release; release note in the PR body, version set at merge.
