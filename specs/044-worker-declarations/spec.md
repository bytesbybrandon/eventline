# Feature Specification: Worker declarations

**Feature Directory**: `specs/044-worker-declarations`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #155 (https://github.com/bytesbybrandon/eventline/issues/155): a worker exists only inline, inside a policy rule, so a model cannot say anything about it and eventline cannot tell a typo in a worker name from a second worker. Add an optional `worker Name [{ key: value, ... }] [@annotations]` statement, parsed like `actor` and `service`, exposed as `model.workers`, listed by `eventline-axi actors`, drawn on the event model board, and checked by a duplicate-declaration parse error and the rules `worker-kind-conflict`, `worker-unused` and `worker-undeclared`."

## Reproduction on main (2026-12-16, eventline-axi 1.21.0, commit bf1437a)

The issue still reproduces.

- `worker notification-worker { concurrency: 4 }` fails to parse: `Unexpected "worker". A statement starts with system, context, actor, service, boundary, view or readmodel, ...` (line 1).
- `invoice-paid -> notification-worker -> sendReceipt(invoiceId)` parses with no finding under any profile; the worker name appears only in `policies[].rules[].worker`.
- `service Mailer { kind: worker }` plus `invoice-paid -> mailer -> send(invoiceId)` parses, and `eventline-axi actors` lists `service,Mailer,,,,,,worker,`.
- `eventline-axi actors` prints one `actors` table whose `kind` column is `actor` or `service`; services are rows of that table, not a table of their own.
- The rows of the issue's keyword table, on main:
  - `worker -> x -> cmd()`: a policy on event `worker`, worker `x`.
  - `worker { a } -> x -> cmd(a)`: a policy on event `worker`, worker `x`.
  - `worker @planned -> x -> cmd()`: a policy on event `worker`, worker `x`.
  - `worker --[g]--> [y-done]`: a policy on event `worker` with no worker, recording `y-done`.
  - `worker from [View] -> x -> cmd()` (with `view View(id) = [y-done*(id)] => { n: count(y-done*(id)) }` above it): a policy on event `worker` reading `View`, worker `x`.
  - `worker notification-worker`, `worker from -> x -> cmd()` and `worker` alone on a line followed by `foo -> x -> cmd()`: parse error `Unexpected "worker"`.
