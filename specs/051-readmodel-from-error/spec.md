# Feature Specification: Reject readmodel from [...] with a hint

**Feature Directory**: `specs/051-readmodel-from-error`

**Created**: 2026-12-19

**Status**: Approved

**Input**: User description: "Issue #180 (https://github.com/bytesbybrandon/eventline/issues/180): archline found that `readmodel from [ItemCount(listId)]` followed by `-> counter -> recount(listId)` parses as a policy whose trigger event is named `readmodel`, while `every 1 hours` / `from [...]` parses as a scheduled policy that reads a read model. What should `readmodel from [...]` mean? Owner decision: a parse error with a hint to write `from [...]` after a trigger event or a schedule; a plain `readmodel -> ...` keeps working, as `extension` stayed usable as an event name in #158. A policy triggered by read model changes is out of scope."

**Scope note**: the policy that starts from read models alone, `from [ReadModel] -> worker -> command()`, already exists and is documented in `docs/LANGUAGE.md` under "Reading through a read model".
"Out of scope" means no new trigger feature: `readmodel from [...]` does not become that policy, and nothing about the existing form changes.
The hint only points to the existing form (Q2).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get told that readmodel from [...] is not a statement (Priority: P1)

A modeler writes `readmodel from [ItemCount(listId)]` and `-> counter -> recount(listId)` on the next line, meaning "a policy that reads ItemCount".
Today eventline reads it silently as a policy on an event called `readmodel`, and the model shows an event nobody records.
After this change the parse fails at that line, and the message says how to write what they meant.

**Why this priority**: a silent misreading is worse than an error; this is the whole issue.

**Independent Test**: parse the issue's repro and read the error.

**Acceptance Scenarios**:

1. **Given** `readmodel from [ItemCount(listId)] -> counter -> recount(listId)`, **When** parsed, **Then** parsing fails with a parse error at the line of `readmodel`.
2. **Given** the same text with `-> counter -> recount(listId)` on the next line, **When** parsed, **Then** the same error at the line of `readmodel`.
3. **Given** `readmodel` and `from [ItemCount(listId)]` on separate lines, **When** parsed, **Then** the same error at the line of `readmodel`.
4. **Given** the error, **When** read, **Then** it says that `readmodel` declares a read model, then shows first the policy that starts from read models alone, `from [ItemCount(listId)] -> ...`, which runs whenever they change, and then `from [...]` written after a trigger event (`item-added from [ItemCount(listId)] -> ...`) and after a schedule (`every 1 hours from [ItemCount(listId)] -> ...`) (Q2).
5. **Given** `policy Recount = readmodel from [ItemCount(listId)] -> counter -> recount(listId)` or the same text inside a `context`, **When** parsed, **Then** the same error.
6. **Given** `eventline-axi validate` or the playground on such a model, **When** run, **Then** the error shows as any other parse error does.
7. **Given** `view from [ItemCount(listId)] -> counter -> recount(listId)`, **When** parsed, **Then** the same hint, naming `view` instead of `readmodel`, at the line of `view` (Q1).
8. **Given** `readmodel // note` or `view // note` on one line and `from [ItemCount(listId)] -> counter -> recount(listId)` on the next, **When** parsed, **Then** the same error at the line of the first word.
9. **Given** `readmodel @note("x") from [ItemCount(listId)] -> ...` or `view @note("x") from [ItemCount(listId)] -> ...`, **When** parsed, **Then** the same error, since annotations between the word and `from [` do not change what was meant.

---

### User Story 2 - Keep an event called readmodel or view (Priority: P1)

A model that uses `readmodel` or `view` as an event or actor name in any other form, or declares a read model named `from`, keeps parsing as it does today.

**Why this priority**: the change must reject only the confusing pattern, as #158 did for `extension`.

**Independent Test**: parse each of the forms below and compare with main.

**Acceptance Scenarios**:

