# Feature Specification: Optional stable ids with @id(...) on every element

**Feature Directory**: `specs/043-stable-ids`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #154 (https://github.com/bytesbybrandon/eventline/issues/154): let an element state a stable id with `@id(x)`, so a tool can key its data by an id that survives a rename. One syntax for every element: commands, read models, boundaries, policies (event, timer and read-model starts), event declarations, actors, services, contexts and, with #155, workers. The id is lowercase kebab case, at most 64 characters, unique across the model and optional. It moves out of `annotations` into an `id` field that is present only when written. Checks: malformed id, `@id` twice on one block and `@id` on an emission or fact are parse errors; `duplicate-id` and `id-conflict` are core errors; `id-coverage` is eventmodeling info."

## Reproduction on main (2026-12-16, commit 4e47413 merged with origin/main)

The issue's notes from the code still hold.

- `@id(x)` after a command, a read model, a boundary, an event-triggered or timer policy (`every 5 minutes @id(t) -> w -> go()`) and an event declaration with fields parses, and the value sits in `annotations.id` as `{ "_": ["x"] }`, with no check of its form.
- `from [V] @id(x) -> w -> go()` is a parse error (`Policy from read models needs a rule such as -> worker -> command()`): the read-model start takes no annotations.
- `event name @id(x)` is a parse error: a bare declaration accepts only `@tags` after its name.
- `actor Name { ... } @id(x)`, `service Name @id(x)` and `context Name @id(x) { ... }` are parse errors.
- `system S @id(s) { ... }` and `scenario "x" @id(s) { ... }` are parse errors, and stay so.
- The mixed policy `x-happened @id(p) from [V] -> w -> go()` already parses with the id on the policy; `x-happened from [V] @id(p) -> ...` is a parse error.
- A command written in two blocks is two entries in `commands`, and an actor or service written twice under one name, matched without regard to case, is two entries in `actors` or `services`.
- A boundary written twice is two entries in `boundaries`, each with its own `annotations`.
- A context written twice (`context A { }` twice) is two entries in `contexts`, and a read model written twice (`view V(x) = ...` twice) is two entries in `views`; neither gets a finding.
- A named policy written twice is a parse error, and an event declared twice is a parse error.
- No file in `examples/`, `site/examples/` or `docs/` writes `@id`.
- `site/eventline.js` is 56,004 bytes gzipped, so 3,996 bytes remain under the 60,000-byte budget, which #155 also spends from.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Give an element a stable id (Priority: P1)

A modeler writes `@id(pay-invoice)` on a command, and the same form on a read model, boundary, policy, event declaration, actor, service or context.
A tool reading `parse -f json` finds the id in that element's `id` field and keeps its data keyed by it when the element is renamed.

**Why this priority**: it is the feature; without it a rename looks like a delete and an add to every tool built on eventline.

**Independent Test**: Parse the issue's example and read the `id` of each element from the JSON output.

**Acceptance Scenarios**:

1. **Given** the issue's example model, with its `worker` line left out until #155 lands, **When** it is parsed, **Then** it parses, and each element shows its id: `contexts[].id` `billing`, `boundaries[].id` `invoice`, `commands[].id` `pay-invoice`, `actors[].id` `customer`, `services[].id` `stripe`, `events[].declared.id` `invoice-paid`, `views[].id` `open-invoices`, and `policies[].id` `notify-on-payment` and `chase-open-invoices`; with #155 the worker has `notifier`.
2. **Given** an element with `@id(x)`, **When** it is parsed, **Then** `annotations` holds no `id` key, and an `annotations` object left empty by that is treated as the parser treats any statement with no annotations.
3. **Given** an actor or service with `@note("x")` after its block, or a context with `@note("x")` before its `{`, **When** it is parsed, **Then** the element has `annotations` holding the note.
4. **Given** an actor, service or context with an `id:` attribute or `id:` line, **When** it is parsed, **Then** it stays in `attributes` or `attrs` and the element has no `id` field.
5. **Given** a model with no `@id`, **When** it is parsed, **Then** no element has an `id` key, and actors, services and contexts have no `annotations` key.
6. **Given** a bare event declaration `event invoice-paid @id(invoice-paid)`, **When** it is parsed, **Then** it is accepted and the id appears on `events[].declared.id`.
7. **Given** `from [OpenInvoices] @id(chase) -> w -> go()`, **When** it is parsed, **Then** the policy has `id` `chase`, and other annotations written there, such as `@note("x")`, are kept as on any policy.

