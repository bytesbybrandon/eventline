# Feature Specification: Remove slo, @ops, @cost and region, retire the deployment diagram, keep data-classification

**Feature Directory**: `specs/061-remove-slo-region`

**Created**: 2026-12-21

**Status**: Clarified (revised 2026-12-21: no migration errors)

**Input**: User description: "Issues #197, #198 and #199 (https://github.com/bytesbybrandon/eventline/issues/197, /198, /199), as one change.
#197: `slo:` in the system block, `@slo(...)`, `@ops(...)` and `@cost(...)` become parse errors naming archline's `target` line and its `C:`/`Q:` load lines with response times (and `default`); remove them from the model, the summary, every diagram, the examples, the `system` sample in lib/keywords.js, the annotation list and lib/rules/deprecations.js.
#198: split-guard stops counting regions and fires on `@split(accept)` with a reject on history it reads; the deployment diagram is retired; `region:` in the system block and `regions=` in `@cost(...)` become parse errors naming archline's `region` line; remove the `system region` deprecation entry and every other reader of regions.
#199: `data-classification` stays in eventline; remove its deprecation entry and any text saying it moves, and decide whether lib/rules/deprecations.js and the `deprecated-construct` rule still earn their place.
The owner decided: remove directly, no deprecation phase, since eventline has no other users; later, no backward compatibility of any kind, so no migration errors either."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The removed constructs are gone from the language (Priority: P1)

`slo:` and `region:` in the system block, and `@slo`, `@ops` and `@cost` on statements, are no longer part of eventline.
A model that still writes them gets whatever eventline already does for syntax it does not know, with nothing special for these names.

**Why this priority**: the owner's standing rule is no backward compatibility of any kind; the language and its docs only have to be correct.

**Independent Test**: Read the parser, the model, `ANNOTATIONS`, the summary and the diagrams, and confirm none of them knows the removed names; no test parses a model that uses a removed form (FR-003).

**Acceptance Scenarios**:

1. **Given** the parsed system block, **When** it is read, **Then** it has no `slo` or `regions` field, and the parser recognizes neither key.
2. **Given** `ANNOTATIONS`, **When** it is read, **Then** it lists none of `slo`, `ops` and `cost`.
3. **Given** `data-classification: pii` in the system block, **When** the model is parsed, **Then** it parses as today and still shows in the summary and the diagram subtitles.
4. **Given** a namespaced annotation such as `@arch.cost(...)`, **When** the model is checked, **Then** it is untouched: it belongs to another namespace, is out of scope, and draws `unchecked-namespace` as today.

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

A reader of LANGUAGE.md, GLOSSARY.md, RULES.md, the examples and the site sees no `slo`, `region`, `@cost`, `@ops`, `@slo` or deployment diagram at all.

**Why this priority**: docs that teach removed syntax teach something eventline no longer reads.

**Independent Test**: Parse every example and run the site tests; search the docs.

**Acceptance Scenarios**:

1. **Given** every example in `examples/` and `site/examples/`, the home page model and the playground sample, **When** each is parsed, **Then** it parses with no error and keeps everything it modeled apart from the removed lines.
2. **Given** LANGUAGE.md, **When** it is read, **Then** it describes none of the removed constructs and no longer promises anything about them until 2.0.
3. **Given** RULES.md, **When** it is regenerated, **Then** split-guard's text names no regions count or `@cost`, and the `deprecated-construct` section is gone.

---

### Edge Cases

- split-guard now fires on models that are quiet today because they have no system block, list only one region, or state `@cost(regions=1)` on the scope: `test/split-choice.test.js` lines 84 to 87 and 103 flip to expect the finding or go. This is the intended change; the release note says so.
- A guarantee golden or test model that only wrote `region:` to make split-guard or the deployment diagram run loses that line.
- No test exercises the removed forms; the existing tests that did are rewritten or deleted.

## Clarifications

### Session 2026-12-21