- `@accept` is read only on commands, read models, policies and boundaries (`accepted` in `lib/rules/index.js`, `carriers` in `lib/rules/profile.js`), and findings attach to commands, read models, policies, boundaries, contexts and actors (`statements` in `lib/rules/index.js`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Declare a worker and say things about it (Priority: P1)

A modeler writes `worker notification-worker { concurrency: 4, runtime: lambda } @note("sends receipts and emails")` above the policy that runs it.
The model parses, and the parsed model lists the worker with its attributes, annotations, notes, line and, inside a context, its context.

**Why this priority**: today a worker has nowhere to hold notes or operational facts, and #154 needs a statement to carry a worker's `@id`.

**Independent Test**: Parse the four forms in the issue and read `model.workers` and `parse -f json`.

**Acceptance Scenarios**:

1. **Given** `worker w`, `worker w { concurrency: 4 }`, `worker w @note("x")` and `worker w { a: 1 } @note("x")`, **When** each is parsed, **Then** `model.workers` holds one entry with `name`, `attributes`, `notes` and `line`, and `annotations` only when an annotation is written.
2. **Given** `worker w` inside `context Billing { ... }`, **When** parsed, **Then** the worker has `context: "Billing"`; outside a context it has no `context` field.
3. **Given** a model with a worker declaration, **When** `parse -f json` runs, **Then** the output has a `workers` array; **Given** a model without one, **Then** the output has no `workers` key and is byte for byte what 1.21.0 prints.
4. **Given** `worker w` written twice, **When** parsed, **Then** a parse error says `worker w is declared twice (first on line N); a worker is declared once across the model` at the second line.
5. **Given** each of the five policy rows listed under "Reproduction on main" (`worker -> x -> cmd()`, `worker { a } -> x -> cmd(a)`, `worker @planned -> x -> cmd()`, `worker --[g]--> [y-done]`, `worker from [View] -> x -> cmd()`), **When** parsed, **Then** each gives the same policy as on 1.21.0, with one test per row.
6. **Given** a policy that runs a worker nobody declares, **When** parsed and checked under `core`, **Then** nothing changes from 1.21.0.

---

### User Story 2 - Be told when a worker declaration is wrong or unused (Priority: P1)

A modeler declares workers and runs `validate`.
A name declared both as a worker and as an actor or service is an error, a declared worker no policy runs is a warning, and with `--profile eventmodeling` a policy that runs an undeclared worker, while the model declares others, is a hint.

**Why this priority**: telling a typo in a worker name from a second worker is the point of declaring workers.

**Independent Test**: Validate one model per rule and check the finding's rule, severity, line, message and subject.

**Acceptance Scenarios**:

1. **Given** `worker mailer` and `service Mailer`, **When** `validate` runs, **Then** one `worker-kind-conflict` error at the worker's line says `mailer is declared as a worker (line 1) and a service (line 2)`; the same with `actor mailer` says `an actor`.
2. **Given** `worker audit-worker` and no policy whose rule runs `audit-worker`, **When** `validate` runs, **Then** one `worker-unused` warning at the worker's line says `worker audit-worker is declared but no policy runs it`.
3. **Given** that worker with `@accept(rule="worker-unused", reason="kept for the next release")`, **When** `validate` runs, **Then** the finding is marked accepted with that reason, and no `accept-unused` is reported.
4. **Given** `worker notification-worker`, a policy `NotifyOnPayment` running `fanout-worker`, and no worker or service named `fanout-worker`, **When** `validate --profile eventmodeling` runs, **Then** one `worker-undeclared` info at the rule's line says `policy NotifyOnPayment runs fanout-worker, which is not declared`.
5. **Given** the same model under `core`, **Then** no `worker-undeclared`; **Given** a model that declares no worker, under `eventmodeling`, **Then** no `worker-undeclared`.
6. **Given** a policy that runs `mailer` and a declared `service Mailer`, **When** `validate --profile eventmodeling` runs, **Then** no `worker-undeclared` for `mailer`.
7. **Given** a declared worker that only a named policy runs, **When** `validate` runs, **Then** no `worker-unused`.
8. **Given** any finding about a worker declaration, **Then** its subject is `{ kind: 'worker', name, line, endLine }`.

---

### User Story 3 - See declared workers in the actors listing and on the board (Priority: P2)

A modeler runs `eventline-axi actors` and opens the event model board.
The listing shows each declared worker after the services, and the board draws a declared worker even when no policy runs it.

**Why this priority**: the model states the worker, so the outputs show it ("One rule" in docs/ARCHITECTURE.md).

**Independent Test**: Run `actors` and build the board for a model with one worker a policy runs and one it does not.

**Acceptance Scenarios**:

1. **Given** declared workers, **When** `eventline-axi actors` runs, **Then** a `workers` table follows the `actors` table, one row per declared worker in written order, with columns `name`, `attributes` (`key: value` pairs joined by `, `, a bare attribute as `key: true`) and `notes` (joined by `; `); under `-f json` the output is `{"actors": [...], "workers": [...]}`; **Given** no declared worker, **Then** the output is byte for byte unchanged in every format.
2. **Given** a declared worker that an unnamed policy rule runs, **When** the board is built, **Then** it has the one box `pol:<name>` it has on 1.21.0, in the same place.
3. **Given** a declared worker that no policy runs, **When** the board is built, **Then** it has a processor box `pol:<name>` in the actor lane after the last column, with no edges; the box says `worker` under its name and shows the worker's `@note` text as its tooltip notes.
4. **Given** a declared worker that only named policies run, **When** the board is built, **Then** it has no box of its own; the named policy's `policy:<Name>` box lists it, as on 1.21.0.
5. **Given** a board drawn with unused elements hidden (`showUnused: false`, which today drops only read models nothing reads), **When** the board is built, **Then** a declared worker no policy runs is hidden with the unused read models; with unused elements shown it is drawn.
   The playground's show-unused toggle is off by default, so the site hides such a worker by default, while `eventline-axi diagram eventmodel` and `render` draw it (their `showUnused` defaults to true).
   `pruneBoard` in `lib/diagram/board.js` returns early when no read model is unused, so that early return MUST also consider unused declared workers.

---

### User Story 4 - Read when to write a worker and when a worker service (Priority: P2)

A reader looks up the `worker` statement in docs/LANGUAGE.md and docs/ACTORS.md, and the three rules in docs/RULES.md.
They learn the form, the keyword rule, what the declaration changes, and when to write `service X { kind: worker }` (a deployable component of its own) or `worker X` (a processor name with facts about it).

**Why this priority**: two ways to name a worker need one sentence that says which to pick.

**Independent Test**: Read the docs pages and check each item of FR-012.

**Acceptance Scenarios**:

1. **Given** docs/LANGUAGE.md, **When** a reader looks up `worker`, **Then** the grammar and prose give the form, the keyword table and the effects.
2. **Given** docs/ACTORS.md, **When** a reader reads "Services", **Then** it says when to write `worker X` instead of `service X { kind: worker }`.
3. **Given** docs/RULES.md, **Then** it lists `worker-kind-conflict`, `worker-unused` and `worker-undeclared`, generated from the catalogue.

---

### Edge Cases

- `worker` alone, `worker` followed by `->`, `{`, `@`, `--[` or `from [`, and `worker` followed by a line break keep their 1.21.0 meaning; the keyword needs spaces or tabs on the same line, then a letter or `_`, and not `from` followed by `[`.
  So `worker` alone on a line followed by `foo -> x -> cmd()` stays the 1.21.0 parse error `Unexpected "worker"`.
- `worker from -> x -> cmd()` is a parse error on 1.21.0 and stays one: `worker from` reads as a declaration of a worker named `from`, and `->` then fails as the start of a statement.
- Duplicate declarations compare names exactly, as events do: `worker Mailer` and `worker mailer` are two workers.
- `worker-kind-conflict` compares names without regard to case, as `actorKind` does; one finding per clashing actor or service declaration, at the worker's line.
- A worker name that is also a declared service is reported by `worker-kind-conflict` and still drawn as that service on the containers, dataflow and deployment diagrams, as on 1.21.0.
- A policy's worker matches a worker declaration exactly and a service declaration without regard to case, so `-> Notification-Worker ->` under `worker notification-worker` is undeclared, and `-> mailer ->` under `service Mailer` is declared.
- `worker-undeclared` gives one finding per policy and undeclared worker name, at the first rule that runs it; a worker named by several policies gets one finding per policy.
- A worker declared inside one context matches policies in any context, as event names do.
- Attributes are kept as written and not interpreted; `id:` inside the block is an ordinary attribute.
- `@id(...)` on a worker stays in `annotations` until #154 moves it to an `id` field.
- `@hotspot` and other annotations on a worker are kept in `annotations` and not checked; only `@accept` and `@note` mean something.
- `@link(to="eventmodel", node="pol:<name>")` on a statement checks that the board draws that box; for a declared worker no policy runs, the box now exists, so the link resolves where 1.21.0 reports `link-target`.
  The box links to no other diagram, because the containers and dataflow diagrams do not draw an unused worker (links to a missing box are already dropped).
- A worker that a command names as its actor (`notification-worker -> go()`) is not matched to the worker declaration; `unknown-actor` keeps its 1.21.0 behaviour.

## Clarifications

### Session 2026-12-16

- Q: What does the workers table in `eventline-axi actors` hold, and what does `-f json` print? → A: A separate `workers{name,attributes,notes}` table after the `actors` table; `attributes` is `key: value` joined by `, `, `notes` joined by `; `. With `-f json` and a declared worker, `{"actors":[...],"workers":[...]}`; with none, the same array as today.
- Q: What does the board box of a declared worker that no policy runs say? → A: Sub-label `worker`, with the worker's `@note` text as its tooltip notes (`fullNotes`, `notes: []`; the owner confirmed the tooltip reading at spec approval); boxes of workers a policy runs are unchanged.
- Q: Does hiding unused elements hide a declared worker no policy runs? → A: Yes; it is hidden when show-unused is off and drawn when it is on.
- Q: Other calls in this spec (exact-name duplicates, rule categories, one `worker-undeclared` per policy and worker, `parse` text and summary unchanged, `@link` resolving to the new box)? → A: Accepted as written.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST read `worker Name [{ key: value, ... }] [@annotations]` as a worker declaration when `worker` is followed, on the same line, by spaces or tabs (`[ \t]+`, as `event` uses) and a letter or `_`, and not by `from` and `[`; `worker` followed by a line break keeps its 1.21.0 meaning.
  The name is read like an actor or service name; the block is split like an actor's; annotations follow the block, as on event declarations.
- **FR-002**: Each declaration MUST add `{ name, attributes, annotations?, notes, line, context? }` to `model.workers`, in written order.
  `annotations` is present only when an annotation is written; `notes` is the `@note(...)` text, as on commands; `context` is set by the enclosing context, as for other members.
- **FR-003**: A worker name declared twice MUST be a parse error at the second declaration: `worker <name> is declared twice (first on line <n>); a worker is declared once across the model`.
- **FR-004**: `Model.toJSON()` MUST include `workers`, after `services`, only when the model declares a worker.
- **FR-005**: `worker` MUST be added to `KEYWORDS` in `lib/keywords.js` with `after` matching FR-001 and `declares: 'workers'`, so `test/keywords.test.js`, editor completion, the playground highlighter and the docs grammar cover it.
  The keywords test, the playground highlighter's line-start pattern (`declarationPattern`) and the docs grammar all derive from `after`, so the same-line rule reaches them without separate edits.
  The new "Unexpected" message changes the two parse-error goldens in `test/fixtures/guarantee/parse-errors.json` that quote it; those two, and only those, MUST be regenerated with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST say why.
  The parser's "Unexpected" message MUST list `worker` with the other statement starts.
- **FR-006**: `check` MUST report `worker-kind-conflict` (error, `core`) once per worker declaration and actor or service declaration whose names match without regard to case, at the worker's line: `<worker> is declared as a worker (line <w>) and <a service|an actor> (line <s>)`.
- **FR-007**: `check` MUST report `worker-unused` (warn, `core`) for each declared worker that no rule of any policy, named or not, names as its worker, at the declaration's line: `worker <name> is declared but no policy runs it`.
- **FR-008**: Under `eventmodeling` (and so `workshop` and `slicerm`), when the model declares at least one worker, `check` MUST report `worker-undeclared` (info) for each policy and worker name that matches no worker declaration exactly and no service declaration without regard to case, at the first such rule's line: `policy <who> runs <worker>, which is not declared`, where `<who>` is what `policyWho` in `lib/rules/core.js` gives.
- **FR-009**: Worker declarations MUST be statements for findings (subject `{ kind: 'worker', name, line, endLine }`, `endLine` equal to `line`), and `@accept(rule=..., reason=...)` on a worker MUST mark its findings accepted and be checked by `accept-invalid` and `accept-unused`, as on commands.
  Workers join only the `@accept` handling: the marks in `accepted()` in `lib/rules/index.js` and the statements `acceptIssues` checks.
  They MUST NOT join `carriers()` in `lib/rules/profile.js`, which also feeds the `@hotspot` rules, so `@hotspot` on a worker stays unchecked.
- **FR-010**: The three rules MUST be listed in `lib/rules/catalogue.js` with a title, why, fix and bad and good example: `worker-kind-conflict` and `worker-unused` in `core` after `service-kind`, categories `references` and `hints` respectively; `worker-undeclared` in `eventmodeling` after `event-declared-unused`, category `references`.
  `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`.
- **FR-011**: `eventline-axi actors` MUST print a `workers` table after the `actors` table when the model declares a worker, one row per worker in written order, and print exactly what 1.21.0 prints in every format when none is declared, with columns `name`, `attributes` and `notes` as in User Story 3; under `-f json` it MUST print `{"actors": [...], "workers": [...]}` when a worker is declared and today's array otherwise.
- **FR-012**: The board MUST draw a declared worker that no policy runs as a processor box `pol:<name>` in the actor lane, each in its own column after the last column, in written order, with no edges; a declared worker that a policy runs MUST keep its 1.21.0 box, and a worker run only by named policies MUST get no box of its own.
  The `worker` label is the box's sub-label; the `@note` text goes in the box's `fullNotes` (the tooltip) with `notes: []`, as processor and read model boxes carry their notes (`lib/diagram/svg.js`), and the box's `ranges` are the declaration's lines, so selecting the box highlights the declaration.
  The unused worker's box MUST say `worker` under its name and show its `@note` text as its tooltip notes, and MUST be dropped with unused read models when `showUnused` is false.
- **FR-013**: docs/LANGUAGE.md MUST describe the statement (form, keyword table, model fields, effects) in prose and grammar; docs/ACTORS.md "Services" MUST say when to write `worker X` and when `service X { kind: worker }`; EVENTLINE-AXI.md MUST describe the actors output for workers.
  docs/LANGUAGE.md "Notes and annotations" MUST list `@note` on a worker, and "Accepting a finding, and open questions" MUST list a worker declaration as a place `@accept` is read.
  The docs-steward refresh of `.documentation/project.json` is deferred to #97.
  Docs use one sentence per line and no em dashes.
- **FR-014**: For every model without a worker declaration, parse output, JSON, findings, the board and every other diagram MUST be unchanged, and the guarantee goldens MUST NOT change, except the two parse-error goldens FR-005 names.
  `parse -f json` for every file in `examples/` MUST be byte for byte unchanged.
- **FR-015**: The parser, check and board changes MUST stay linear in model size (P0, PERFORMANCE-STANDARDS.md); the PR carries `node scripts/bench.js` tables from before and after, and `site/eventline.js` stays within the 60,000-byte gzip budget.
  Because `lib/` changes, `node scripts/build-site.js` MUST be run and the rebuilt site committed.

### Key Entities

- **Worker declaration**: `{ name, attributes, annotations?, notes, line, context? }` in `model.workers`.
- **Policy worker**: `policy.rules[].worker`, the name a policy rule runs; matched to a worker declaration exactly and to a service declaration without regard to case.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance criterion of #155 has at least one test in `test/`.
  Tests of new behaviour (the statement, the three checks, the workers table, the board box) fail on main and pass on the branch; regression tests of behaviour that must not change (the keyword-table policy rows, unchanged example JSON, the gzip budget) pass on both.
- **SC-002**: `parse -f json`, `validate` under every profile and the board for every file in `examples/` are identical to main, and the guarantee goldens do not change except the two parse-error goldens FR-005 names.
- **SC-003**: `npm test` passes; `site/eventline.js` is at most 60,000 bytes gzip.
- **SC-004**: `node scripts/bench.js` before and after shows no parse, check or board regression beyond run-to-run noise.

## Assumptions

- `eventline-axi parse` text output (counts and tables) and the model summary stay unchanged; the issue names only the JSON output and `actors`.
  A workers count and table there can follow.
- Unused declared workers are not drawn on the containers, dataflow or deployment diagrams (out of scope in the issue), nor on the context diagram, which draws no workers today.
- `eventline-axi deps <file> <worker>` for a declared worker no policy runs prints `kind: unknown` with empty lists, as it does on 1.21.0 for any name nothing uses; `deps` keeps reading workers from policy rules only.
- No example gains a worker declaration, so every example's output stays the same.
- The release note names the statement and the three rules; the version is set at merge.

## Overlap with other open work

- #154 (stable ids) adds `@id` to workers and annotations to actors and services, touching `parseActor`, `parseService`, `lib/rules/index.js` and the catalogue.
  Either can merge first; the second rebases.
  If this merges first, #154 moves a worker's `@id` from `annotations` to `id`; if #154 merges first, this feature takes `@id` out of a worker's annotations with #154's helper.
  @id on workers is left to #154.
- #156 (kernel package, 1.23) lists `worker` among the element kinds findings use for `subject.kind`; this feature's subject kind `worker` matches it, and it shares no code with this feature.
