# Research: consistency guide

## R1: How a board lands right after its model

- **Decision**: an HTML comment marker on the line after the model block, `<!-- board: swipe-right -->`, naming the example file. `sync-docs.mjs` replaces it with the light and dark image pair and draws `<name>-eventmodel-<theme>.svg`.
- **Rationale**: explicit, one line, invisible on GitHub, and needs no guessing which block is which. The billing diagrams keep their appended section.
- **Alternatives considered**: matching a block's text to an example file (fragile on whitespace and silent when it fails); a fixed list of slug to boards in `sync-docs.mjs` (places boards by position, not next to the model).

## R2: Page blocks equal the example files

- **Decision**: each block followed by a board marker is the example file verbatim, and the new test asserts it.
- **Rationale**: the board drawn from the file then shows exactly the model above it, and the page and the file cannot drift.

## R3: The models check cleanly

- **Decision**: drafted all three files, the strict snippet (`@append(#pair, today)`, no `@accept`) and the pair stream with `@conflict(retry=3)` and `@returns`.
- **Evidence**: `validate --profile` core, workshop, eventmodeling and slicerm report no errors and no warnings for any of them; the swipe file has one accepted `guard-outside-append`, and `slice-no-scenario` info appears outside core.

## R4: The lagging-guard trap

- **Decision**: a `console` block with the `validate` output of a `claimUsername` that reads `from [Usernames(username) as taken]` (`@update(async)`) and guards on `taken.userId`.
- **Evidence**: it reports `warn,lagging-guard` at line 5 and an info `boundaries`. The page shows the model as prose plus the output, not as a model block.
- **Note**: reading a read model in `on [...]` is an `on-facts` error, so the trap uses `from [...]`.

## R5: Tests that read every example

- **Decision**: scope `test/append-condition.test.js` (US5), `test/read-your-writes.test.js` (FR-010), `test/command-returns.test.js` (FR-009) and `test/parser.test.js` (declared null) to `billing`, `payment-webhook`, `rate-limiter`, `twitter-pure`.
- **Rationale**: those assertions mean "the old models are unchanged by the new syntax"; the new examples use that syntax on purpose.
- `test/guarantee.test.js`, `test/diagram.test.js` and `test/board-crossings.test.js` already read every example and are expected to pass; guarantee writes three new goldens.

## R6: Version

- **Decision**: no version bump in this branch; the release note goes in the PR body and the version is set at merge.
