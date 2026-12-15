# Feature Specification: Declare whether a read model is updated inline or async

**Feature Directory**: `specs/022-readmodel-update`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #86 (https://github.com/bytesbybrandon/eventline/issues/86): Declare whether a read model is updated inline or async."
Teams choose per read model whether it is updated inside the write's transaction (inline) or later by a projector (async).
Inline gives read-after-write consistency at the cost of slower writes; async keeps writes fast and lags.
Today a command can say how fresh a read must be (`@strong`, `@eventual`, `@fresh<10s>`), but a read model cannot say how it is kept up to date.
This ticket lets a read model state its update mode and checks the two contradictions the issue names.
Issue #88 (read-your-own-writes with positions) builds on the meaning stated here: this spec says how `@strong`, `@eventual` and `@fresh<...>` relate to inline and async read models, and leaves a read that waits for a position to #88.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - State how a read model is kept up to date (Priority: P1)

A modeler of a URL shortener says the `ShortUrls` read model is updated in the same write that records `short-url-created`, and the `ClickStats` read model is updated later by a projector.
The parsed read model holds its update mode.

**Why this priority**: This is the feature; without it a model cannot say how a read model keeps up with its events.

**Independent Test**: Parse the model below and confirm each read model's update mode; confirm it through `validate`, the board, `parse -f json` and the containers and deployment diagrams.

```text
// fragment: url shortener
system Shortener {
  region: eu, us
}
actor user
boundary ShortUrl(key)

user -> shorten(key, target) in ShortUrl(key)
  from [ShortUrls(key) @strong as existing]
  --[existing.target]--> reject TAKEN
  --[default]--> [short-url-created { key, target }]

user -> follow(key) in ShortUrl(key)
  --[default]--> [short-url-followed { key }]

readmodel ShortUrls(key) = [short-url-created*(key)] => { target } @update(inline)
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** `ShortUrls` holds `update: 'inline'`, `ClickStats` holds `update: 'async'`, and neither holds an `update` entry in `annotations`.
2. **Given** a read model with no update mode, **When** it is parsed, validated and drawn, **Then** every output is byte for byte the same as today, and the read model has no `update` key.
3. **Given** a malformed update mode, as FR-002 lists, **When** the model is parsed, **Then** parsing fails on the read model's line, naming the allowed values.
4. **Given** the model above, **When** `parse -f json` runs, **Then** each read model carries its mode at `views[].update`.

[NEEDS CLARIFICATION: Q1, the annotation's name and form, and its default. The draft writes `@update(inline)` and `@update(async)`, with no annotation meaning "not stated", which keeps today's meaning and runs neither new check.]

---

### User Story 2 - Be told when an inline read model folds an event it cannot see in the write (Priority: P1)

A modeler marks a read model inline although one of the events it folds is written somewhere else, so no single write could update it in the same transaction; `validate` reports it.

**Why this priority**: The issue asks for this check: an inline read model folds only events of the same store.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding on the read model's line.

**Acceptance Scenarios**:

1. **Given** an inline read model that folds an event recorded in another store, as Q3 defines it, **When** the model is validated, **Then** one finding, named by Q4, on the read model's line names the read model, the event and where it is recorded.
2. **Given** the URL shortener model above, **When** it is validated, **Then** no finding of this rule is reported.
3. **Given** a read model with no update mode, or `@update(async)`, that folds the same events, **When** the model is validated, **Then** no finding of this rule is reported.

[NEEDS CLARIFICATION: Q3, what "same store" means in the model: one store per model, per context, per boundary shard, or a new declaration.]
[NEEDS CLARIFICATION: Q4, the rule's name, severity and profile.]

---

### User Story 3 - Be told when a command asks an async read model for current data (Priority: P1)

A command reads an async read model with `@strong`, which asks for data the read model does not promise; `validate` reports it.

**Why this priority**: The issue asks for this check, and it is the contradiction #88 resolves with position waits.

**Independent Test**: Validate the model below and confirm exactly one finding on the command's line.

```text
// fragment: strong read of an async read model
actor user
user -> report(key)
  from [ClickStats(key) @strong as stats]
  --[stats.clicks > 1000]--> reject TOO_POPULAR
  --[default]--> [short-url-reported { key }]
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is validated, **Then** one finding, named by Q4, on the command's line names the command, the read model and `@strong`.
2. **Given** the same command reading `ClickStats` with `@eventual` or `@fresh<10s>`, **When** the model is validated, **Then** no finding of this rule is reported.
3. **Given** the same command reading an inline read model, or one with no update mode, with `@strong`, **When** the model is validated, **Then** no finding of this rule is reported.

[NEEDS CLARIFICATION: Q5, how the new checks interact with `lagging-guard` and `freshness`, and whether policy reads are checked too.]

---

### User Story 4 - See the update mode in the containers and deployment diagrams (Priority: P2)

A reader of the containers and deployment diagrams sees which read models are written with the command and which are fed by a projector.

**Why this priority**: The issue asks how these diagrams show an inline projection versus a projector.

**Independent Test**: Draw the containers and deployment diagrams of the URL shortener model and inspect the `ShortUrls` and `ClickStats` boxes and the arrows into them.

**Acceptance Scenarios**:

1. **Given** the URL shortener model, **When** the containers diagram is drawn, **Then** `ShortUrls` and `ClickStats` differ as Q2 decides.
2. **Given** the URL shortener model, **When** the deployment diagram is drawn, **Then** each region's `ShortUrls` and `ClickStats` boxes differ as Q2 decides.
3. **Given** a model where no read model states an update mode, **When** any diagram is drawn, **Then** the output is byte for byte the same as today.

