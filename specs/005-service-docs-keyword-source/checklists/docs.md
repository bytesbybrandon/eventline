# Docs Requirements Checklist: service declaration

**Purpose**: test whether the documentation requirements for `service` are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all observable effects of declaring a service listed (attribution of issued commands, system diagram node, policy worker identity)? [Spec §FR-003]
- [ ] CHK002 Is the required content of the actor page section enumerated (form, attributes, example, choice guidance)? [Spec §FR-001]
- [ ] CHK003 Is the location of the language reference mention specified precisely enough to place it? [Spec §FR-002]
- [ ] CHK004 Is it stated what the docs say about service attributes having no defined meaning? [Assumption]

## Clarity

- [ ] CHK005 Is the guidance for choosing `service` versus `actor` required to state a decision rule rather than a description? [Clarity, Spec §FR-001]
- [ ] CHK006 Is "drawn as that service" tied to named diagrams so a reader can compare? [Clarity, Spec §US1 AS4]

## Consistency

- [ ] CHK007 Do the actor page's existing `actor Service { ... }` example and the new `service` declaration requirements avoid contradicting each other? [Conflict, Spec §Edge Cases]
- [ ] CHK008 Is the statement that the CLI does not list services consistent between Assumptions and Clarifications? [Consistency, Spec §Clarifications]

## Acceptance Criteria Quality

- [ ] CHK009 Is SC-001's "one click" measurable from a defined starting point? [Measurability, Spec §SC-001]
- [ ] CHK010 Is SC-002 scoped to every `service` example in the docs, including ones in the language reference? [Spec §SC-002]

## Scenario Coverage

- [ ] CHK011 Is there a requirement covering a service that issues no commands and only names a policy worker? [Gap]
- [ ] CHK012 Is the case of a command issuer that is undeclared, but named like a service, addressed in the docs requirements? [Gap]

## Non-Functional Requirements

- [ ] CHK013 Are the project doc rules (one sentence per line, no em dashes) stated as a requirement on all new text? [Spec §FR-009]
- [ ] CHK014 Is it specified that no new docs page is added, so no docs-site page entry is needed? [Assumption]
