# Feature Specification: Completion that knows where the caret is

**Feature Directory**: `specs/079-eventline-intellisense`

**Created**: 2026-12-25

**Status**: Approved with [plan.md](plan.md) by the team lead, 2026-12-25

**Input**: "Autocomplete and suggestions, intellisense, in eventline" (owner, 2026-12-25).

**Process**: owner-approved lean run: clarify, checklist, analyze and converge are skipped.

## Summary

eventline's editor completes a typed word from the model's names and a few templates.
It does not look at where the caret is, so it offers a command template inside a branch and an actor inside an event's fields.
It offers nothing after `@`, and it learns names only from text that parses.

This feature makes completion follow the caret: each place offers what belongs there, annotations come with their values, and every suggestion says what it is.
It keeps working on the half-typed line, which is when completion is used.
The logic stays in the file eventline's app and productline's editor already share, so both gain it.

## What a writer sees

"Before" is what `main` did with these texts on 2026-12-25, run and not guessed.
`|` is the caret.
The model declares `Member`, `Billing`, `Loan`, `tool-reserved`, `MyLoans` and `reserveTool`, whose refusal is `LOAN_LIMIT`.

| # | Typed | Before | After |
|---|---|---|---|
| 1 | `Member -> returnTool(toolId) in L\|` | nothing, until a second letter | `Loan(toolId)`, "boundary, line 3" |
| 2 | `from [to\|` | `tool-reserved`, an event, which does not belong there | nothing; `from [My\|` offers `MyLoans` |
| 3 | `[tool-reserved { me\|` | `Member`, an actor | `memberId`, "field of tool-reserved" |
| 4 | `tool-reserved { toolId } -> mailer -> re\|` | `reserveTool`, and the `readmodel` template | `reserveTool`, "command, line 6" |
| 5 | `--[co\|` | the `command` and `context` templates | `count(...)` of an event or alias the command reads |
| 6 | `boundary Desk(id) @\|` | nothing | the annotations a boundary takes: `@accept`, `@hotspot`, `@id`, `@link`, `@note`, `@split`, `@time` |
| 7 | `boundary Desk(id) @split(\|` | nothing | `refuse` and `accept` |
| 8 | `... => { id } @query(returns=\|` | nothing; with Ctrl+Space, every name in the model | `one`, `list`, `page` |
| 9 | `Member -> returnTool(toolId: te\|` | nothing | `text` |
| 10 | `reserveTool(...) @front.message(LO\|`, in productline | `Loan`, a boundary | `LOAN_LIMIT="..."`, "refusal of reserveTool with no message yet" |
| 11 | A new model with one unfinished line, just opened | no names at all, because the text has never parsed | the names of every other statement |
| 12 | `@slcie("Loans")`, with its finding shown | "did you mean @slice?" | the same, with a button that makes the change |

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | One place, one list: a place offers only what belongs there, and a place that is not known offers nothing | Rows 2 to 5 above: a wrong suggestion is worse than none, because Enter inserts it |
| D2 | Templates are offered only where a statement can start | Today they appear inside branches and lists |
| D3 | The list opens after one typed character in a known place, and at once after `@` and where only a few values are allowed; elsewhere an empty word opens it only on Ctrl+Space | Enter and Tab accept a suggestion, so a list that opens after `[` would take the Enter that opens a new line |
| D4 | One table holds each keyword's and annotation's explanation, places, form and values; the rules read their allowed values from it, and the docs' annotation table is generated from it | No explanation or value list exists twice, and none exists as data today: values are written inside three code files and explanations only in prose |
| D5 | The language does not change | Anything the parser accepts or refuses today stays so |
| D6 | When the text does not parse, names come from the text with the statement at the caret left out, and then from the last text that parsed | Measured over the shipped examples: cut at 1,313 caret positions, the text parses at 18.5% of them, and at 98.9% once that statement is left out (research R1) |
| D7 | Extension annotations are given to completion by the app that hosts the editor | eventline must not know another product's annotations; it can still suggest again what the model itself uses (FR-023) |
| D8 | Help at the caret opens with F1 or an "Explain" button; hovering is left out | The key and the button work for keyboard, touch and mouse; hover works for mouse only and would cover the text |
| D9 | A quick fix is offered only when the finding has one right edit; two rules qualify to start with | Most have several: an undeclared actor can be declared or listed as an external system, so it gets no button |
| D10 | Coverage gaps of frontline (`unmessaged-refusal` and the others) get no quick fix here | frontline's own work covers them |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Names that fit the place (Priority: P1, PR A)

