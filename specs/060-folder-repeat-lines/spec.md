# Feature Specification: Name both files and lines for repeated workers, events and flows in a folder model

**Feature Directory**: `specs/060-folder-repeat-lines`

**Created**: 2026-12-21

**Status**: Approved

**Input**: User description: "Issue #214 (https://github.com/bytesbybrandon/eventline/issues/214): In a folder model, a few repeated-declaration errors report the line number of the joined text, not the file and line where each declaration is written. #51 fixed this for read models, boundaries and named policies; these still report joined lines: a worker declared in two files; an event declared in two files; a flow declared in two files; a named policy whose name clashes with a command. Change: report each of these the way #51 reports a repeated read model: name both files and the line in each. Acceptance: a test per case, with the two declarations in different files of one folder, checks both file names and lines in the message. The single-file messages are unchanged."

**Scope note**: a folder model is every `*.dsl` file in one folder, joined and parsed as one text (`lib/folder.js`).
Each file is first parsed alone, so an error inside one file already names that file and its own line.
A repeat that spans two files only shows up when the joined text is parsed, and today only the #51 repeats map the joined line numbers back to files.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find both declarations of a repeated worker, event or flow (Priority: P1)

A modeler splits a model over several files in one folder and declares the same worker, event or flow in two of them.
Today `eventline-axi validate <folder>` reports `worker mailer is declared twice (first on line 1); a worker is declared once across the model (line 4)`: no file is named, and line 4 is a line of the joined text that may not exist in any file.
After this change the message names the file and line of the second declaration and the file and line of the first, as #51 does for a repeated read model: `b.dsl: worker mailer is declared twice (first in a.dsl on line 1); a worker is declared once across the model (line 3)`.

**Why this priority**: this is the whole issue; the modeler cannot find the declarations from today's message.

**Independent Test**: validate a two-file folder for each case and read the message.

**Acceptance Scenarios**:

1. **Given** a folder whose `a.dsl` declares `worker mailer` on line 1 and whose `b.dsl` declares `worker mailer` on line 3, **When** validated, **Then** the error is `b.dsl: worker mailer is declared twice (first in a.dsl on line 1); a worker is declared once across the model (line 3)`.
2. **Given** the same layout with `event order-placed { id }` in both files, **When** validated, **Then** the error is `b.dsl: event order-placed is declared twice (first in a.dsl on line 1); an event is declared once across the model (line 3)`.
3. **Given** a folder whose `a.dsl` declares `flow buy { place }` on line 6 and whose `b.dsl` declares `flow buy { place }` on line 3, **When** validated, **Then** the error is `b.dsl: flow buy is declared twice (first in a.dsl on line 6); a flow name is unique across the model (line 3)`.

---

### User Story 2 - Find the command a named policy clashes with (Priority: P1)

A modeler names a policy in one file with the name of a command written in another file.
Today the message is `Policy "charge" has the same name as a command on line 3; give the policy another name (line 7)`, with both lines counted in the joined text and no file named.
After this change it is `b.dsl: Policy "charge" has the same name as a command in a.dsl on line 3; give the policy another name (line 3)`.

**Why this priority**: the issue lists it with the other three.

**Independent Test**: validate a two-file folder with a command, read model or event in one file and a policy of the same name in the other.

**Acceptance Scenarios**:

1. **Given** `a.dsl` with the command `charge` on line 3 and `b.dsl` with `policy charge = ...` on line 3, **When** validated, **Then** the error is `b.dsl: Policy "charge" has the same name as a command in a.dsl on line 3; give the policy another name (line 3)`.
2. **Given** `a.dsl` with `readmodel Totals(id) = ...` on line 1 and `b.dsl` with `policy Totals = ...` on line 3, **When** validated, **Then** the error is `b.dsl: Policy "Totals" has the same name as a read model in a.dsl on line 1; give the policy another name (line 3)` (Q1).
3. **Given** `a.dsl` with `event order-placed { id }` on line 1 and `b.dsl` with `policy order-placed = ...` on line 3, **When** validated, **Then** the error is `b.dsl: Policy "order-placed" has the same name as an event declared in a.dsl on line 1; give the policy another name (line 3)` (Q1).
4. **Given** `a.dsl` whose command records `order-placed` on its branch on line 4, with no `event order-placed` declaration, and `b.dsl` with `policy order-placed = ...` on line 3, **When** validated, **Then** the error is `b.dsl: Policy "order-placed" has the same name as an event in a.dsl on line 4; give the policy another name (line 3)` (Q1).
   The line is the one the single-file message already shows: the parser's `eventLine`, which prefers the line that records the event over a line that reads it; its order and the single-file text do not change.