---

### User Story 2 - Be stopped when an id cannot be an id (Priority: P1)

A modeler writes `@id(Pay Invoice)`, writes `@id` twice on one block, or writes `@id` on an event where it is recorded or read.
The parse stops with a message that says what an id looks like or where an event's id goes.

**Why this priority**: an id a tool cannot rely on is worse than none, and these mistakes have one fix.

**Independent Test**: Parse each malformed form and compare the error message and line.

**Acceptance Scenarios**:

1. **Given** `@id(Pay Invoice)`, `@id("Pay Invoice")`, `@id(1st)`, `@id(pay_invoice)`, an id of 65 characters, `@id(a, b)`, `@id(key=a)`, `@id<a>`, `@id()` or a bare `@id`, **When** it is parsed, **Then** it is a parse error at the element's line with the message of FR-005 for that form.
2. **Given** `@id(a) @id(a)` or `@id(a) @id(b)` on one block, **When** it is parsed, **Then** it is a parse error saying `@id is written more than once`.
3. **Given** `@id` on a recording in a command branch, a policy rule or an `always` edge, on an event in a read model's source list, on an event in a scenario's `given` or `then` step, or on a fact in `on [...]` or `from [...]`, **When** it is parsed, **Then** it is a parse error with the message of FR-007 for that position.
4. **Given** `@id("pay-invoice")` with quotes, **When** it is parsed, **Then** it is accepted as `pay-invoice`, because the parser reads quoted and unquoted annotation values alike.

---

### User Story 3 - Be told when ids collide or disagree (Priority: P1)

A modeler gives two elements the same id, or writes one command in two blocks with two different ids, and runs `validate`.
An error names both elements and their lines.

**Why this priority**: a tool given an ambiguous id cannot tell which element it means, and an element with two ids has no stable key.

**Independent Test**: Validate a model where a command and a policy share an id, and one where two blocks of one command disagree.

**Acceptance Scenarios**:

1. **Given** a command and a policy that both write `@id(pay-invoice)` (fixture F1), **When** `validate` runs, **Then** one `duplicate-id` error says `id pay-invoice is used by command payInvoice (line 1) and policy PayLater (line 3)` at line 3.
2. **Given** two blocks of one command in the same context, or both outside any context, that each write `@id(pay-invoice)` (fixture F2), **When** `validate` runs, **Then** no `duplicate-id` or `id-conflict` finding.
3. **Given** two blocks of one command that write `@id(pay-invoice)` and `@id(pay)` (fixture F3), **When** `validate` runs, **Then** one `id-conflict` error says `command payInvoice has two ids: pay-invoice (line 1) and pay (line 3)` at line 3.
4. **Given** one block of a command that writes `@id(pay-invoice)` and another block that writes none (fixture F4), **When** `validate` runs, **Then** no `duplicate-id` or `id-conflict` finding, and only the block that writes it has an `id` in the parse output.
5. **Given** `payInvoice` in context Billing with `@id(pay)` and `payInvoice` in context Refunds with `@id(pay)` (fixture F5), **When** `validate` runs, **Then** one `duplicate-id` error, because they are two commands.
6. **Given** an actor declared as `actor Customer @id(c)` and `actor customer @id(d)` (fixture F6), **When** `validate` runs, **Then** one `id-conflict` error, because they are one actor.
7. **Given** a model with a shared id, **When** it is drawn, **Then** it draws as it does without the ids, because these are check findings and not parse errors.

---

### User Story 4 - See which elements still lack an id (Priority: P3)

A modeler adopting ids runs `validate --profile eventmodeling` on a model where some commands have ids and others do not.
An info finding counts the commands without one and names the first.

**Why this priority**: it helps finish a migration to ids, and it never blocks anything.

