# Feature Specification: Bundle sizes reported by CI, with fixed limits

**Feature Directory**: `specs/065-bundle-size-report`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "it feels like we are babysitting the bundle size on every new feature." The owner approved changing the process to: sizes reported by CI on every pull request, and fixed limits that need the owner's OK only when crossed.

## Why it is babysitting today

Each cause below was checked on `main` at 6d1573f.

1. Every pull request that changes a bundle hand-edits its size row in the audit table of `products/eventline/PERFORMANCE-STANDARDS.md`, which is a doc change that needs a docs-steward approval and conflicts whenever two such pull requests land.
2. Limits were lowered to "measured plus rounding" after removals: `site/diagrams.js` has a 5,000-byte gzip limit and uses 4,884, so the next diagram feature crosses it.
3. `PERFORMANCE-STANDARDS.md` says `site/eventline.js` "may only grow when `lib/` gains a feature", and red flag 4 treats "a bundle that grows with no feature" as a review failure, so performance work that adds 100 bytes has needed an owner-approved exception.
4. The same numbers are written in four places that must agree: the three assertions in `products/eventline/test/site.test.js`, the Bundle budget section of `PERFORMANCE-STANDARDS.md`, two sentences of `products/eventline/docs/ARCHITECTURE.md`, and Principle IV of `specs/constitution.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A feature pull request touches no size numbers (Priority: P1)

A contributor adds a feature that grows `site/eventline.js` by 600 bytes gzip, still under its limit.
They change code, rebuild the site and open the pull request; they edit no size row, no test number and no doc number.

**Why this priority**: this is the babysitting the owner wants gone.

**Independent Test**: Change a bundle by a few hundred bytes under its limit and run `npm test`; nothing but the bundle itself changes.

**Acceptance Scenarios**:

1. **Given** a bundle that grows and stays under its limit, **When** `npm test` runs, **Then** it passes with no edit to a test, a doc or the limits file.
2. **Given** that pull request, **When** CI runs, **Then** it passes.

---

### User Story 2 - Reviewers see every size and its change on the pull request (Priority: P1)

The owner opens a pull request and sees, for each of the three bundles, its gzip size, its limit and its change against `main`, without running anything.

**Why this priority**: the report replaces the hand-written rows, so the information must still reach the reviewer.

**Independent Test**: Open a pull request and read the CI job summary and the size comment.

**Acceptance Scenarios**:

1. **Given** any pull request, **When** CI runs, **Then** the job summary holds one table with a row per bundle: file, gzip bytes, limit, change against `main` in bytes, and whether it is within its limit.
2. **Given** a pull request from a branch of this repository, **When** CI runs again after a new push, **Then** the pull request has exactly one size comment, updated to the latest numbers, never a second one.
3. **Given** a pull request from a fork, **When** CI runs, **Then** the job summary still has the table and the missing comment does not fail CI.
4. **Given** a bundle that is not on `main` yet, **When** CI runs, **Then** its change reads "new" instead of a number.

---

### User Story 3 - Crossing a limit stops the pull request and says why (Priority: P1)

A change pushes `site/diagrams.js` over its limit.
CI fails with a message that names the file, its size, its limit, the limits file, and that raising the limit needs the owner's OK.

**Why this priority**: the limit is the one thing that still needs the owner, so crossing it must be impossible to miss.

**Independent Test**: Lower one limit below the measured size locally, run `npm test` and the report, then restore it.

**Acceptance Scenarios**:

1. **Given** a bundle over its limit, **When** `npm test` runs, **Then** it fails with a message naming the bundle, its gzip size, its limit and the limits file.
2. **Given** a bundle over its limit, **When** the CI size report runs, **Then** the table marks that row as over and the job fails with the same message, after the table and comment are written.
3. **Given** every bundle within its limit, **When** the report runs, **Then** it exits successfully whatever the change against `main` is, growth included.

---

### Edge Cases

- A bundle exactly at its limit is within it.
- A bundle that shrinks shows a negative change.
- A push to `main` (not a pull request) still runs the report and still fails over a limit; its change column compares with the commit before.
- A bundle listed in the limits file that is missing from `site/` fails the report and the test, since a limit with no file is a mistake.

## Clarifications

### Session 2026-12-24

- Q: Which limits do the three bundles get? → A: `site/eventline.js` 62,500, `site/diagrams.js` 8,000, `site/format.js` 4,000 gzip bytes, fixed limits with deliberate room (FR-002).
- Q: May Principle IV of the constitution drop its numbers and its Sync Impact chain of earlier versions? → A: Yes, as amendment 1.6.0; the git log holds the history.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: eventline MUST have one limits file, `products/eventline/bundle-limits.json`, mapping each browser bundle (`site/eventline.js`, `site/diagrams.js`, `site/format.js`) to its gzip limit in bytes. No other file may state a bundle's limit or its current size as a number.
- **FR-002**: The limits are: `site/eventline.js` 62,500 (unchanged; 52,022 used, 10,478 bytes of room), `site/diagrams.js` 8,000 (raised from 5,000; 4,884 used, 3,116 bytes of room), `site/format.js` 4,000 (unchanged; 2,254 used, 1,746 bytes of room). Reasoning: one removed system diagram cost 1,032 bytes and two cost 1,617, so 8,000 leaves `site/diagrams.js` room for about two new diagram kinds, near the 8,500 it had when it held five system builders; `site/format.js` grows only with new statement forms and already has 44% room; `site/eventline.js` keeps the owner's 62,500.
- **FR-003**: `npm test` MUST fail when a bundle's gzip size is over its limit, reading the limits from the limits file, with a message that names the bundle, its size, its limit and the limits file and says that raising a limit needs the owner's OK. Size is the length of `zlib.gzipSync` of the whole committed file, as today.
- **FR-004**: CI MUST run a size report on every pull request and every push to `main` that writes a table to the job summary with, per bundle: file, gzip bytes, limit, change in bytes against the pull request's base branch (or the previous commit on a push), and a within or over mark. It also prints the table to the log.
- **FR-005**: The report MUST fail the CI run only when a bundle is over its limit or a listed bundle is missing; growth under a limit MUST pass. The table MUST be written before it fails.
- **FR-006**: On a pull request from a branch of this repository, CI MUST keep one size comment on the pull request with the same table, editing the existing comment on each run instead of adding one. It MUST use only the token GitHub gives the workflow, with no new secret, and a failure to comment, including on a fork's pull request, MUST NOT fail CI.
- **FR-007**: The test and the report MUST read limits and measure sizes through the same code, so they cannot disagree.
- **FR-008**: `products/eventline/PERFORMANCE-STANDARDS.md` MUST drop the three Bundle rows of its audit table and every bundle number in its Bundle budget section, point to the limits file and the CI report instead, and state the rule as: crossing a limit, or raising one, needs the owner's OK. The "grows only with a feature" rule and red flag 4 go. The parse, board, check, edit loop, flows, format, CLI, CI and per-function rows stay as they are. No dated history is added.
- **FR-009**: `products/eventline/docs/ARCHITECTURE.md` and `specs/constitution.md` MUST state no bundle numbers and point to the limits file instead; the constitution's Principle IV is amended to say so (1.5.0 to 1.6.0).
- **FR-010**: Docs MUST stay one sentence per line with no em dashes, and go through docs-steward in maintain mode.
- **FR-011**: archline's size checks (`products/archline/`) MUST NOT change; this spec only reports how archline records its sizes.

### Key Entities

- **Limits file**: a JSON object from bundle path (relative to `products/eventline/`) to its gzip limit in bytes.
- **Size row**: `{ file, gzip, limit, base }`, where `base` is the size on the comparison commit or absent when the file is new there.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After this change, `git grep` finds no bundle size or limit number for the three bundles outside the limits file, the spec folders and dated records.
- **SC-002**: The pull request of this spec shows the size table in its CI job summary and in one pull request comment, which a second push updates instead of duplicating.
- **SC-003**: Lowering one limit below its measured size makes `npm test` and the report fail locally with the FR-003 message; restoring it makes both pass.
- **SC-004**: `npm test` from the root passes, with the same test count as `main` give or take the tests this change adds or merges.

## Assumptions

- The bundles are committed files, so the report measures them as committed and needs no build; the site tests already fail when a committed bundle is stale.
- The change against `main` compares with the pull request's base branch as it is when CI runs, which is what a reviewer wants to know before merging.
- The comment job runs the pull request's own code with a token that may write pull request comments; this is the same trust the repository already gives its own branches, and fork pull requests get a read-only token and skip the comment.
- `node scripts/bench.js` keeps printing the bundle sizes for local use; it never fails and states no limit.

## How archline records its sizes (read only, not changed)

- `products/archline/app/scripts/check-route-weights.mjs` runs after `vite build` (`npm run build` in `products/archline/app`) and sums the gzip size (level 9) of the JavaScript each route loads.
- Its ceilings are constants in that script: 200 kB for a public page (`/`, `/docs/<slug>`) and 285 kB for `/app`; it prints each route's size to the build log and fails over a ceiling, with no change against `main` and no job summary.
- `products/archline/app/docs/design-gaps.md` records one hand-written figure (`/app` loads 259.6 kB), and archline's spec 010 SC-007 asks for the figure in each pull request.
