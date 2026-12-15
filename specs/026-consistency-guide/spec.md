# Feature Specification: A consistency guide with swipe right, username uniqueness and a daily limit

**Feature Directory**: `specs/026-consistency-guide`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #90 (https://github.com/bytesbybrandon/eventline/issues/90): write a docs page on consistency in eventline: what the write side reads, how tags and append conditions give a guarantee, and how reads and responses reach the caller. Use three worked models that must parse and check cleanly: a dating app's swipe right, where a mutual swipe shows the match instantly and is recorded exactly once, even when both swipe at the same moment; username uniqueness; a daily swipe limit checked in the same decision as the match. Show the same swipe model as a classic pair stream and as DCB tags. Add the page to the docs site and the examples to `examples/`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Learn how a decision stays consistent from one worked model (Priority: P1)

A modeler who knows commands and events, but not append conditions, reads the guide.
They follow the swipe right model from what the decision reads, to the tags it reads by, to the append condition that makes the second of two simultaneous swipes retry and record the match once.

**Why this priority**: the language reference explains each annotation on its own; nothing yet walks one model through the whole write path.

**Independent Test**: Read the guide top to bottom and, for the swipe model, answer: what does the decision read, what makes the write fail, and how many `pair-matched` events two simultaneous swipes produce.

**Acceptance Scenarios**:

1. **Given** the swipe right model, **When** the guide explains two people swiping on each other at the same moment, **Then** it states which write fails, that it retries, and that `pair-matched` is recorded exactly once.
2. **Given** the swipe right model, **When** the guide explains the swiper's swipes on other people, **Then** it states whether those swipes make the write fail, and why.
3. **Given** any eventline snippet on the page, **When** it is copied into a file, **Then** it parses and checks as the guide says it does.

---

### User Story 2 - Compare a classic pair stream with DCB tags (Priority: P1)

A modeler who knows aggregates or streams sees the same swipe decision modeled twice: once as a classic stream per pair, once with DCB tags.
They see what each version reads, where its consistency boundary sits, and what the classic version cannot check in the same decision.

**Why this priority**: the issue asks for this comparison explicitly, and it is how readers coming from aggregates learn DCB.

**Independent Test**: Validate both swipe models; read the comparison and name one thing the DCB version checks that the pair stream does not.

**Acceptance Scenarios**:

1. **Given** the pair stream model, **When** it is validated, **Then** it checks cleanly and its boundary is `in Pair(pairId)`.
2. **Given** the DCB model, **When** it is validated, **Then** it checks cleanly and its boundary is the tag queries in its `on [...]`.
3. **Given** the comparison, **When** a reader looks for the daily limit, **Then** the guide states that a per pair stream cannot see the swiper's swipes on other people in the same decision, and the DCB version can.

---

### User Story 3 - Username uniqueness as the smallest guarantee (Priority: P2)

A modeler reads a model in which claiming a username is refused when it is taken, and learns why the decision reads events rather than a read model.

**Why this priority**: it is the shortest model that shows an absence check, a boundary and a `lagging-guard` trap, and the guide can open with it.

**Independent Test**: Validate the username model; change it to decide from a read model without `@strong` or `@update(inline)` and see `lagging-guard`.

**Acceptance Scenarios**:

1. **Given** the username model, **When** two people claim the same name at the same moment, **Then** the guide states that one write fails and the retry is refused `TAKEN`.
2. **Given** a guard that decides from an async read model alone, **When** it is validated, **Then** the guide shows the `lagging-guard` warning it gets and the two ways to clear it.

---

### User Story 4 - Show the caller the result (Priority: P2)

A modeler learns how the swiper sees "It's a match" at once, from the write's response, and then sees it in the match list without waiting on the projector.

**Why this priority**: the issue's third topic is how reads and responses reach the caller.

**Independent Test**: Read the section and say what `@returns`, `@position`, `@awaits` and `@update(inline|async)` each give the caller.

**Acceptance Scenarios**:

1. **Given** the swipe model with `@returns(...)` and `@position`, **When** the match branch runs, **Then** the guide states the caller receives `Match` and a position.
2. **Given** `Matches` declared `@update(async)` with `@awaits(swipeRight)`, **When** the caller passes the position, **Then** the guide states it sees its own match, and that this is not the same as `@strong`.

---

### Edge Cases

- A refusal (`DAILY_LIMIT`, `TAKEN`) returns its code and no position; the guide says so once.
- A retry that exhausts `@conflict(retry=N)` returns the conflict to the caller.
- The daily limit guard is outside the append condition in the example file, which allows a small overshoot under concurrency; the page states this and shows the strict alternative (see FR-006).
- New files in `examples/` are picked up by every test that reads the folder (`test/parser.test.js`, `test/diagram.test.js`, `test/board-crossings.test.js`); they must pass those as well.

## Clarifications

### Session 2026-12-14