**Independent Test**: Validate a model with ids on 2 of 5 commands under `eventmodeling` and under `core`.

**Acceptance Scenarios**:

1. **Given** 5 commands of which 2 have ids (fixture F7), **When** `validate --profile eventmodeling` runs, **Then** one `id-coverage` info says `3 of 5 commands have no id, starting with command cancel (line 3)` at that line, the first command without one.
2. **Given** the same model, **When** `validate` runs under `core`, **Then** no `id-coverage` finding; under `workshop` it gives the same info.
3. **Given** a model with no ids at all, such as every file in `examples/`, **When** `validate --profile eventmodeling` or `--profile slicerm` runs, **Then** no `id-coverage` finding.
4. **Given** a kind where every element has an id, or none does, **When** `validate --profile eventmodeling` runs, **Then** no `id-coverage` finding for that kind.
5. **Given** 5 commands of which 4 have ids, **When** `validate --profile eventmodeling` runs, **Then** the message reads `1 of 5 commands has no id, starting with ...`.

---

### User Story 5 - Read how ids work (Priority: P2)

A reader opens docs/LANGUAGE.md to learn where `@id` goes, what an id looks like, what counts as one element and how an id differs from a diagram box id.

**Why this priority**: ids are only stable if writers know never to change or reuse them.

**Independent Test**: Read the new section and check each statement against the requirements.

**Acceptance Scenarios**:

1. **Given** docs/LANGUAGE.md, **When** a reader looks up `@id`, **Then** it gives the placement table, the id form, uniqueness across the model, the stability rule, what counts as one element and that ids are not box ids.
2. **Given** docs/RULES.md, **When** it is regenerated, **Then** it lists `duplicate-id`, `id-conflict` and `id-coverage`.

---

### Edge Cases

- Annotations follow the header, so `@id` goes after a command's `in Boundary(...)`, after a read model's `=> { shape }`, after a boundary's `(params)`, after an event declaration's `{ fields }` or bare name, after an actor's or service's optional `{ attrs }`, after a policy's trigger (event with optional payload, or timer), and after a read-model start's `from [...]` list; a context's annotations go between its name and `{`.
- The mixed policy `event from [V] -> ...` takes its annotations after the trigger, before `from`, as today; `event from [V] @id(x) -> ...` stays a parse error.
- A named policy `policy P = <trigger> @id(x) -> ...` and `policy P = from [V] @id(x) -> ...` take the same places as unnamed ones.
- `@id` on the system block or a scenario stays a parse error, as every annotation there is today.
- Other annotations on a fact in `on [...]` or `from [...]` are still dropped as today; only `@id` there becomes an error.
- An `@id` on an emission is an error whatever else the emission carries; other annotations on emissions are unchanged.
- An id with three or more users gets one `duplicate-id` finding listing every user.
- Blocks of one element that repeat the same id are one user of it.
- A boundary or read model written in two contexts under one name is two elements, as a command is; written twice in one context, or twice outside any context, it is one.
- Scenario steps and read-model source lists name events, so `@id` there is an error that points to the event declaration; other annotations there are unchanged.
- An element whose blocks write different ids gets one `id-conflict` finding, and each of those ids still counts as that element's for `duplicate-id`.
- A command block inside context Billing and a block of the same name outside any context are two commands.
- A command written by several actors in one context is one command, as the board draws it.
- A read model or context written twice under one name is one element: the same id on both is fine, and different ids give `id-conflict`.
- An actor and a service with the same name are two elements; ids are unique across kinds, so the same id on both is a `duplicate-id`.
- In a folder model the line numbers inside a message are the lines of the joined text, as in the existing messages of `command-signature-mismatch` and `event-contract-mismatch`; the finding's own `line` is mapped to its file as for every finding.
- With the read-model start now keeping annotations, `@confidence` written there gets a `confidence-placement` finding, because that rule already reads every policy's annotations.
- `@confidence` and `@accept` written on an actor, service or context are kept and not checked; checking them is follow-up work.
- Diagrams, Mermaid, DOT, SVG and the board ignore `id`; box ids stay keyed by name.
- `@id` is matched exactly: `@ID(x)` or `@Id(x)` is an ordinary unknown annotation, as other annotation names are case sensitive.

