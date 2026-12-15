# Feature Specification: Declare whether a read model is updated inline or async

**Feature Directory**: `specs/022-readmodel-update`

**Created**: 2026-12-14

**Status**: Implemented

**Input**: User description: "Issue #86 (https://github.com/bytesbybrandon/eventline/issues/86): Declare whether a read model is updated inline or async."
Teams choose per read model whether it is updated inside the write's transaction (inline) or later by a projector (async).
Inline gives read-after-write consistency at the cost of slower writes; async keeps writes fast and lags.
Today a command can say how fresh a read must be (`@strong`, `@eventual`, `@fresh<10s>`), but a read model cannot say how it is kept up to date.
This ticket lets a read model state its update mode and checks the two contradictions the issue names.
Issue #88 (read-your-own-writes with positions) builds on the meaning stated here: this spec says how `@strong`, `@eventual` and `@fresh<...>` relate to inline and async read models.
`@strong` means current up to every committed write, which only an inline read model provides; a read that waits for a position, owned by #88, is a separate and weaker read-your-own-writes guarantee and does not satisfy `@strong`.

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

---

### User Story 2 - Be told when an inline read model folds an event it cannot see in the write (Priority: P1)

A modeler marks a read model inline although one of the events it folds is written somewhere else, so no single write could update it in the same transaction; `validate` reports it.

**Why this priority**: The issue asks for this check: an inline read model folds only events of the same store.

**Independent Test**: Validate one model per mistake below and confirm exactly one finding of this rule, on the read model's line.

**Acceptance Scenarios**:

1. **Given** `context Shipping { readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline) }` where `invoice-opened` is recorded only by a command in `context Billing`, **When** the model is validated, **Then** one `inline-foreign-event` warning on the read model's line names `Labels`, `invoice-opened` and `context Billing`.
2. **Given** the URL shortener model above, **When** it is validated, **Then** no finding of this rule is reported.
3. **Given** a read model with no update mode, or `@update(async)`, that folds the same events, **When** the model is validated, **Then** no finding of this rule is reported.
4. **Given** an inline read model that folds an event no command or policy in the model records, **When** the model is validated, **Then** one `inline-foreign-event` warning on the read model's line names the event and says nothing in the model records it.
5. **Given** an inline read model outside any context that folds an event recorded only inside `context Billing`, **When** the model is validated, **Then** one `inline-foreign-event` warning names `context Billing`.

---

### User Story 3 - Be told when a command asks an async read model for current data (Priority: P1)

A command reads an async read model with `@strong`, which asks for data the read model does not promise; `validate` reports it.

