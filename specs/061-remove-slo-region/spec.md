# Feature Specification: Remove slo, @ops, @cost and region, retire the deployment diagram, keep data-classification

**Feature Directory**: `specs/061-remove-slo-region`

**Created**: 2026-12-21

**Status**: Clarified

**Input**: User description: "Issues #197, #198 and #199 (https://github.com/bytesbybrandon/eventline/issues/197, /198, /199), as one change.
#197: `slo:` in the system block, `@slo(...)`, `@ops(...)` and `@cost(...)` become parse errors naming archline's `target` line and its `C:`/`Q:` load lines with response times (and `default`); remove them from the model, the summary, every diagram, the examples, the `system` sample in lib/keywords.js, the annotation list and lib/rules/deprecations.js.
#198: split-guard stops counting regions and fires on `@split(accept)` with a reject on history it reads; the deployment diagram is retired; `region:` in the system block and `regions=` in `@cost(...)` become parse errors naming archline's `region` line; remove the `system region` deprecation entry and every other reader of regions.
#199: `data-classification` stays in eventline; remove its deprecation entry and any text saying it moves, and decide whether lib/rules/deprecations.js and the `deprecated-construct` rule still earn their place.
The owner decided: remove directly, no deprecation phase, since eventline has no other users."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A removed construct stops the parse and names its replacement (Priority: P1)

A modeler opens a model that still writes `slo: 99.9% uptime` or `region: eu, us` in its system block, or `@cost(...)`, `@ops(...)` or `@slo(...)` on a statement.
`parse`, `check`, `render` and the playground report a parse error at the line of that construct, saying it was removed and what to write instead in archline.

**Why this priority**: removing a construct silently would drop what the modeler wrote; the error is the only migration path, since there is no deprecation phase.

**Independent Test**: Parse each removed form on its own in a small model and read the error and its line.

**Acceptance Scenarios**:

1. **Given** a system block whose third line is `slo: 99.9% uptime`, **When** the model is parsed, **Then** parsing fails with a parse error at that line whose message names archline's `target` line.
2. **Given** a system block with `region: eu, us`, **When** the model is parsed, **Then** parsing fails at that line with a message naming archline's `region` line.
3. **Given** `@cost(regions=3)`, `@cost(writeRpsPeak=5000)`, `@ops(owner="x")` or `@slo(...)` on a boundary, read model, policy or command, **When** the model is parsed, **Then** parsing fails at the line of the `@` with a message naming the replacement (FR-002).
4. **Given** a namespaced `@acme.cost(...)` or `@acme.ops(...)`, **When** the model is parsed, **Then** it parses as today, since namespaced annotations belong to their extension.
5. **Given** `data-classification: pii` in the system block, **When** the model is parsed, **Then** it parses as today and still shows in the summary and the diagram subtitles.

---

### User Story 2 - split-guard judges the choice the model states, not a region count (Priority: P1)

A modeler states `@split(accept)` on a boundary, or on a command with no boundary, and a command in that scope rejects on history it reads.
split-guard warns whether or not the model lists regions, because accepting writes during a split only means something with more than one region.

**Why this priority**: split-guard read the regions that #198 removes; without this change the rule would go silent on every model.

**Independent Test**: Run `check` on the split-choice test models with the system block's `region:` line removed.

**Acceptance Scenarios**:

1. **Given** a boundary with `@split(accept)` and a command in it that rejects on a fact it reads with `on [...]` or `from [...]`, **When** `check` runs, **Then** split-guard gives one finding at the command, with no system block and no region list needed.
2. **Given** the same model with `@split(refuse)` or no `@split`, **When** `check` runs, **Then** split-guard gives no finding.
3. **Given** the finding, **When** the modeler reads it, **Then** it offers `@split(refuse)` or an `@accept(rule="split-guard", reason="...")`, and names no region count and no `@cost`.
4. **Given** every model in the split-choice tests that gets the finding today, **When** `check` runs after the change, **Then** it still gets it, at the same line.

---

### User Story 3 - The deployment diagram is gone everywhere (Priority: P1)

A modeler or agent who asks for the deployment diagram gets the answer that it is not a diagram, and no screen, list or doc offers it.

**Why this priority**: archline draws deployment; a diagram that reads removed constructs cannot stay.

**Independent Test**: Run `render deployment`, open the playground and app tab lists, and search the docs for the kind.

**Acceptance Scenarios**:

1. **Given** `eventline-axi render model.dsl deployment` or `render(model, 'deployment')`, **When** it runs, **Then** it fails as any unknown kind does today, listing the remaining kinds.
2. **Given** `@link(to=deployment, ...)` in a model, **When** `check` runs, **Then** the existing `link-target` finding says deployment is not a diagram and lists the remaining kinds.
3. **Given** the playground, the app and the home page, **When** they load, **Then** no Deployment tab or link appears, and every other tab works as before.
4. **Given** `KINDS` from the library, **When** it is read, **Then** it no longer includes `deployment`.