## Clarifications

### Session 2026-12-16

- Q: Is a read model or a context written more than once under one name one element or two? → A: One element, as a boundary is; repeating the same id is fine, different ids give `id-conflict`, and a reopened context is the same context.
- Q: Does `id-coverage` run under `workshop`? → A: Yes, as info, by the existing mechanism that runs every eventmodeling rule under `workshop`; the issue's criterion reads as "not under `core`".
- Q: Are the spec's own readings of the issue (ids kept per block, `id-coverage` counting elements and only declared events, the extended malformed-id message, the read-model fact message, the mixed policy slot, `@confidence` on a read-model start) accepted? → A: Yes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST accept `@id(x)` in each place of this table and nowhere else, and MUST put the id in an `id` field of that element:

  | Element | Form | Output field |
  |---|---|---|
  | Command | `actor -> name(params) [in Boundary(args)] @id(x)` | `commands[].id` |
  | Read model (`view`, `readmodel`) | `view Name(params) = [...] => { shape } @id(x)` | `views[].id` |
  | Boundary | `boundary Name(params) @id(x)` | `boundaries[].id` |
  | Policy on an event or a timer, named or not | `<trigger> @id(x) -> ...` | `policies[].id` |
  | Policy that starts from read models, named or not | `from [ReadModel, ...] @id(x) -> ...` | `policies[].id` |
  | Event declaration, with or without fields | `event name [{ fields }] @id(x)` | `events[].declared.id` |
  | Actor, service | `actor Name [{ attrs }] @id(x)`, `service Name [{ attrs }] @id(x)` | `actors[].id`, `services[].id` |
  | Context | `context Name @id(x) { ... }` | `contexts[].id` |
  | Worker, once #155 lands | `worker Name [{ attrs }] @id(x)` | the worker entry's `id` |

- **FR-002**: The `id` field MUST be present only when `@id` is written on that block, and `@id` MUST be removed from `annotations`, as `@append` and `@returns` are.
  Each block keeps its own `id` as written: a block of a command, boundary, read model, context, actor or service that writes no `@id` has no `id` field, even when another block of the same element writes one, so the parse output holds every written id for `id-conflict` to compare.
- **FR-003**: Actors, services and contexts MUST read annotations, after the optional `{ ... }` block for actors and services and between the name and `{` for contexts, and keep them in an `annotations` field that is present only when at least one annotation other than `@id` is written; `@note(...)` there fills `annotations.note` as written.
  An event declaration MUST accept any annotations after a bare name, not only `@tags`, and `@tags` without fields keeps its current error.
  A policy that starts from read models MUST read annotations after its `from [...]` list, and keeps them as any policy does, with `notes` from `@note(...)`.
- **FR-004**: An `id:` key in an actor's or service's block, and an `id:` line in a context, MUST stay ordinary attributes and MUST NOT set `id`.
- **FR-005**: The parser MUST read the id from the annotation's raw text, as `returnsFrom` does, and accept exactly one value, unquoted or in double quotes, matching `[a-z][a-z0-9-]*` with at most 64 characters.
  Anything else is a parse error at the element's line: `"<raw>" is not an id; use lowercase letters, digits and -, starting with a letter, at most 64 characters`, where `<raw>` is the text inside the parentheses with surrounding quotes removed, such as `"Pay Invoice" is not an id; ...`.
  A bare `@id` or `@id()` is `@id needs a value, as in @id(pay-invoice)`.
  The angle-bracket form `@id<a>` keeps no raw text in the parser, so it is `Write the id in parentheses, as @id(a)`, with the text between the brackets.