Someone writing a command gets boundaries after `in`, events inside `on [`, and fields inside an event's braces.

**Why this priority**: names are most of what is typed, and today's list mixes every kind.

**Independent Test**: In eventline's app, type rows 1 to 5, 9 and 11 of the table above.

**Acceptance Scenarios**:

1. **Given** a model with events and read models, **When** a letter is typed in `on [`, in a read model's sources, in a branch's list, or in a scenario's `given` or `then`, **Then** only events are offered; in `from [`, only read models.
2. **Given** a declared boundary with two keys, **When** its name is accepted after `in`, **Then** its keys are inserted with it.
3. **Given** the caret in an event's braces, **Then** the fields that event has elsewhere are offered first, then the command's parameters, without those already written there.
4. **Given** the caret where a new name is declared, such as after `boundary`, **Then** nothing is offered.
5. **Given** a text that has never parsed because of the statement being typed, **Then** the names of all other statements are offered.
6. **Given** the caret in a comment or in free text, **Then** nothing is offered.

---

### User Story 2 - Annotations and their values (Priority: P1, PR B)

Someone types `@` and sees which annotations this statement takes, what each is for, and then its values.

**Why this priority**: eventline has 30 annotations, and finding one means leaving the editor for the docs.

**Independent Test**: In eventline's app, type `@` on each kind of statement and compare the list with the docs' annotation table; accept each and check that the model parses.

**Acceptance Scenarios**:

1. **Given** `@` typed on a command, read model, boundary, policy, declaration, fact or recorded event, **Then** the annotations it takes are offered at once, each with its explanation.
2. **Given** an annotation that may be written once and is there already, **Then** it is not offered again.
3. **Given** a command that names a boundary, **Then** `@split` is not offered, because the boundary states it.
4. **Given** an accepted annotation with a value, **Then** it is inserted with its brackets and the caret stands where the value goes.
5. **Given** the caret at a value that has a fixed set, **Then** exactly that set is offered; at `@awaits(`, `@append(` and `@returns(`, the names of this model that work there.
6. **Given** `@accept(rule="` where the app has the rules, **Then** the rule names are offered with their titles.
7. **Given** a screen or slice name used elsewhere, **When** `@trigger(type=ui, name="` or `@slice("` is typed, **Then** it is offered.

---

### User Story 3 - The same in productline, with frontline's annotations (Priority: P1, PR C)

Someone writing the Model in productline gets the explanations, the half-typed names and frontline's annotations.

**Independent Test**: In the productline build, type rows 10 and 11.

**Acceptance Scenarios**:

1. **Given** productline's editor, **Then** the active suggestion's explanation is shown under the list and read by a screen reader.
2. **Given** a command that refuses with two codes and has a message for one, **When** `@front.message(` is typed, **Then** only the other code is offered.
3. **Given** a read model, **When** `@front.` is typed, **Then** `@front.empty` is offered and `@front.message` is not.
4. **Given** eventline's own app and a model whose command has `@arch.op(rps=2000)`, **When** `@` is typed on another command, **Then** `@arch.op()` is offered as used in this model; on a boundary it is not (PR B).

---

### User Story 4 - What is this? (Priority: P2, PR D)

Someone reading a model puts the caret on a word and asks what it is.

**Independent Test**: Press F1 on `readmodel`, on `@awaits`, on a boundary's name after `in`, and on a word in a comment.

**Acceptance Scenarios**:

1. **Given** the caret on a keyword or annotation, **When** F1 or "Explain" is pressed, **Then** its explanation, its form and a link to the docs are shown.
2. **Given** the caret on a name, **Then** its kind, its context, the line that declares it and its keys or fields are shown, with a way to go to that line.
3. **Given** a name that nothing declares, **Then** the help says so and names the nearest one, if any.
4. **Given** the help open, **When** Escape is pressed or the caret moves, **Then** it closes and the caret stays in the text.

---

### User Story 5 - Fix it for me (Priority: P3, PR E)

A finding with one safe fix has a button that makes it.

**Independent Test**: In eventline's app, check a model with `@slcie("x")` and a branch that repeats an `always` event, and press each fix.

**Acceptance Scenarios**:

1. **Given** `unknown-annotation` with a near name, **Then** its fix replaces the name.
2. **Given** `always-repeated`, **Then** its fix removes that event from the branch, since the `always` edge already records it.
3. **Given** a fix was applied, **Then** the finding is gone, no new one appears, and one undo takes it back.
4. **Given** any other rule, or no near name, **Then** there is no button.

### Edge Cases

- **Two broken statements**: names come from the last text that parsed; nothing is offered from a project or model that is no longer open.
- **A bracket left open above the caret**: a line that starts a statement, no deeper than the one left open, starts a new place, so one missing bracket does not end completion for the rest of the text.
- **A name that means different things**: the same word as an event and a command is offered in each place as the kind that fits.
- **A name in another context**: it is offered as `Context.Name` where a bare name would not reach it, in the places the parser takes a dotted name.
- **A place after the caret already filled**: accepting replaces the typed part only, and adds no bracket or keys that are already there.
- **Input methods, read-only text and a selection**: nothing opens, as today.

## Requirements *(mandatory)*

### Suggestions

- **FR-001**: Completion MUST decide the caret's place from the text alone and offer only the kinds [data-model.md](data-model.md) lists for that place.
- **FR-002**: Every suggestion MUST leave the text acceptable to the parser: with it inserted and its placeholders filled, a text that parsed before the word was removed MUST parse.
  Its kind MUST be one the place lists, and it MUST bring no new finding of the rules that report a wrong kind of name: `on-facts`, `from-facts`, `view-from-view`, `unknown-boundary`, `unknown-context`, `flow-step`, `unknown-await` and `scenario-unknown-event`.
- **FR-003**: Keywords, annotation names and fixed values MUST come from the table the parser's package owns; completion MUST NOT hold its own list.
- **FR-004**: A keyword, annotation or value added to that table MUST be offered with no change to completion.
- **FR-005**: Lists of at most eight MUST be kept for names; annotations and fixed values MUST all be offered, in a list that scrolls.
- **FR-006**: A word already typed in full MUST NOT be offered back.
- **FR-007**: When the text does not parse, names MUST come from the text without the statement at the caret, and only then from the last text that parsed.
- **FR-008**: The statement's own parameters, aliases, refusal codes and annotations MUST be read from the statement itself, parsed or not.

### Explanations and help

- **FR-010**: Each suggestion MUST say its kind and its explanation: for a keyword or annotation the table's sentence, for a name where it is declared, for a field whose it is.
- **FR-011**: The table MUST be the only place a one-sentence explanation of a keyword or annotation is written.
  The docs' annotation and keyword tables MUST be generated from it, MUST replace the sentences that say the same today, and a test MUST fail when they differ; the longer sections and the glossary stay, and the tables link to them.
- **FR-012**: The checks for `@trigger`, `@query`, `@confidence`, `@hotspot` and `service` kinds, and the parser's for `@update` and `@split`, MUST read their allowed values from the table, with the same findings and messages as before.
- **FR-013**: Help MUST be reachable by keyboard and by a visible button, MUST show nothing the table or the model does not hold, and MUST NOT move the caret.
- **FR-014**: In productline, the explanation sentences and help text MUST load after the page, and completion MUST work without them until they arrive; eventline's app MAY hold them in its bundle, within its limit.
  F1 MUST be taken from the browser only while the editor has focus, and the button MUST work on a phone.

### Sharing

