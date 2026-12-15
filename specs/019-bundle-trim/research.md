# Research: bundle trim

## R1: Where the 61 kB comes from

- **Decision**: strip all comments, not only the budget blocks.
- **Rationale**: `PERF_BLOCK` already removes every "Performance & Risk Budget" block; the remaining 60,986 bytes gzip are ordinary comments and code. The issue's claim that those blocks are in the bundle is out of date and stays out of the PR body.

## R2: Scanner or dependency

- **Decision**: a small hand-written scanner in `scripts/strip-comments.js`.
- **Rationale**: no tokenizer is installed (dependencies are `commander`, `playwright` and `@axe-core/playwright`), and the brief rules out a new dependency for a few lines.
- **Alternatives**: `acorn` or `terser` (new dependency, rejected); regular expressions over the source (cannot tell a `//` in a string from a comment, rejected).

## R3: Regular expression versus division

- **Decision**: FR-001b's previous-token rule, with `)` read as division.
- **Rationale**: no module in `lib/` puts a regular expression right after `)`; tracking `if (...)` heads would add code for a case that does not occur. A unit test pins the reading.

## R4: What a comment leaves behind

- **Decision**: line comment leaves nothing; inline block comment leaves one space; multi-line block comment leaves one newline; lines emptied by removal are dropped and trailing whitespace on them trimmed.
- **Rationale**: the space keeps `a/*x*/b` from becoming `ab`; the newline keeps automatic semicolon insertion where a multi-line comment ended a statement; dropping emptied lines saves size without touching any line that had no comment.

## R5: Measured sizes

| Variant | Raw | Gzip |
|---|---|---|
| Today | 214.5 kB | 60,986 bytes |
| FR-002 rules (prototype) | 186.4 kB | 50,088 bytes |
| Also drop indentation and all blank lines (rejected, 3b) | 178.4 kB | about 49.1 kB |

## R6: Budget test threshold

- **Decision**: `zlib.gzipSync(bundle).length <= 60000`, default compression level, as `bench.js` measures.
- **Rationale**: exact bytes; `bench.js` rounds to 0.1 kB, so it can print `60.0 kB` for a bundle the test fails. The test is the authority.