---

### User Story 4 - The examples and docs describe only what eventline keeps (Priority: P2)

A reader of LANGUAGE.md, GLOSSARY.md, RULES.md, the examples and the site sees no `slo`, `region`, `@cost`, `@ops`, `@slo` or deployment diagram, except the line saying they were removed and where they went.

**Why this priority**: docs that teach removed syntax produce parse errors in the reader's first model.

**Independent Test**: Parse every example and run the site tests; search the docs.

**Acceptance Scenarios**:

1. **Given** every example in `examples/` and `site/examples/`, the home page model and the playground sample, **When** each is parsed, **Then** it parses with no error and keeps everything it modeled apart from the removed lines.
2. **Given** LANGUAGE.md, **When** it is read, **Then** it lists the removed constructs once with their replacements, and no longer promises they work until 2.0.
3. **Given** RULES.md, **When** it is regenerated, **Then** split-guard's text names no regions count or `@cost`, and the `deprecated-construct` section is gone.

---

### Edge Cases

- `slo:` or `region:` with an empty value is still the removed key and still an error.
- A system block written on one line, `system Shop { region: eu }`: the error is at that line.
- A system block with a removed key on a later line after a blank line or a comment: the error names the line the key is on, not the `system` line.
- Two removed constructs in one model: the parse error reports the first one in the file, as every parse error does today.
- A key that only starts like a removed one, such as `slos:` or `regional:`, stays an ordinary system attribute.
- `@cost` repeated on one statement: the first one fails.
- A command with `@split(accept)` and no system block: split-guard now fires where it was quiet before (no regions meant fewer than two). This is the intended change; the PR names it.
- A guarantee golden or test model that only wrote `region:` to make split-guard or the deployment diagram run loses that line.

## Clarifications

### Session 2026-12-21