[NEEDS CLARIFICATION: Q2, how the containers and deployment diagrams, and whether the data flow diagram and the board, show an inline read model versus one fed by a projector.]

---

### User Story 5 - Read about update modes in the docs (Priority: P3)

The docs explain how a read model states its update mode, what each mode promises to a reader, and the new checks.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Run the docs examples check and search the docs for the items FR-011 lists.

**Acceptance Scenarios**:

1. **Given** `docs/LANGUAGE.md`, **When** the docs examples check runs, **Then** an "Update modes" part exists under Read models, its `eventline` example parses and validates with no error, and it names `@update`, `inline`, `async` and both new rules.
2. **Given** `docs/GLOSSARY.md`, **When** it is read, **Then** the sentence "Read models are updated asynchronously by projection workers after events commit." states that this is the default reading and that a read model may be inline.

---

### Edge Cases

- A read model with no update mode: today's meaning, read as "not stated"; neither new rule reports it, and no diagram changes.
- `@update(inline)` and `@update(async)` on one read model, or `@update` written twice: a parse error on the read model's line.
- A read model folding no events (`view-sources` already warns): no finding from the new rules.
- A read model folding events no command or policy records, shown `(assumed)` on the board: whether these count as another store follows Q3.
- An event recorded by a policy: a policy's write is its own transaction in the same store, so an inline read model may fold it under every Q3 option except per boundary shard, where the policy's command decides.
- A command written twice with the same actor and name: each line is checked on its own reads, as today's `lagging-guard` is.
- `@fresh<10s>` on an async read model: allowed; the model states no lag bound, so the bound is not checked.
- `@eventual` on an inline read model: allowed; it asks for less than the read model gives.
- A read model replicated to other regions (`@replication(mode="async")` on a boundary): inline means inline in the region of the write; replication lag in other regions is out of scope.
- `@projection` keeps its meaning, a read model no screen shows; it says nothing about the update mode.
- A read that waits for a position the command returned: out of scope, owned by #88.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an update mode on a read model, `@update(inline)` or `@update(async)` [NEEDS CLARIFICATION: Q1].
  `inline` means the read model is updated in the same transaction as the write that records any event it folds.
  `async` means a projector updates it after the write commits, so it can lag its events.
  No update mode means not stated, and keeps today's meaning.
- **FR-002**: `@update` with no value, with a value other than `inline` or `async`, with a keyed or quoted value, and more than one `@update` on one read model MUST be parse errors on the read model's line, naming the allowed values.
- **FR-003**: The parser MUST take `update` out of a read model's `annotations` and store it as `update`, `'inline'` or `'async'`. `parse -f json` MUST carry it at `views[].update`. A read model without an update mode MUST have no `update` key, so `parse` output is unchanged. `@update` on a command, policy or boundary stays an ordinary annotation.
- **FR-004**: The meaning of a read's freshness against an update mode MUST be stated in the docs as follows, so #88 can build on it:
  `@strong` means the read must see every event committed before it; an inline read model provides that, and an async read model does not on its own.
  `@eventual` means any lag is accepted; every mode provides it.
  `@fresh<d>` means lag up to `d` is accepted; an inline read model provides it, and an async read model's lag is not modeled, so it is not checked.
  A way for an async read to satisfy `@strong` by waiting for a position is left to #88.
- **FR-005**: `validate` MUST report, on the read model's line, an inline read model that folds an event recorded in another store, as Q3 defines a store, naming the read model, the event and where it is recorded [NEEDS CLARIFICATION: Q3, Q4].
- **FR-006**: `validate` MUST report, on the command's line, a command that reads an async read model with `@strong`, naming the command, the read model and `@strong` [NEEDS CLARIFICATION: Q4, Q5].
- **FR-007**: `lagging-guard` and `freshness` MUST behave as Q5 decides; with no update mode stated anywhere, their findings MUST be unchanged.
- **FR-008**: The containers and deployment diagrams MUST show an inline read model and an async one as Q2 decides, drawing only what the model states. A read model with no update mode MUST be drawn as today.
- **FR-009**: A model with no `@update` MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated. The `lagging-guard` fix text MUST name `@update(inline)` as a way to make the read current.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, an "Update modes" part under Read models with the URL shortener example, `@update` in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, an "Update mode" entry and the corrected sentence of User Story 5; in `docs/EVENT-MODELING.md`, one line where read models are described saying a read model may be updated inline or async.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@update`, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.
- **FR-014**: The release note in the PR body MUST say that `@update` on a read model was an ignored free annotation before, and may now produce a parse error or a finding.

### Key Entities

- **Update mode**: how a read model keeps up with its events: `inline`, in the write's transaction, or `async`, by a projector after the write commits; absent when not stated.
- **Store**: where an event is recorded and committed, as Q3 defines it; an inline read model and every event it folds share one.
- **Read model**: today's read model gains `update`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The URL shortener model parses with the update modes of User Story 1 and validates with no finding from the new rules.
- **SC-002**: Each malformed form in FR-002 produces a parse error on the read model's line.
- **SC-003**: Each mistake in User Stories 2 and 3 produces exactly one finding of its rule.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except as FR-009 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- A model states an update mode only where the team has decided one; nothing infers it.
- The lag of an async read model is not modeled in this ticket, so `@fresh<d>` is not checked against it.
- Position waits, and a command returning its position, are #88's scope.
- The version is set at merge, and the release note goes in the PR body.

## Open Questions for Clarification

- **Q1** Annotation name, form and default.
- **Q2** How containers and deployment (and data flow, the board) show inline versus a projector.
- **Q3** What "same store" means: model, context, boundary shard, or a new declaration.
- **Q4** The exact checks, names, severities and profiles.
- **Q5** Interaction with `lagging-guard` and `freshness`, and whether policy reads are checked.