**Why this priority**: The issue asks for this check: `@strong` asks for data current up to every committed write, which an async read model never promises, whether or not the read waits for a position (#88).

**Independent Test**: Validate the model below and confirm exactly one finding of this rule, on the command's line.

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

1. **Given** the model above, **When** it is validated, **Then** one `strong-async-read` warning on the command's line names the command, the read model and `@strong`, and no `lagging-guard` finding is reported for that read.
2. **Given** the same command reading `ClickStats` with `@eventual` or `@fresh<10s>`, **When** the model is validated, **Then** no finding of this rule is reported.
3. **Given** the same command reading an inline read model, or one with no update mode, with `@strong`, **When** the model is validated, **Then** no finding of this rule is reported.

4. **Given** a policy that reads `ClickStats` with `@strong` in `from [...]`, **When** the model is validated, **Then** no finding of this rule is reported, because policy reads are out of scope, as they are for `lagging-guard` and `freshness`.
5. **Given** a command reading an inline read model without `@strong`, whose guard decides from that read alone, **When** the model is validated, **Then** no `lagging-guard` finding is reported, and the `freshness` info is still reported when the read states no stance.

---

### User Story 4 - See the update mode in the containers and deployment diagrams (Priority: P2)

A reader of the containers and deployment diagrams sees which read models are written with the command and which are fed by a projector.

**Why this priority**: The issue asks how these diagrams show an inline projection versus a projector.

**Independent Test**: Draw the containers and deployment diagrams of the URL shortener model and inspect the `ShortUrls` and `ClickStats` boxes and the arrows into them.

**Acceptance Scenarios**:

1. **Given** the URL shortener model, **When** the containers diagram is drawn, **Then** `ShortUrls` has the sub label `read model, inline` and an arrow from `Command API` labelled `inline: short-url-created`, in place of the arrow from `Event store`, because `shorten` records `short-url-created`; `ClickStats` has the sub label `read model, async projector` and keeps its arrow from `Event store`; both keep their `view:<Name>` ids.
2. **Given** the URL shortener model, **When** the deployment diagram is drawn, **Then** each region's `ShortUrls` box has the sub label `inline` and `ClickStats` the sub label `async projector`, fed as today.
3. **Given** a model where no read model states an update mode, **When** any diagram is drawn, **Then** the output is byte for byte the same as today.
4. **Given** the URL shortener model, **When** the data flow diagram is drawn, **Then** `ShortUrls` has the sub label `data store, read model, inline` and an arrow from `shorten()` labelled `short-url-created` in place of the arrow from the event log, and `ClickStats` has the sub label `data store, read model, async projector`.
5. **Given** the URL shortener model, **When** the board is drawn, **Then** it is byte for byte the same as for the model without `@update`.
6. **Given** an inline read model none of whose folded events any command records, **When** the containers diagram is drawn, **Then** it keeps today's arrow from `Event store`, with the sub label `read model, inline`.
7. **Given** an inline read model folding one event a command records, one a policy's worker records and one nothing records, **When** the data flow diagram is drawn, **Then** it has an arrow from the command's box, one from the worker's box and one from the event log, each labelled with its events, and no arrow from the event log for the recorded events.
8. **Given** the URL shortener model, **When** `views` runs, **Then** the `annotations` column of `ShortUrls` ends with `update inline` and that of `ClickStats` with `update async`; a model with no `@update` lists as today.

---

### User Story 5 - Read about update modes in the docs (Priority: P3)

The docs explain how a read model states its update mode, what each mode promises to a reader, and the new checks.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Run the docs examples check and search the docs for the items FR-011 lists.

**Acceptance Scenarios**:

1. **Given** `docs/LANGUAGE.md`, **When** the docs examples check runs, **Then** an "Update modes" part exists under Read models, its `eventline` example parses and validates with no error, and it names `@update`, `inline`, `async` and both new rules.
2. **Given** `docs/GLOSSARY.md`, **When** it is read, **Then** the sentence "Read models are updated asynchronously by projection workers after events commit." is corrected to say a read model is updated asynchronously unless it states `@update(inline)`, and that a model that states no mode leaves it unstated.

---

### Edge Cases

- A read model with no update mode: today's meaning, read as "not stated"; neither new rule reports it, `lagging-guard` treats it as today, and no diagram changes.
- `@update(inline)` and `@update(async)` on one read model, or `@update` written twice: a parse error on the read model's line.
- A read model folding no events (`view-sources` already warns): no finding from the new rules.
- A read model folding events no command or policy records, shown `(assumed)` or `(declared)` on the board: they arrive from outside the model, so an inline read model folding one is reported.
- An event recorded by a policy: a policy's write is its own transaction in its context's store, so it counts like a command's recording of the same context.
- An event recorded in the read model's context and also in another: allowed, because some write in the read model's store records it; the other context's recordings are not reported.
- An event recorded by a command of an external actor, such as a webhook: the command records it in the model's store, so it counts as recorded in that command's context.
- A model with no contexts: every command and policy is in one store, so only events from outside the model are reported.
- A command written twice with the same actor and name: each line is checked on its own reads, as today's `lagging-guard` is.
- `@fresh<10s>` on an async read model: allowed; the model states no lag bound, so the bound is not checked.
- `@eventual` on an inline read model: allowed; it asks for less than the read model gives.
- A read model replicated to other regions (`@replication(mode="async")` on a boundary): inline means inline in the region of the write; another region sees the read model after replication, and that lag is out of scope.
- An event folded twice in one read model's sources: reported once.
- `@projection` keeps its meaning, a read model no screen shows; it says nothing about the update mode.
- A read that waits for a position the command returned: owned by #88; it does not satisfy `@strong`, so `strong-async-read` still reports an async read marked `@strong` that also waits for a position.

## Clarifications

### Session 2026-12-14

- Q: What is the annotation's name, form and default? → A: `@update(inline)` or `@update(async)` on a read model. No annotation means not stated: today's meaning, and neither new check runs.
- Q: How do the diagrams show an inline read model versus a projector? → A: Labels and the feeding arrow only, box ids unchanged, no projector box. Containers: `read model, inline` fed from `Command API`, `read model, async projector` fed from `Event store`. Deployment: sub labels only. Data flow follows with the same labels. The board does not change.
- Q: What does "same store" mean? → A: One store per context, plus events from outside the model. An inline read model may fold events recorded in its own context, or outside any context when it is; an event recorded only in another context or by nothing in the model is reported. Inline means inline in the region of the write; replication lag to other regions is out of scope. `view-from-view` already forbids folding a read model, so "cannot depend on an async one" means folding an event that reaches the store only later.
- Q: What are the checks? → A: Two core rules at warn in `references`: `inline-foreign-event` on the read model's line and `strong-async-read` on the command's line.
- Q: How do they interact with `lagging-guard` and `freshness`? → A: `lagging-guard` is quiet for reads of an inline read model, whatever the freshness; an async read marked `@strong` gets only `strong-async-read`; the `lagging-guard` fix text names `@update(inline)`; `freshness` is unchanged; policy reads are out of scope.
- Q: Does a position wait (#88) satisfy `@strong`? → A: No, decided with #88. `@strong` means current up to every committed write, which only an inline read model provides; a position wait is the separate, weaker read-your-own-writes guarantee, so `strong-async-read` has no exemption for it.

### Session 2026-12-14 (spec review)

- Q: Does `lagging-guard`'s message change? → A: No, it stays byte for byte, so the guarantee golden does not change; only the catalogue fix text and the docs add "declare it @update(inline)".
- Q: Does the containers diagram draw the inline arrow from `Command API` when no command records a folded event? → A: No, it keeps today's arrow from `Event store` (One rule).
- Q: Where does a data flow inline arrow come from? → A: From whatever records the event, a command or a worker or service box; the event log only for events nothing records, so no event loses its path.
- Q: Does a listing show the mode? → A: Yes, `views` shows `update inline` or `update async`; the `parse` summary lists no annotations, so it is unchanged; models without `@update` are unchanged.
- Q: Smaller fixes made in review → A: `@update<inline>` and `@update(inline, async)` are parse errors; the `inline-foreign-event` message is given exactly, for several contexts and outside any context; data flow labels are clipped as today; the glossary's "Commands are pure" sentence is corrected alongside. The glossary change may conflict with #88's; the owner is aware.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an update mode on a read model, `@update(inline)` or `@update(async)`.
  `inline` means the read model is updated in the same transaction as the write that records any event it folds.
  `async` means a projector updates it after the write commits, so it can lag its events.
  No update mode means not stated, and keeps today's meaning.
- **FR-002**: `@update` with no value, with a value other than `inline` or `async`, with a keyed or quoted value such as `@update(mode=inline)` or `@update("inline")`, the angle form `@update<inline>`, two or more values such as `@update(inline, async)`, and more than one `@update` on one read model MUST be parse errors on the read model's line, naming the allowed values.
- **FR-003**: The parser MUST take `update` out of a read model's `annotations` and store it as `update`, `'inline'` or `'async'`. `parse -f json` MUST carry it at `views[].update`. A read model without an update mode MUST have no `update` key, so `parse` output is unchanged. `@update` on a command, policy or boundary stays an ordinary annotation.
- **FR-004**: The meaning of a read's freshness against an update mode MUST be stated in the docs as follows, so #88 can build on it:
  `@strong` means the read must see every event committed before it; an inline read model provides that, and an async read model does not on its own.
  `@eventual` means any lag is accepted; every mode provides it.
  `@fresh<d>` means lag up to `d` is accepted; an inline read model provides it, and an async read model's lag is not modeled, so it is not checked.
  A read that waits for a position, added by #88, gives read-your-own-writes, a separate and weaker guarantee, and does not satisfy `@strong`.
- **FR-005**: `validate` MUST report, on the read model's line, with a new core rule `inline-foreign-event` at warn in the `references` category, an inline read model that folds an event recorded in another store, once per such event, naming the read model, the event and where it is recorded.
  A store is one context, or the part of the model outside any context: an event is in a read model's store when a command or policy in the read model's context, or outside any context when the read model is, records it.
  An event no command or policy in the model records is outside the model, and is reported as such.
  The message reads `Read model "<name>" is @update(inline) but folds "<event>", which <where>, so no write in its store updates it in the same transaction`, where `<where>` is `is recorded only in context Billing`, `is recorded only in contexts Billing and Orders` (several contexts in the order of their first recording in the source, joined with `, ` and a last ` and `), `is recorded only outside any context`, `is recorded only in context Billing and outside any context`, or `nothing in the model records`.
- **FR-006**: `validate` MUST report, on the command's line, with a new core rule `strong-async-read` at warn in the `references` category, each `from [...]` read of a command that reads an async read model with `@strong`, naming the command, the read model and `@strong`. It has no exemption for a read that waits for a position. Policy reads are not checked.
- **FR-007**: `lagging-guard` MUST stay quiet for a read of an inline read model, whatever the read's freshness, and MUST NOT report a read that `strong-async-read` reports. `freshness` MUST be unchanged, so a read of an inline read model with no stance still gets its info. With no update mode stated anywhere, both rules' findings MUST be unchanged.
- **FR-008**: The diagrams MUST show the update mode with labels and feeding arrows only, keeping every box and its `view:<Name>` id, and drawing no projector box:
  containers: an inline read model's sub label is `read model, inline`; when some command records one of its folded events, its arrow comes from `Command API` labelled `inline: ` and those events, clipped to two names as today's label is, in place of the arrow from `Event store`; when no command records any, it keeps today's arrow from `Event store`, since the model states no write that feeds it; an async one's sub label is `read model, async projector` with today's arrow; a cache keeps its text after the mode, such as `read model, inline, cache ttl 60s`.
  deployment: the sub label is `inline` or `async projector`, followed by `, cache ttl ...` when cached, and the feeding arrows are today's.
  data flow: the sub label is `data store, read model, inline` or `data store, read model, async projector`; an inline read model gets an arrow from each box that records one of its folded events, a command box or a worker or service box of a policy, labelled with the folded events that box records, clipped to two names as today's labels are; the folded events nothing in the diagram records keep one arrow from the event log, labelled with those events; the arrow from the event log is dropped when every folded event has a recorder, so no event loses its path.
  The board does not change. A read model with no update mode MUST be drawn as today.
- **FR-008a**: The `views` (and `readmodels`) command MUST show a read model's mode as `update inline` or `update async` at the end of its `annotations` column, after the other annotation names and joined with `,` as they are; a read model with no update mode lists as today. The `parse` summary lists no annotations, so it does not change.
- **FR-009**: A model with no `@update` MUST produce byte for byte today's output in every command, format and guarantee golden, except the `rules` command output and `docs/RULES.md`, which gain the new rules. `site/eventline.js` is rebuilt with `node scripts/build-site.js`.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated. The `lagging-guard` message MUST stay byte for byte as today, so the guarantee golden `test/fixtures/guarantee/forms.json` does not change. Only its catalogue fix text changes, to: `Read the events with a * fact in on [...] and branch on count(...), as in Absence checks. Or, if the read model is updated in the same write, declare it @update(inline), or mark the read @strong.` The same advice goes in the docs that describe `lagging-guard`.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, an "Update modes" part under Read models with the URL shortener example, `@update` in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, an "Update mode" entry, the corrected sentence of User Story 5, and the sentence "Commands are **pure:** they do not mutate Read models directly." corrected to say a command does not write read models itself, and an inline read model is updated in the same transaction as the events the command records; in `docs/EVENT-MODELING.md`, one line where read models are described saying a read model may be updated inline or async.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@update`, if they do not already color every annotation.
- **FR-013**: The library path from `lib/index.js` MUST stay pure, and changed P0 functions MUST stay within the performance budget, measured with `node scripts/bench.js` before and after.
- **FR-014**: The release note in the PR body MUST say that `@update` on a read model was an ignored free annotation before, and may now produce a parse error or a finding.

### Key Entities

- **Update mode**: how a read model keeps up with its events: `inline`, in the write's transaction, or `async`, by a projector after the write commits; absent when not stated.
- **Store**: where an event is recorded and committed: one context, or the part of the model outside any context; an inline read model and some recording of every event it folds share one.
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
- Position waits, and a command returning its position, are #88's scope; they do not satisfy `@strong`.
- The version is set at merge, and the release note goes in the PR body.
