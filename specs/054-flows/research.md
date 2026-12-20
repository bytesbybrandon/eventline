# Research: Flows

## R1: Bundle budget

- **Decision**: everything ships in `site/eventline.js`, and the budget rises from 64,000 to 66,000 bytes gzip.
- **Rationale**: a throwaway prototype measured the parser at +179 bytes and the parser plus the check and two catalogue rules at +949 (64,146), over 64,000 before the diagram; the owner chose the raise (spec Clarifications), as in #157.
- **Alternatives considered**: a separate `site/flows.js` like `site/format.js` (#30), with the check stubbed like `lib/rules/extensions.js`; splitting the diagram and highlight into a follow-up. Both declined by the owner.

## R2: Where steps are resolved

- **Decision**: one module, `lib/flows.js`, called from `Model.finalize` (only when the model has a flow), the check, the diagram, the links and `flowPaths`.
- **Rationale**: `parse -f json` must show `kind` and `context` (FR-007), so resolution must run at parse time; the check and the diagram need the same matches and connections.
- **Alternatives considered**: resolving in `parse()` after `finalize` (the folder loader and the formatter call `parse` too, so it is the same point; `finalize` keeps all derived data in one place); resolving in each consumer (drift).

## R3: Policy-only commands

- **Decision**: a name that appears only as `-> worker -> cmd()` resolves to kind `command`, with the context of the policy that runs it; two contexts make it ambiguous.
- **Rationale**: the examples end their flows in such commands (`sendReminder` in `examples/billing.dsl`, `applyTemporaryBan` in `examples/rate-limiter.dsl`); the board already draws them as command boxes `cmd:<name>`.
- **Alternatives considered**: reporting them as unknown (would make common flows unwritable).

## R4: Connection labels and truncation

- **Decision**: labels are event names, policy names (or `Model.policyLabel`), `reads` and `runs`; sorted, de-duplicated, and cut with the context map's `short(list, 3)`, which writes `a, b, c +N`.
- **Rationale**: one house form for truncated arrow labels.
- **Alternatives considered**: `+N more` (a second form for the same thing).

## R5: Highlight data

- **Decision**: `flowPaths(model)` exported from `lib/index.js` returns board box ids per flow; the playground lights them with the existing `is-tracing` and `is-on` classes.
- **Rationale**: the board's ids are stable (`cmd:`, `view:`, `evt:`, `policy:`, `pol:`, `auto:`), and tracing already maps repeats through `data-of`; reusing the classes needs no new CSS beyond the picker.
- **Alternatives considered**: computing paths in `site/playground.js` (a second implementation, Principle III).

## R6: Golden stability

- **Decision**: `test/guarantee.test.js` leaves `flow` out of `diagrams` and `ranges` when the model has no flow, and a new `flows` model pins it.
- **Rationale**: every existing golden then stays byte-identical except the four `link-target` messages in `forms.json`, whose list of diagrams gains `flow`.
- **Alternatives considered**: regenerating every golden with a `NO_FLOWS` entry (a large diff that hides real changes).

## R7: The word `flow` as an event name

- **Decision**: the keyword shape is `[ \t]+(?!from(?![\w-]))[A-Za-z_]`, as `event` excludes `from`.
- **Rationale**: every current use of `flow` that parses on `main` (`flow -> ...`, `flow { } -> ...`, `flow --[g]-->`, `flow -[g]->`, `flow @note(...) -> ...`, `flow from [V] -> ...`, `flow` then a line break) keeps its meaning, and `flow X ...` is a parse error on `main`, so no valid model changes meaning.
- **Alternatives considered**: the `(?!from\s*\[)` form `worker` uses, which would let a flow be named `from`.