- Q: One page or several, and its file name? → A: One page, `docs/CONSISTENCY.md`, with sections Reads, Guarantee and Caller.
- Q: Page title and place in the docs nav? → A: "Consistency", in "Model a system", after `twitter-translation`.
- Q: How many example files, and do they go onto the site and playground? → A: Three files, `examples/swipe-right.dsl`, `examples/swipe-right-pair-stream.dsl` and `examples/username.dsl`; docs and CLI only, not on the landing page or the playground.
- Q: Under which profiles must the models check cleanly, and what counts as clean? → A: No errors and no warnings under all four profiles; info hints and `@accept` with a stated reason are allowed.
- Q: Is the daily limit exact or may it overshoot? → A: Both are shown: the example file carries the relaxed limit, and the page shows the strict snippet and the trade-off.
- Q: How is the pair stream vs DCB tags comparison shown? → A: In sequence, each with its board generated at docs-site build, then a short comparison table.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: One new page, `docs/CONSISTENCY.md`, MUST explain in three sections, in this order: Reads (what the write side reads), Guarantee (how tags and append conditions turn that read into a guarantee) and Caller (how responses and reads reach the caller). The three models are threaded through these sections rather than given one section each.
- **FR-002**: The page title MUST be "Consistency". The page MUST be listed in `docs-site/scripts/sync-docs.mjs` `PAGES` as slug `consistency` with a description, and placed in the "Model a system" sidebar group in `docs-site/astro.config.mjs`, right after `twitter-translation`.
- **FR-003**: The page MUST use three worked models: swipe right with a mutual match recorded exactly once, username uniqueness, and a daily swipe limit checked in the same decision as the match.
- **FR-004**: The models MUST live as three files: `examples/swipe-right.dsl` (DCB tags, with the daily limit in the same decision and the `Matches` read model), `examples/swipe-right-pair-stream.dsl` (the classic pair stream version) and `examples/username.dsl`. The page MUST link to them and show the commands that validate and draw them. They are docs and CLI only: they MUST NOT be added to the site landing page, `site/examples/`, `scripts/build-site.js` or the playground presets.
- **FR-005**: Every model the page shows, including the pair stream version and the strict daily limit snippet, MUST parse and report no errors and no warnings under each of the four profiles `core`, `workshop`, `eventmodeling` and `slicerm`. Info hints, and findings accepted with `@accept` and a stated reason, are allowed. A test MUST assert this for the three example files and for every eventline block on the page.
- **FR-006**: The daily limit MUST be checked in the same decision as the match. `examples/swipe-right.dsl` MUST carry the relaxed version: the `today` query is left out of `@append`, and the `guard-outside-append` finding is accepted with a reason saying the limit may overshoot by a few swipes. The page MUST also show the strict version as a snippet, with `today` in the append condition, and state the trade-off: the strict limit is exact, but any of the swiper's other swipes appended after the read makes the write fail and retry.
- **FR-007**: The page MUST show the swipe model as a classic pair stream and then as DCB tags, in sequence, each followed by its event model board, and then a short comparison table with rows for what each reads, its boundary, its append condition, and whether it can check the daily limit in the same decision. The boards MUST be SVGs generated from the example files when the docs site is built, in light and dark, the way `sync-docs.mjs` draws the billing diagrams, and MUST NOT be committed.
- **FR-008**: The page MUST cover `@returns`, `@position`, `@awaits`, `@update(inline)` and `@update(async)`, and the rules a reader will meet: `guard-outside-append`, `lagging-guard`, `unknown-append-item`, `unknown-await`, `unrelated-await`, linking each to the rules reference.
- **FR-009**: The page MUST NOT restate the language reference; it links to the sections of `docs/LANGUAGE.md` for syntax and keeps the explanation on why each annotation is there.
- **FR-010**: `docs/EXAMPLES.md` MUST list the new example files, and `docs/ARCHITECTURE.md` MUST list the new docs page wherever it lists docs pages.
- **FR-011**: The docs MUST use one sentence per line and no em dashes.
- **FR-012**: The change MUST NOT alter `lib/`, `site/` or `scripts/build-site.js`, so `site/eventline.js` is unchanged.
- **FR-013**: The release note goes in the PR body; it is a docs and examples change with no change to the CLI or the library.

### Key Entities

- **Guide page**: a Markdown file in `docs/`, synced to the docs site.
- **Worked model**: an eventline file in `examples/` that the page quotes and links.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every eventline block on the page and each of the three new files in `examples/` passes the clean check of FR-005 under all four profiles, asserted by `npm test`.
- **SC-002**: The docs site build lists the page in the sidebar and every link on it resolves.
- **SC-003**: `site/eventline.js` is byte for byte unchanged, and no file under `site/` changes.
- **SC-004**: All existing tests pass.

## Assumptions

- The syntax is the one merged with #82 to #89 and documented in `docs/LANGUAGE.md`; no new syntax or rule is added.
- `liked(pairSwipes, targetId)` is a guard expression as the language reference already writes it.
- The docs-steward refresh of `.documentation/project.json` is deferred to #97.
