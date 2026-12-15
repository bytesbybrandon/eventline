# Feature Specification: A consistency guide with swipe right, username uniqueness and a daily limit

**Feature Directory**: `specs/026-consistency-guide`

**Created**: 2026-12-14

**Status**: Draft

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

1. **Given** the pair stream model, **When** it is validated, **Then** it checks cleanly and its boundary is `in Pair(pairId)` (or the name chosen in planning).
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
- The daily limit guard is outside the append condition in the language reference's version, which allows a small overshoot; the guide must state which behavior its model has (see FR-006).
- New files in `examples/` are picked up by every test that reads the folder (`test/parser.test.js`, `test/diagram.test.js`, `test/board-crossings.test.js`); they must pass those as well.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new docs page MUST explain, in this order or an order planning justifies: what the write side reads, how tags and append conditions turn that read into a guarantee, and how responses and reads reach the caller. [NEEDS CLARIFICATION: one page or several, and its file name]
- **FR-002**: The page MUST be listed in `docs-site/scripts/sync-docs.mjs` `PAGES` with a description, and placed in the sidebar in `docs-site/astro.config.mjs`. [NEEDS CLARIFICATION: page title and sidebar group]
- **FR-003**: The page MUST use three worked models: swipe right with a mutual match recorded exactly once, username uniqueness, and a daily swipe limit checked in the same decision as the match.
- **FR-004**: The models MUST live as files in `examples/`, and the page MUST link to them and show the commands that validate and draw them. [NEEDS CLARIFICATION: how many files, and whether they also go onto the site landing page and playground presets]
- **FR-005**: Every model the page shows, including the pair stream version, MUST parse with no errors and check cleanly, and a test MUST assert it. [NEEDS CLARIFICATION: which profiles, and whether info hints and `@accept`ed findings count as clean]
- **FR-006**: The daily limit MUST be checked in the same decision as the match. [NEEDS CLARIFICATION: whether the limit is exact (its query is in the append condition) or may overshoot by a few swipes under concurrency (accepted with `@accept`)]
- **FR-007**: The page MUST show the swipe model as a classic pair stream and as DCB tags, and state what each reads, its boundary, its append condition, and what the pair stream cannot check. [NEEDS CLARIFICATION: in sequence or side by side, and whether boards are shown as images]
- **FR-008**: The page MUST cover `@returns`, `@position`, `@awaits`, `@update(inline)` and `@update(async)`, and the rules a reader will meet: `guard-outside-append`, `lagging-guard`, `unknown-append-item`, `unknown-await`, `unrelated-await`, linking each to the rules reference.
- **FR-009**: The page MUST NOT restate the language reference; it links to the sections of `docs/LANGUAGE.md` for syntax and keeps the explanation on why each annotation is there.
- **FR-010**: `docs/EXAMPLES.md` MUST list the new example files, and `docs/ARCHITECTURE.md` MUST list the new docs page wherever it lists docs pages.
- **FR-011**: The docs MUST use one sentence per line and no em dashes.
- **FR-012**: The change MUST NOT alter `lib/`, so `site/eventline.js` does not grow; if examples are added to the site, `node scripts/build-site.js` MUST be run and the site tests updated in the same change.
- **FR-013**: The release note goes in the PR body; it is a docs and examples change with no change to the CLI or the library.

### Key Entities

- **Guide page**: a Markdown file in `docs/`, synced to the docs site.
- **Worked model**: an eventline file in `examples/` that the page quotes and links.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every eventline block on the page and every new file in `examples/` passes the clean check of FR-005, asserted by `npm test`.
- **SC-002**: The docs site build lists the page in the sidebar and every link on it resolves.
- **SC-003**: `site/eventline.js` is byte for byte unchanged.
- **SC-004**: All existing tests pass.

## Assumptions

- The syntax is the one merged with #82 to #89 and documented in `docs/LANGUAGE.md`; no new syntax or rule is added.
- `liked(pairSwipes, targetId)` is a guard expression as the language reference already writes it.
- The docs-steward refresh of `.documentation/project.json` is deferred to #97.