- Q: After the `system slo`, `system region` and `system data-classification` entries go, `lib/rules/deprecations.js` holds only `@trigger(type=ui)` and `@trigger(route)`, both with no replacement, so `deprecated-construct` can never fire. What happens to the file and the rule? → A: Remove `lib/rules/deprecations.js`, the `deprecated-construct` rule, its catalogue entry, its RULES.md section, its tests, and the system-block subject only it uses in lib/rules/index.js. `@trigger(type=ui)` and `@trigger(route)` stay as ordinary syntax for now.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system block MUST reject the keys `slo` and `region` with a parse error at the line the key is written on. The `slo` message MUST say it was removed and name archline's `target` line (for example `target 99.95%`) and its `C:`/`Q:` load lines with response times on `default` (for example `default (20 rps) -> <100ms p99`). The `region` message MUST say it was removed and name archline's `region` line.
- **FR-002**: The annotations `@slo`, `@ops` and `@cost`, with or without arguments, MUST be a parse error at the line of the `@`, on any statement that takes annotations. `@slo` and `@ops` MUST name archline's `target` line and its load lines with response times; `@cost` MUST name archline's load lines, and archline's `region` line for `regions=`. Namespaced forms such as `@acme.cost(...)` MUST NOT be affected.
- **FR-003**: The messages MAY name `target` and a response time on `default` although archline has not built them yet. They MUST NOT link to archline or any other repository, since its migration notes are not published.
- **FR-004**: The parsed system MUST no longer have `slo` or `regions` fields. It MUST keep `name`, `externals`, `dataClassification`, `constraints`, `attrs` and `line`.
- **FR-005**: `Model.regionCount` and every reader of `@cost` or system regions MUST be removed: the summary's `slo:` and `region:` lines, the diagram subtitle's `slo` and `regions` parts, the containers diagram's region suffix on the system group label, and the deployment diagram. The summary and subtitles MUST keep `data-classification` as today.
- **FR-006**: split-guard MUST fire for a command whose scope (its boundary's declarations, or the command itself with no boundary) states `@split(accept)` and which rejects on a fact it reads in `on [...]` or `from [...]`, regardless of regions. Its message MUST drop the region count and the `@cost(regions=1)` remedy, offering `@split(refuse)` or an `@accept` with a reason. Its catalogue title, why and fix MUST say the same, and RULES.md MUST be regenerated. `@accept(rule="split-guard", ...)` MUST keep working.
- **FR-007**: The deployment diagram MUST be retired: removed from `KINDS` and kind names, the diagram builders, links (its default links, the board's links into shards, the `boxes.deployment` entries), `scripts/build-site.js`, the CLI `render` description, the playground's kind tabs and file names, the app's kind tabs, the home page tab, `scripts/bench.js` and PERFORMANCE-STANDARDS.md, and the docs. An unknown-kind request for `deployment` MUST behave as any unknown kind does today.
- **FR-008**: `lib/keywords.js` MUST drop `cost`, `ops` and `slo` from `ANNOTATIONS`, and the `system` keyword sample MUST no longer write `slo:`; it MUST still be a valid system block.
- **FR-009**: `lib/rules/deprecations.js` MUST be removed with its `system slo`, `system region`, `system data-classification`, `@trigger(type=ui)` and `@trigger(route)` entries, together with the `deprecated-construct` rule: its catalogue entry, its call in lib/rules/host.js, its RULES.md section (regenerated), its tests, and the finding subject that only it carries in lib/rules/index.js. `@trigger(type=ui)` and `@trigger(route)` MUST keep parsing and behaving as today.
- **FR-010**: Every example (`examples/` and its copies in `site/examples/`, `site/twitter-pure.dsl`, the home page's model in `site/index.html` and the playground's sample) MUST drop its `slo:`, `region:`, `@cost(...)` and `@ops(...)` lines and parse with no error. Known users: rate-limiter, twitter-pure, payment-webhook (`region:`, `@cost`, `@ops`) and billing (`region:`). Test fixtures (`test/fixtures/guarantee/forms.dsl`, `models.js`, `test/fixtures/links-flow.dsl`) MUST drop them the same way.
- **FR-011**: LANGUAGE.md MUST list the removed constructs once with their archline replacements, drop the grammar lines for `@cost` and `@ops`, drop normative rule 7, drop `@cost`, `@ops` and `@slo` from the known-annotation list, drop every deployment diagram mention, drop the "moves to an extension, keeps working until 2.0" text for the system block, and describe split-guard without regions. GLOSSARY.md MUST drop its `@cost` and `@ops` entries and the `slo` and `region` lines of its system example. SYSTEM-CONTEXT.md, ARCHITECTURE.md, EVENTLINE-AXI.md, EXAMPLES.md and the other docs that teach a removed construct or the deployment diagram MUST be updated. Prose that uses "region" for the concept behind `@split` stays. Docs stay one sentence per line with no em dashes.
- **FR-012**: No doc MAY mention the `deprecated-construct` rule or say that `data-classification`, `slo` or `region` move to an extension.
- **FR-013**: The guarantee goldens MUST be regenerated on purpose. Every golden records each diagram in `KINDS`, so every golden changes by losing its deployment output; the PR MUST list each golden and say what else changed in it beyond that (subtitles, the containers group label, split-guard findings).
- **FR-014**: The change ships in a minor version whose release note, in the PR body, states plainly that `slo:`, `region:`, `@slo`, `@ops` and `@cost` are now parse errors, that the deployment diagram is gone, that split-guard no longer needs regions, and that the `deprecated-construct` rule is removed.
- **FR-015**: `site/eventline.js` MUST stay within its 62,500-byte gzip budget and `site/diagrams.js` within 8,500; the PR reports both before and after.

### Key Entities

- **System block**: `{ name, externals, dataClassification, constraints, attrs, line }` after the change; `slo` and `regions` gone.
- **Removed construct**: a system key or annotation name, the replacement its parse error names, and the line it is reported at.
- **split-guard scope**: a boundary's declarations, or a command with no boundary, that state `@split(accept)`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each of `slo:`, `region:`, `@slo(...)`, `@ops(...)`, `@cost(...)` and `@cost(regions=n)` gives a parse error at its own line naming its replacement, each with a test.
- **SC-002**: Every split-guard test model that gets the finding today still gets it at the same line after its `region:` line and any `@cost(regions=...)` are removed, and a model with `@split(accept)` and no system block gets it too.
- **SC-003**: No diagram, summary, rule or link reads regions or `@cost`: a search of `lib/` for `regions`, `regionCount`, `annotations.cost` and `deployment` finds nothing outside comments that describe the removal.
- **SC-004**: All tests pass; every example parses; the site builds and its tests pass within both bundle budgets.
- **SC-005**: The PR lists each regenerated golden and what changed in it, and has bench tables from before and after for the P0 functions changed (`parseAnnotations`, the system block parse, `splitIssues`, `subtitle`).

## Assumptions

- archline's names `target`, `C:`/`Q:` load lines, response times on `default`, and `region` are as the issues give them; the error text can be updated when archline publishes its migration notes.
- `@link(to=deployment)` needs no special message: the existing `link-target` finding covers it.
- Lane 062 (#202, #203) removes caches, partition and related annotations and the containers and data flow diagrams in parallel. Where both touch the same code (the annotation check, `KINDS`, links, playground tabs, the containers diagram), whichever merges second resolves, and this spec does not depend on the other's outcome.
- Lane 058 (#213) changes how the site bundle carries rule text; the split-guard text and the removed `deprecated-construct` entry may conflict with it, resolved by whichever merges second.
- The docs-steward refresh runs in maintain mode for the doc changes, with its plan approved before it applies.
- No version bump in this PR; the version is set at merge.
