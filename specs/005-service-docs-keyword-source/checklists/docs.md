# Docs Requirements Checklist: service declaration

**Purpose**: test whether the documentation requirements for `service` are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all observable effects of declaring a service listed (attribution of issued commands, system diagram node, policy worker identity)? [Spec §FR-003] (Pass: FR-003 lists all three effects: attribution instead of unknown actor, a service node, and the policy worker drawn as the service; note its "people view" is not a diagram name, people() feeds the context, containers and dataflow views)
- [x] CHK002 Is the required content of the actor page section enumerated (form, attributes, example, choice guidance)? [Spec §FR-001] (Pass: FR-001 enumerates form with and without attributes, free-form attributes, both examples and the decision rule)
- [x] CHK003 Is the location of the language reference mention specified precisely enough to place it? [Spec §FR-002] (Pass: US1 AS3 and tasks T012 place it in the language reference section on actors and system context, which is section 6)
- [x] CHK004 Is it stated what the docs say about service attributes having no defined meaning? [Assumption] (Pass: FR-001 and the decision rule state that service attributes are free-form with no defined meaning)

## Clarity

- [x] CHK005 Is the guidance for choosing `service` versus `actor` required to state a decision rule rather than a description? [Clarity, Spec §FR-001] (Pass: the spec section Actor, service and system external states a rule per choice: a person or outside caller with its own credentials, an internal component, or an external dependency or event source)
- [x] CHK006 Is "drawn as that service" tied to named diagrams so a reader can compare? [Clarity, Spec §US1 AS4] (Pass: FR-003 and US1 AS5 name the containers and dataflow diagrams, matching lib/diagram/system.js, and the Assumptions record that deployment does not)

## Consistency

- [x] CHK007 Do the actor page's existing `actor Service { ... }` example and the new `service` declaration requirements avoid contradicting each other? [Conflict, Spec §Edge Cases] (Pass: FR-002 and US1 AS2 require the intro to stop calling actors services and internal-component examples to use service; tasks T011 names actor Service and actor PaymentService)
- [x] CHK008 Is the statement that the CLI does not list services consistent between Assumptions and Clarifications? [Consistency, Spec §Clarifications] (Pass: Clarifications and Assumptions both defer listing services in the CLI outputs and summary)

## Acceptance Criteria Quality

- [x] CHK009 Is SC-001's "one click" measurable from a defined starting point? [Measurability, Spec §SC-001] (Pass: SC-001 starts at the language reference section of US1 AS3 and measures one link to the service section)
- [x] CHK010 Is SC-002 scoped to every `service` example in the docs, including ones in the language reference? [Spec §SC-002] (Pass: FR-009 and SC-002 cover every complete example in docs/, which includes the language reference and the new service examples)

## Scenario Coverage

- [x] CHK011 Is there a requirement covering a service that issues no commands and only names a policy worker? [Gap] (Pass: FR-001 requires an example of a service named as a policy worker, and the Edge Cases give it its own example)
- [x] CHK012 Is the case of a command issuer that is undeclared, but named like a service, addressed in the docs requirements? [Gap] (Pass: Edge Cases state an undeclared service-like issuer is still reported as unknown actor and that the docs say to declare it)

## Non-Functional Requirements

- [x] CHK013 Are the project doc rules (one sentence per line, no em dashes) stated as a requirement on all new text? [Spec §FR-009] (Pass: FR-010 requires one sentence per line and no em dashes on every docs page with an automated check)
- [x] CHK014 Is it specified that no new docs page is added, so no docs-site page entry is needed? [Assumption] (Pass: Assumptions keep the service docs as a section of the actor page, so no new docs page or page entry is needed)

## Revision 2026-12-13

- [x] CHK015 Is the decision rule between `actor`, `service` and a system external stated in the spec with a test a reader can apply? [Spec §Actor, service and system external] (Pass: the decision rule section gives an applicable test for each choice (own credentials calling commands, component inside the system, dependency or event pusher in external:))
- [x] CHK016 Are the actor page's introduction and its `actor PaymentService` style examples required to be reconciled with that rule? [Spec §FR-002] (Pass: FR-002 and US1 AS2 require the intro and examples to be reconciled; tasks T011 replaces actor Service and actor PaymentService)
- [x] CHK017 Does FR-003 name only diagrams that actually draw a matching policy worker as a service? [Spec §FR-003, §Assumptions] (Pass: FR-003 names only containers and dataflow, which draw a same-named worker as the service; the Assumptions exclude deployment)
- [x] CHK018 Is it stated how an outside program that calls the system's commands should be modeled? [Spec §Actor, service and system external] (Pass: the actor bullet covers an outside program calling commands with its own credentials, such as a partner API key, and the external bullet covers event-pushing systems)