- **FR-020**: eventline's app and productline's editor MUST use the same logic file, archline's build MUST NOT change, and frontline's findings and drawings MUST stay the same.
- **FR-021**: The logic MUST NOT read files or the network, and MUST NOT bring a second parser into an app; the app passes its own.
- **FR-022**: An app MUST be able to pass extension annotations: namespace, name, what it goes on, form, explanation, and where its values come from.
- **FR-023**: In any app, a namespaced annotation the model already uses MUST be offered on the same kind of statement, marked "used in this model", with empty brackets when it is used with brackets; an annotation the app passed in takes its place.
- **FR-024**: frontline's annotation names, places, forms and explanations MUST be written in one data-only file that its own rules read too; where a rule cannot read it, a test MUST prove the two agree.
- **FR-025**: productline's build MUST allow that one file by its exact path, and MUST fail when the file imports anything.

### Accessibility

- **FR-030**: The editor MUST stay a combobox owning a listbox with an active option; the active option's explanation MUST be its accessible description.
- **FR-031**: Today's keys MUST keep their meaning: arrows, Enter, Tab, Escape, Ctrl+Space, and Escape then Tab to leave, with FR-032's exception.
- **FR-032**: Where the typed word may be a name nothing has yet, Enter MUST accept only an option an arrow key chose, and MUST otherwise start a new line; Tab always accepts.
  These places are the start of a statement, an event, a refusal code, a field, a type and a worker.
  Until an arrow key chooses, no option MUST be announced as selected, and the one Tab takes is outlined.
  Decided by the team lead on 2026-12-25, because a suggestion that rewrites a finished word changes the model without its author noticing.
- **FR-033**: A word that is already a whole name of its place MUST open no list while typing; Ctrl+Space still opens it.

### Quick fixes

- **FR-040**: The catalogue MUST say which rules have a fix, and what a check reports MUST NOT change.
- **FR-041**: Each fix MUST be tested on its rule's bad example: applied, the finding is gone, no other appears, and the rest of the text is unchanged.
  Where a fix would leave a text the parser refuses or a new finding, such as an `always-repeated` event that is alone in its branch, there MUST be no button.

## Success Criteria *(mandatory)*

- **SC-001**: For every example model and every word in a known place, replacing the word with each suggestion gives a text that parses, with a kind the place lists and no new finding of the rules FR-002 names.
- **SC-002**: With each example cut at every place a word or bracket ends, the names of the other statements are available at 98% of the places or more (98.9% in the experiment).
- **SC-003**: One suggestion takes under 10 ms at 26 kB with a text that does not parse, and the whole edit loop stays under 50 ms at 30 kB.
- **SC-004**: Someone can write a boundary, a command with a refusal, and a list read model with a screen without opening the docs, tried once in each app before the release.
- **SC-005**: Every function of completion is at or under 8 paths, with at least 90% of its branches tested.
- **SC-006**: productline's page stays under 285 kB, and its main script grows by at most 8 kB over all pull requests.
  PR A alone adds about 4.5 kB, so the first limit of 5 kB left no room for the word table.
  The explanation sentences and help text do not count: they load after the page (FR-014).

## Out of scope

- New syntax, a language server, and support in other editors.
- Renaming a name everywhere, and going to every use of a name.
- Fixes for frontline's coverage gaps.
- The editors frontline and archline do not have yet; the shared logic is ready for them.

## Clarifications

### Session 2026-12-25

- Q: Where do suggestions for frontline's annotations come from, and in which editors do they show?
  A: frontline owns a data-only file and productline's editor passes it in; eventline's own app knows nothing of `@front` (team lead).
- Q: Does a model's own `extension` block declare annotation names that any editor could suggest?
  A: No. The block is the tool's own text, and eventline does not read it (research R6). The namespaced annotations a model already uses are known, so those are suggested (FR-023).

## Assumptions

- PR A changes productline's suggestions on merge with no productline file changed, because the file is shared from the workspace; productline's editor tests run on it.
- Spec 078 changes productline's editor at the same time, so PR A and B stay inside eventline.
- The test that nothing is offered after `@` (issue 157) changes on purpose in PR B.