---

### User Story 3 - Keep single-file messages as they are (Priority: P1)

A model in one file that repeats a worker, event or flow, or names a policy like a command, gets exactly the message it gets today.

**Why this priority**: the issue's acceptance requires it.

**Independent Test**: parse each case as one file and compare the message with main.

**Acceptance Scenarios**:

1. **Given** each repeat of User Stories 1 and 2 written in one file, **When** parsed or validated, **Then** the message is the same text as on main, character for character.
   A repeated worker, event or flow reads `... (first on line N); ...`; a policy-name clash reads `... as a command on line N; ...` (or `a read model`, `an event declared`, `an event`) with no `(first on line N)`.
   These existing single-file pins stay unchanged: `test/workers.test.js:53`, `test/flows.test.js:42`, `test/parser.test.js:266-270`, `test/always.test.js:155`, and the two entries of `test/fixtures/guarantee/parse-errors.json` at its lines 24 (policy and command) and 29 (event declared twice).

---

### Edge Cases

- Both declarations in the same file of a folder: that file's own parse reports it as `a.dsl: <single-file message>` with lines in that file, as a read model repeated in one file of a folder is reported today; the joined parse is not reached.
- The repeat in the third or later file of a folder: lines are counted within each file, not across the files before it.
- A file that ends without a line break, or with several: the folder already prepares each part so the mapping holds; this change reuses that mapping.
- The playground and `lib/index.js` never see a folder, so their messages do not change.
- An error inside one file (parsed alone) already names that file; this change does not touch that path.

## Clarifications

### Session 2026-12-21

- Q1: Does the mapping also apply when a named policy clashes with a read model or an event in another file? → A: Yes, every clash kind of that message (command, read model, declared event, recorded event) names both files and lines.
- Q2: Which version level? → A: Patch, set at merge; the release note goes in the PR body.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In a folder model, the errors for a worker, an event or a flow declared twice MUST name the file and line of the second declaration and the file and line of the first, in the #51 form: `<file>: <message with "(first in <file> on line <n>)"> (line <n>)`.
- **FR-002**: In a folder model, the error for a named policy whose name is a command's, a read model's or an event's MUST name the policy's file and line and the other element's file and line: `<file>: Policy "<name>" has the same name as <a command | a read model | an event declared | an event> in <file> on line <n>; give the policy another name (line <n>)` (Q1).
- **FR-003**: The single-file text of every message in FR-001 and FR-002 MUST stay the same as on main, in the library, `validate` and the playground.
- **FR-004**: A test per case, seven in all (worker, event, flow, and four policy clashes: a command, a read model, a declared event and an event that is only recorded) MUST put the two declarations in different files of one folder and check both file names and both lines in the message.
- **FR-005**: The parser MUST carry the first declaration's line (`err.first`) on these errors, as it already does for the #51 repeats; for a policy clash that is the clashing element's line.
  `lib/folder.js` changes in one place: its rewrite of the joined error, which today replaces only ` (first on line N)`, MUST replace ` on line ${err.first}` with ` in ${file} on line ${n}`.
  That still yields the #51 form `(first in a.dsl on line 1)` and also covers `a command in a.dsl on line 3`; there is no second mapping path.
  The `shortcut:` comment above `joined()` in `lib/folder.js`, which names this gap, MUST be removed.
- **FR-005a**: `repeats()` in `lib/parser.js` is a P0 function with a cyclomatic complexity target of 8; carrying the clash line through it MUST keep its complexity within 8, and the plan states how.
- **FR-006**: `site/eventline.js` stays under its gzip budget, and the parser change, in P0 functions, is benched against main.

### Key Entities

- **ParseError**: the existing error with a message, its line and, for a repeat, the first declaration's line; no new entity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For each of the four cases, `eventline-axi validate` on a two-file folder prints both file names and the line in each file.
- **SC-002**: Every existing test and guarantee golden passes unchanged.
- **SC-003**: Parse bench cells stay within 5% of main.

## Assumptions

- "The way #51 reports a repeated read model" means the existing folder form `b.dsl: ... (first in a.dsl on line 1) ... (line 3)`, which `test/context-names.test.js` pins.
- No docs change: `docs/LANGUAGE.md` describes folder models but does not quote these messages.