- Q: Do the removed forms give parse errors that name their replacement, as the issues say? → A: No. The owner's standing rule is no backward compatibility of any kind: delete the constructs from the grammar, model, diagrams, examples and docs, and let removed syntax get whatever the parser already does for unknown syntax, with no special-casing and no tests for the old forms.
- Q: After the `system slo`, `system region` and `system data-classification` entries go, `lib/rules/deprecations.js` holds only `@trigger(type=ui)` and `@trigger(route)`, both with no replacement, so `deprecated-construct` can never fire. What happens to the file and the rule? → A: Remove `lib/rules/deprecations.js`, the `deprecated-construct` rule, its catalogue entry, its RULES.md section, its tests, and the system-block subject only it uses in lib/rules/index.js. `@trigger(type=ui)` and `@trigger(route)` stay as ordinary syntax for now.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system block parser MUST no longer recognize `slo` or `region`; written, they fall to the existing handling of any other key (an entry in `attrs`), with no special message.
- **FR-002**: `@slo`, `@ops` and `@cost` MUST no longer be known annotations; written, they get the existing `unknown-annotation` warning, with no special message.
- **FR-003**: No code, message or test MAY single out the removed forms; the existing tests that used them are rewritten without them or deleted.
- **FR-004**: The parsed system MUST no longer have `slo` or `regions` fields. It MUST keep `name`, `externals`, `dataClassification`, `constraints`, `attrs` and `line`.
- **FR-005**: `Model.regionCount` and every reader of `@cost` or system regions MUST be removed: the summary's `slo:` and `region:` lines, the diagram subtitle's `slo` and `regions` parts, the containers diagram's region suffix on the system group label, and the deployment diagram. The summary and subtitles MUST keep `data-classification` as today.
- **FR-006**: split-guard MUST fire for a command whose scope (its boundary's declarations, or the command itself with no boundary) states `@split(accept)` and which rejects on a fact it reads in `on [...]` or `from [...]`, regardless of regions. Its message MUST drop the region count and the `@cost(regions=1)` remedy, offering `@split(refuse)` or an `@accept` with a reason. Its catalogue title, why and fix MUST say the same, and RULES.md MUST be regenerated. `@accept(rule="split-guard", ...)` MUST keep working.
- **FR-007**: The deployment diagram MUST be retired: removed from `KINDS` and kind names, the diagram builders, links (its default links, the board's links into shards, the `boxes.deployment` entries), `scripts/build-site.js`, the CLI `render` description, the playground's kind tabs and file names and its deployment gate and "Add region" hint (`site/playground.js` lines 471 to 472), the app's kind list (`site/app/practice-ui.js` line 9) and tabs, the home page tab, and the docs. Its tests go or change: `test/diagram.test.js`, `test/links.test.js`, `test/board-crossings.test.js`, `test/cli-commands.test.js`, `test/readmodel-update.test.js`, `test/syntax.test.js` and `test/split-choice.test.js` lines 165 to 170. `scripts/bench.js` drops its deployment column and its `50x+@link` row links to `context` instead (lane 062 removes containers and data flow); PERFORMANCE-STANDARDS.md drops the deployment row and the two deployment notes under the table. An unknown-kind request for `deployment` MUST behave as any unknown kind does today.
- **FR-008**: `lib/keywords.js` MUST drop `cost`, `ops` and `slo` from `ANNOTATIONS` (which is what makes them unknown), and no snippet MAY teach `slo:`: the `system` keyword sample in `lib/keywords.js` and the system snippet in `site/app/complete.js` line 14 drop it and stay valid system blocks.
- **FR-009**: `lib/rules/deprecations.js` MUST be removed with its `system slo`, `system region`, `system data-classification`, `@trigger(type=ui)` and `@trigger(route)` entries, together with the `deprecated-construct` rule: its catalogue entry, its call in lib/rules/host.js, its RULES.md section (regenerated), its tests, and the finding subject that only it carries in lib/rules/index.js. `@trigger(type=ui)` and `@trigger(route)` MUST keep parsing and behaving as today.
- **FR-010**: Every example (`examples/` and its copies in `site/examples/`, `site/twitter-pure.dsl`, the home page's model in `site/index.html` and the playground's sample) MUST drop its `slo:`, `region:`, `@cost(...)` and `@ops(...)` lines and parse with no error. Known users: rate-limiter, twitter-pure, payment-webhook (`region:`, `@cost`, `@ops`) and billing (`region:`). Test fixtures (`test/fixtures/guarantee/forms.dsl`, `models.js`, `test/fixtures/links-flow.dsl`) MUST drop them the same way.
- **FR-011**: No current doc MAY mention `slo`, `region`, `@slo`, `@ops`, `@cost` or the deployment diagram, not even as removed: LANGUAGE.md (grammar lines for `@cost` and `@ops`, normative rule 7, the known-annotation list, the system block text, split-guard), GLOSSARY.md (its `@cost` and `@ops` entries and the system example), the generated RULES.md, SYSTEM-CONTEXT.md, ARCHITECTURE.md, EVENTLINE-AXI.md, PERFORMANCE-STANDARDS.md, EXAMPLES.md, the other docs, and the docs site copies. Dated historical records (`specs/` and `docs/superpowers/`) are exempt and not rewritten. Prose that uses "region" for the concept behind `@split` stays. Docs stay one sentence per line with no em dashes.
- **FR-012**: No doc MAY mention the `deprecated-construct` rule or say that `data-classification`, `slo` or `region` move to an extension.
- **FR-013**: The guarantee goldens MUST be regenerated on purpose. Every golden except `parse-errors.json` records each diagram in `KINDS`, so each loses its deployment output, and every `link-target` message that lists the kinds changes, including `undrawable.json`'s `@link(to="deployment")`, which becomes a link to a kind that is not a diagram. The PR MUST list each golden and what changed in it (deployment output, kind lists, subtitles, the containers group label, split-guard findings).
- **FR-014**: The change ships in a minor version whose release note, in the PR body, states plainly that `slo:`, `region:`, `@slo`, `@ops` and `@cost` are removed from the language (an old model gets an ordinary attribute or the `unknown-annotation` warning), that the deployment diagram is gone, that split-guard no longer needs regions and now also fires on models with no system block, one region or `@cost(regions=1)`, and that the `deprecated-construct` rule is removed.
- **FR-015**: `site/eventline.js` MUST stay within its 62,500-byte gzip budget. The `site/diagrams.js` budget in `test/site.test.js` and the performance standards MUST be lowered to its measured gzip size rounded up to the next 500 bytes; whichever of this change and lane 062 merges second re-measures and lowers it again. The PR reports both sizes before and after.
- **FR-016**: `test/open-catalogue.test.js` (lines 36 to 43) MUST add split-guard to its reworded-text exceptions, as #185 did, and drop its `deprecated-construct` handling; `test/rulesets.test.js` lines 145 to 161 (the deprecation notes) go.

### Key Entities

- **System block**: `{ name, externals, dataClassification, constraints, attrs, line }` after the change; `slo` and `regions` gone.
- **split-guard scope**: a boundary's declarations, or a command with no boundary, that state `@split(accept)`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A search of `lib/`, `site/` sources, `examples/` and the docs finds no `slo`, `region:`, `@slo`, `@ops`, `@cost` or deployment diagram, outside prose about the `@split` concept.
- **SC-002**: Every split-guard test model that gets the finding today still gets it at the same line after its `region:` line and any `@cost(regions=...)` are removed, and a model with `@split(accept)` and no system block gets it too.
- **SC-003**: No code reads regions or `@cost`: a search of `lib/` for `regions`, `regionCount`, `annotations.cost` and `deployment` finds nothing. Prose that uses "region" for the idea behind `@split`, including split-guard's catalogue text, may stay.
- **SC-004**: All tests pass; every example parses; the site builds and its tests pass within both bundle budgets.
- **SC-005**: The PR lists each regenerated golden and what changed in it, and has bench tables from before and after for the P0 functions changed (`parseAnnotations`, the system block parse, `splitIssues`, `subtitle`).

## Assumptions

- archline takes over service-level objectives, load and regions; eventline names no replacement anywhere, so nothing needs updating when archline publishes.
- `@link(to=deployment)` needs no special message: the existing `link-target` finding covers it.
- Lane 062 (#202, #203) removes caches, partition and related annotations and the containers and data flow diagrams in parallel. Where both touch the same code (the annotation check, `KINDS`, links, playground tabs, the containers diagram), whichever merges second resolves, re-measuring the diagrams budget and regenerating the goldens and bundles rather than hand-merging them, and this spec does not depend on the other's outcome.
- Lane 058 (#213) changes how the site bundle carries rule text; the split-guard text and the removed `deprecated-construct` entry may conflict with it, resolved by whichever merges second.
- The docs-steward refresh runs in maintain mode for the doc changes, with its plan approved before it applies.
- No version bump in this PR; the version is set at merge.