- **FR-006**: `@id` written more than once on one block MUST be a parse error, `Write the id once as @id(name); @id is written more than once`, matching the form of the existing written-twice errors.
- **FR-007**: `@id` MUST be a parse error at the statement's or step's line in each position below, checked where each one is parsed, because `parseFact` and `parseEmissions` serve several of them:

  | Position | Message |
  |---|---|
  | A recording in a command branch, a policy rule or an `always` edge | `An event's id goes on its declaration: event <name> { ... } @id(...)` |
  | An event in a command's `on [...]` | the same |
  | A name in a read model's source list, `view V = [e @id(x)] => ...` | `An id goes where <name> is declared, not where a read model reads it`, because the parser cannot yet tell whether the name is an event or a read model defined later; `view-from-view` still reports a read-model source as today |
  | An event in a scenario's `given` or `then` step | the same |
  | A read model in a command's or policy's `from [...]` | `A read model's id goes on its definition: view <name>(...) = ... @id(...)` |

  Every other annotation in these positions keeps its current treatment, kept or dropped, so no scenario or model that parses today without `@id` starts failing.
- **FR-008**: `check` MUST report two or more elements that use one id as rule `duplicate-id`, severity `error`, profile `core`, one finding per shared id at the line of its second user, with the message `id <id> is used by <user> (line <n>) and <user> (line <n>)`; with three or more users the list reads `<user> (line <n>), <user> (line <n>) and <user> (line <n>)`, in source order.
- **FR-009**: `check` MUST report one element written with two or more different ids as rule `id-conflict`, severity `error`, profile `core`, one finding per element at the line of the first block whose id differs from the first written id, with the message `<user> has two ids: <id> (line <n>) and <id> (line <n>)`; with more ids, `has <count> ids: <id> (line <n>), ... and <id> (line <n>)`, in source order.
- **FR-010**: An element is identified for FR-008, FR-009 and FR-011 as follows:
  - A command: its name together with its context, or the absence of one; every block with that name in that scope is one command, whatever its actor.
  - A boundary: its name together with its context, or the absence of one, as for commands; every `boundary` statement with that name in that scope is one boundary.
  - An actor or a service: its name matched without regard to case, within its kind.
  - A policy: each policy statement, named or not.
  - A read model: its name together with its context, or the absence of one; every read model statement with that name in that scope is one read model.
  - A context: its name, since contexts do not nest; a context written again under the same name is the same context.
  - An event: its declaration; an event is declared at most once.
  - A worker, once #155 lands: its exact name, compared with case; #155 makes declaring one name twice a parse error, so each worker declaration is one element.
- **FR-009a**: When an element is written in several blocks, its `<user>` and line in `duplicate-id` are those of its first block, in source order, that writes the shared id; in `id-conflict` each id shows the line of the first block that writes it, and the element's name is spelled as on its first block that writes any id.
- **FR-010a**: A `<user>` in a message is the element's kind and name: `command payInvoice`, `read model OpenInvoices`, `boundary Invoice`, `policy <who>` where `<who>` is what `policyWho` in `lib/rules/core.js` gives, `event invoice-paid`, `actor Customer`, `service Stripe`, `context Billing`, and `worker notification-worker` once #155 lands, spelled as FR-009a says.
  The user carries no quotes of its own, so a policy reads `policy on "invoice-paid"` or `policy NotifyOnPayment`, never with nested quotes.
- **FR-011**: `check` MUST report, under the `eventmodeling`, `slicerm` and `workshop` profiles and not under `core`, each kind of element where at least one element has an id and at least one has none, as rule `id-coverage`, severity `info`, one finding per kind at the line of the first block of the first element without an id, with the message `<n> of <total> <kind plural> have no id, starting with <user> (line <line>)`, where `<user>` follows FR-010a, `<line>` is that block's line, and `have` becomes `has` when `<n>` is 1.
  The kinds and plurals are commands, read models, boundaries, policies, events, actors, services, contexts and, once #155 lands, workers.
  An element counts as having an id when any of its blocks writes one.
  Only declared events count as events, since only a declaration can carry an event's id.
  It also runs under `workshop`, as info, because `workshop` runs every eventmodeling rule.