1. **Given** `readmodel -> w -> go(id)`, `readmodel { id } -> w -> go(id)`, `readmodel --[g]--> w -> go(id)` or `readmodel @note("x") -> w -> go(id)`, **When** parsed, **Then** each is a policy on an event called `readmodel`, as on main.
2. **Given** `readmodel { id } from [X] -> w -> go(id)`, **When** parsed, **Then** it is a policy on the event `readmodel` that reads `X`, as on main.
3. **Given** `readmodel -> refresh(id)` with a branch, **When** parsed, **Then** it is a command issued by the actor `readmodel`, as on main.
4. **Given** `readmodel Totals(id) = [...] => { ... }`, **When** parsed, **Then** it declares a read model, as on main.
5. **Given** `view -> w -> go(id)`, `view { id } -> w -> go(id)`, `view --[g]--> w -> go(id)` or `view @note("x") -> w -> go(id)`, **When** parsed, **Then** each is a policy on an event called `view`, as on main.
6. **Given** `view { id } from [X] -> w -> go(id)`, **When** parsed, **Then** it is a policy on the event `view` that reads `X`, as on main.
7. **Given** `view -> refresh(id)` with a branch, **When** parsed, **Then** it is a command issued by the actor `view`, as on main.
8. **Given** `view from [a] = [E] => { a }` or `view from[a] = [E] => { a }`, **When** parsed, **Then** each declares a read model named `from`, as on main.
9. **Given** `readmodel from [a] = [E] => { a }`, **When** parsed, **Then** it declares a read model named `from`, as `view` does; on main it is the error `Policy on "readmodel" needs a rule`, so no working model changes meaning.

---

### Edge Cases

- The pattern is `readmodel` or `view`, then any whitespace, line breaks, `//` or block comments and annotations, then `from`, then optional whitespace, then `[`, with no lone `=` after the closing `]` (an `==` or `=>` there does not count, as in the `policy Name =` form).
  The parser's own scanner finds it, not a regular expression on the raw text: annotations are skipped first with the parser's annotation reader, since `keywordBracket` does not skip them, then `keywordBracket('from')` reads through whitespace, line breaks and comments to `from [`, and the check for `=` after the closing `]` reads through whitespace, line breaks and comments too.
  The regular expression `/^\s*from\s*\[/` that main uses at `lib/parser.js:1244` does not skip `//`.
  On main every such text is a policy on an event called `readmodel` or `view`, or, for `view from [` with nothing between, the error `Expected "=" after the read model name`.
- A `{ fields }` payload between the word and `from [` is not the pattern: `readmodel { id } from [X] -> ...` names an event payload, so it is a policy on the event, as on main.
- A lone `=` after the closing `]` is not the pattern: it declares a read model named `from` (User Story 2, scenarios 8 and 9).
- `readmodel from[X]` with no space before `[` is the same error.
- `readmodel fromage` or `readmodel From [X]` is not the pattern; it stays what it is today (a read model declaration attempt with its own error).
- `view from [X] -> w -> go()`, with nothing between `view` and `from`, is an error today with the misleading message `Expected "=" after the read model name`; it gets the same hint, since `view` is the short form of `readmodel` (Q1).
  `view // note` then `from [X] -> ...` on the next line, or `view @note("x") from [X] -> ...`, is not an error today but a policy on an event called `view`; it gets the hint too.
  `view` used as an event or actor name in any other form keeps its meaning.
- The `automation-reads-event` rule suggests `"<event> from [Pending...] -> ..."` or `"from [Pending...] -> ..."`; for an event named `readmodel` or `view` the first suggestion is the rejected pattern, so for those events it suggests only `"from [Pending...] -> ..."` (Q3).
- The highlighters do not change for either word.
  The playground highlighter and the docs grammar leave `readmodel` uncolored before `from [` (spec 024), and color `view` as a declaration keyword before any name, `from` included, through the `view` keyword entry and the playground `HEAD` pattern built from it.
  Both stay as they are: the rejected lines are errors either way, and `view from [a] = ...` is a real declaration that keeps its color; `readmodel from [a] = ...` stays uncolored, a known limit of the line-based highlighters.
- Editor completion offers only the `readmodel Name(id) = ...` snippet and needs no change.
- Tests and goldens touched, each explained in the PR:
  - `test/parser.test.js:157`: the loop of `an event called readmodel still starts a policy, as on main` drops `readmodel from [X] -> w -> go(id)`, and the separate assert at `:162` on that form's `from` list moves to `readmodel { id } from [X] -> w -> go(id)`.
  - `test/keywords.test.js:51`: the highlighter sample `readmodel from [Cart] -> w -> go()` becomes the valid `readmodel { id } from [Cart] -> w -> go(id)`; the test still checks that the leading word is not colored and `from` keeps its clause color.
  - `test/fixtures/guarantee/forms.dsl:56`: `readmodel from [CartView] -> lister -> list(cartId)` becomes `readmodel { cartId } from [CartView] -> lister -> list(cartId)`, a form that keeps the event called `readmodel`.
  - `forms.json` at its three `automation-reads-event` findings for that line (around lines 1524, 1915 and 2306, one per profile that reports the rule in the `check` golden): the message drops the `"readmodel from [PendingLister] -> ..."` suggestion and keeps `"from [PendingLister] -> ..."` (FR-004a); any other change from the rewritten line is explained.
  - The `BROKEN` list in `test/guarantee.test.js`, golden `parse-errors`: gains `readmodel from [X] -> w -> go()` and `view from [X] -> w -> go()` with their hint and line.
  - `test/rules.test.js:325`, the `automation-reads-event` message test for ordinary events, is unchanged.