- **FR-012**: The three rules MUST be listed in `lib/rules/catalogue.js` with a title, why, fix and bad and good example, and docs/RULES.md regenerated with `node scripts/build-rules-doc.js`:

  | Rule | Profile | Severity | Category | Title | Why | Fix | Bad example | Good example |
  |---|---|---|---|---|---|---|---|---|
  | `duplicate-id` | core | error | references | Two elements share an id | An id names one element across the whole model, so a tool that keeps data by id can find it again after a rename. Two elements with one id leave the tool unable to tell which is meant. | Give each element its own id, and never reuse an id once tools may have used it. | `user -> place(id) @id(order)\n  --[default]--> [order-placed { id }]\nboundary Order(id) @id(order)` | `user -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]\nboundary Order(id) @id(order)` |
  | `id-conflict` | core | error | references | One element has two ids | A command, boundary, read model, context, actor or service written in several blocks is one element, so it has one id. Blocks that state different ids leave a tool unsure which one to keep. | Write the same @id on every block that states one, or on one block only. | `user -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]\nadmin -> place(id) @id(place)\n  --[default]--> [order-placed { id }]` | `user -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]\nadmin -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]` |
  | `id-coverage` | eventmodeling | info | hints | Some elements of a kind have ids, others do not | Ids are optional, but a tool keyed by id loses track of the elements without one when they are renamed. This counts them once a model has started using ids for a kind. | Add @id(...) to the elements without one, or leave them if no tool keeps data about them. | `user -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]\nuser -> cancel(id)\n  --[default]--> [order-cancelled { id }]` | `user -> place(id) @id(place-order)\n  --[default]--> [order-placed { id }]\nuser -> cancel(id) @id(cancel-order)\n  --[default]--> [order-cancelled { id }]` |

  The bad examples of the two error rules start with `// counterexample`, as every error rule's bad example does, so the docs example check skips them.
  In `lib/rules/catalogue.js`, `duplicate-id` and then `id-conflict` go directly after `confidence-level`, and `id-coverage` goes directly after `slice-no-scenario`.
- **FR-013**: docs/LANGUAGE.md MUST gain a section `### Stable ids` in section 9, one sentence per line with no em dashes, that gives: the issue's example; the placement table of FR-001; the id form, uniqueness across the model and across kinds, and the stability rule (never change an id once tools may use it, never reuse a deleted element's id); that ids are optional and an element without one is identified by its name; what counts as one element (FR-010); that `id:` attributes are not ids; that `@id` on emissions, facts, read-model source lists and scenario steps is an error; and that an id is not a diagram box id such as `cmd:postTweet`, and diagrams keep keying boxes by name.
  The grammar in section 8 MUST show where annotations go on actors, services, contexts, bare event declarations and read-model starts, and the "Notes and annotations" section MUST say that `@note(...)` now works on actors, services and contexts.
- **FR-014**: Every model without `@id` MUST parse and check as on main: `parse -f json` output for every file in `examples/` and `site/examples/` MUST be byte-identical to main, existing findings MUST NOT change, and the guarantee goldens MUST NOT change.
- **FR-015**: Board, Mermaid, DOT and SVG output MUST NOT read `id`.
  Because `lib/` changes, `node scripts/build-site.js` MUST be run and the rebuilt `site/eventline.js` committed, and it MUST stay under the 60,000-byte gzip budget; the PR reports its gzip size.
- **FR-016**: The parser changes and the checks MUST be linear in the size of the model, since `lib/parser.js` and `lib/rules/` are P0 (PERFORMANCE-STANDARDS.md), and the PR carries `node scripts/bench.js` tables from before and after.
- **FR-017**: The parse and check of ids MUST live in the pure library path, with no file system or network access, so the browser bundle and the playground report the same errors and findings.

### Key Entities