## Clarifications

### Session 2026-12-19

- Q1: Does `view from [` get the same hint, since it is already an error with a misleading message? → A: Yes, the same hint, naming `view`.
- Q2: Does the hint also name the existing policy that starts from read models alone? → A: Yes, and it leads the hint: first `from [...] -> ...`, then `from [...]` after a trigger event and after a schedule.
- Q3: What does `automation-reads-event` suggest for an event named `readmodel`, whose `<event> from [...]` suggestion is now an error? → A: Only the `from [Pending...] -> ...` form.
- Q4: Which version level? → A: Minor, with a release-note line in the PR body naming the removed form and its replacement.
- Review follow-ups: the pattern covers `view` as well as `readmodel`, reads through `//` comments and annotations, and excludes a read model named `from` (an `=` after the `]`); `readmodel from [a] = ...` becomes a read model named `from`, as `view from [a] = ...` already is.
- The drafted calls (the pattern reads through whitespace, line breaks and comments; every other `readmodel` form keeps its meaning; highlighters and completion unchanged; the guarantee fixture line rewritten or moved, with goldens explained) are accepted.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST reject a statement that starts with the word `readmodel` or `view` followed by the edge-case pattern (whitespace, comments or annotations, then `from [...]` with no lone `=` after it) with a parse error at the line of that word, wherever a statement may start: top level, inside a `context`, and after `policy Name =`.
- **FR-001a**: The error MUST be thrown as the nearby keyword errors are, as `extension`'s errors from #158 are: `throw new ParseError(message, line)` with the statement's line, so the text is the message followed by ` (line N)` and no `, found "..."` is appended.
- **FR-002**: The error message MUST name the word written (`readmodel` or `view`), say that it declares a read model, and show, in this order, `from [...] -> ...` alone (whenever the read models change), `from [...]` after a trigger event, and `from [...]` after a schedule, using `ItemCount(listId)`-style placeholders taken from no particular model.
  Its shape is: `"<word> from [...]" is not a statement; <word> declares a read model, as in <word> Name(id) = [event*(id)] => { ... }. To read read models in a policy, write "from [ItemCount(listId)] -> worker -> command()" to act whenever they change, "item-added from [ItemCount(listId)] -> ..." to act on an event, or "every 1 hours from [ItemCount(listId)] -> ..." to act on a schedule`; the plan may reword it within that order and content.
- **FR-003**: Every other text that main reads as a policy on, or a command by, `readmodel` or `view`, and every read model named `from`, MUST parse to the same model as on main (User Story 2); `readmodel from [a] = ...`, an error on main, MUST declare a read model named `from`.
- **FR-004**: The parser test `an event called readmodel still starts a policy, as on main` MUST drop the rejected form and keep the others; a new test MUST pin FR-001 and FR-002 for one-line, two-line, `//` comment, annotation, `policy Name =` and `view` input, and pin the kept forms of User Story 2.
- **FR-004a**: For an event named `readmodel` or `view`, the `automation-reads-event` message MUST suggest only `"from [Pending...] -> ..."` (with `policy Name = ` before it for a named policy); for every other event it is unchanged.
- **FR-005**: `docs/LANGUAGE.md` MUST say, next to the `worker` table of forms that keep their old meaning or next to the policy section on reading through a read model, that `readmodel from [...]` and `view from [...]` are parse errors and what to write instead; docs stay one sentence per line with no em dashes.
- **FR-006**: The keyword entries for `readmodel` and `view` in `lib/keywords.js` keep their shapes, so the highlighters (playground `HEAD` and docs grammar) and completion do not change; the parser comment and the FORMS entry that carried the old exception MUST be updated to the new meaning.
- **FR-007**: The release note in the PR MUST name the removed form and its replacement; it ships as a minor version, set at merge.
- **FR-008**: `site/eventline.js` stays under the 64,000-byte gzip budget, and the parser change, a P0 function, is benched against main.

### Key Entities

- **ParseError**: the existing error with a message and a line; no new entity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's repro, `readmodel from [ItemCount(listId)]` then `-> counter -> recount(listId)`, fails to parse with the hint, in the library, `validate` and the playground.
- **SC-002**: Every example under `examples/`, every docs sample and every test that does not use the rejected form parses to the same model as on main.
- **SC-003**: `parseOne` bench cells stay within 5% of main.