- **Element**: a thing a tool may key data by: a command, read model, boundary, policy, event, actor, service, context or worker, identified by FR-010.
- **Block**: one statement that writes an element; a command, boundary, read model, context, actor or service may be written in several blocks.
- **Id**: a string matching `[a-z][a-z0-9-]*` with at most 64 characters, written with `@id(...)` on a block and unique to one element across the model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's example, without its `worker` line until #155 lands, parses, and each of its nine ids appears on the expected element's `id` field (ten with the worker once #155 lands).
- **SC-002**: `parse -f json` for every file in `examples/` and `site/examples/` is byte-identical to main, and `validate` gives the same findings.
- **SC-003**: Each malformed form in User Story 2 gives exactly one parse error with the message of FR-005, FR-006 or FR-007.
- **SC-004**: Each scenario in User Stories 3 and 4 gives exactly the stated `duplicate-id`, `id-conflict` and `id-coverage` findings on the fixtures below, which live in the rules tests; other rules may also fire and are not counted.
- **SC-005**: `npm test` passes with new tests in the parser and rules test files covering every user story; `site/eventline.js` stays under 60,000 bytes gzipped.

### Fixtures

Each fixture is a model in the rules tests; line numbers count from 1.

- F1, a shared id across kinds:

  ```text
  user -> payInvoice(id) @id(pay-invoice)
    --[default]--> [invoice-paid { id }]
  policy PayLater = invoice-paid @id(pay-invoice) -> w -> remind(id)
  ```

- F2, one command repeating one id: F3 with both blocks writing `@id(pay-invoice)`.
- F3, one command with two ids:

  ```text
  user -> payInvoice(id) @id(pay-invoice)
    --[default]--> [invoice-paid { id }]
  admin -> payInvoice(id) @id(pay)
    --[default]--> [invoice-paid { id }]
  ```

- F4: F3 with the second block's `@id(pay)` removed.
- F5, one name in two contexts:

  ```text
  context Billing {
    user -> payInvoice(id) @id(pay)
      --[default]--> [invoice-paid { id }]
  }
  context Refunds {
    user -> payInvoice(id) @id(pay)
      --[default]--> [invoice-paid { id }]
  }
  ```

- F6, one actor in two spellings: `actor Customer @id(c)` and `actor customer @id(d)` on two lines.
- F7, coverage: five commands `place`, `pay`, `cancel`, `ship`, `refund` on lines 1 to 5, each `user -> name(id) --[default]--> [name-done { id }]` on one line, with `@id` on `place` and `pay` only.

## Assumptions

- The issue's settled decisions hold: the id form, uniqueness across kinds, the field absent when no id is written, `@id` taken out of `annotations`, the three parse errors, the three rules with their severities and profiles, and the out-of-scope list.
- The example messages in the issue's Checks table are kept; the malformed-id message adds `starting with a letter, at most 64 characters` so it names every constraint, and the written-twice message takes the prefix every existing written-twice error has.
- A `from [...]` fact names a read model, so its `@id` error points to the read model's definition rather than an event declaration.
- `id-coverage` counts elements, not blocks, and only declared events, because an undeclared event has nowhere to carry an id.
- `id` is visible only in `parse -f json`: the TOON and text tables of `parse`, and the `actors`, `commands`, `readmodels`, `boundaries`, `policies` and `events` tables, keep their columns, so EVENTLINE-AXI.md does not change.
- The docs-steward refresh of `.documentation/project.json` is deferred to #97.
- Ids as references, generated ids, ids on the system block, scenarios, emissions and facts, and keying diagram boxes by id are out of scope, as the issue states.
- The release note names the new syntax and rules; the version is set at merge.

## Overlap with other open work

- #155 (worker declarations, `specs/044-worker-declarations`) adds the `worker` statement and its `annotations`.
  Whichever of the two merges second wires workers into ids: the worker parser calls the shared id reader from FR-005 (planned as `idFrom(annotations, line)` in `lib/parser.js`), and the element list used by `duplicate-id`, `id-conflict` and `id-coverage` (planned as one function in `lib/rules/core.js`) gains workers.
  If #154 merges first, workers keep name identity until #155 lands, as the issue says.
  #155's worker entry is `{ name, attributes, annotations?, notes, line, context? }` and keeps `@id` in `annotations` until the second to merge moves it to `id` with the shared reader.
  Both features change `lib/parser.js`, `lib/rules/catalogue.js`, docs/LANGUAGE.md and the bundle, so the second to merge rebases and rechecks the gzip budget.
- #156 later moves the id form into the kernel package without changing this behaviour.
- #160 decides whether `duplicate-id` joins the invariant tier.
