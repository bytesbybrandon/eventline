# Docs Requirements Checklist: service declaration

**Purpose**: test whether the documentation requirements for `service` are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all observable effects of declaring a service listed (attribution of issued commands, system diagram node, policy worker identity)? [Spec §FR-003] (Pass: FR-003 lists all three effects: attribution instead of unknown actor, service node in the system diagrams, policy worker drawn as the service)
- [x] CHK002 Is the required content of the actor page section enumerated (form, attributes, example, choice guidance)? [Spec §FR-001] (Pass: FR-001 enumerates form, free-form attributes, an example and choice guidance)
- [x] CHK003 Is the location of the language reference mention specified precisely enough to place it? [Spec §FR-002] (Pass: FR-002 places it where the language reference introduces actors and system context, which is the single section 6 of docs/LANGUAGE.md; plan names section 6)
- [x] CHK004 Is it stated what the docs say about service attributes having no defined meaning? [Assumption] (Pass: Assumptions state attributes are free-form with no defined meaning and that the docs say so; FR-001 repeats free-form attributes)

## Clarity

- [ ] CHK005 Is the guidance for choosing `service` versus `actor` required to state a decision rule rather than a description? [Clarity, Spec §FR-001] (Open: FR-001 asks only for guidance; the decision rule (internal software the system runs versus people and outside callers) exists only in tasks T003; move it into spec FR-001)
- [ ] CHK006 Is "drawn as that service" tied to named diagrams so a reader can compare? [Clarity, Spec §US1 AS4] (Open: US1 AS4 and FR-003 say the system diagrams without naming views; in lib/diagram/system.js only the containers and dataflow views draw the worker as the service, the deployment view still draws an async worker; name containers and dataflow in spec FR-003 and US1 AS4 (research R6 already does))

## Consistency

- [ ] CHK007 Do the actor page's existing `actor Service { ... }` example and the new `service` declaration requirements avoid contradicting each other? [Conflict, Spec §Edge Cases] (Open: the Edge Case only says a model with actor Service keeps parsing; nothing requires reconciling the existing actor page intro (actors are people, services and systems), the actor Service example and the PaymentService anti-pattern example, or LANGUAGE.md section 6 wording, with the new choice rule; add a requirement to spec FR-001 or Edge Cases)
- [x] CHK008 Is the statement that the CLI does not list services consistent between Assumptions and Clarifications? [Consistency, Spec §Clarifications] (Pass: Clarifications and Assumptions both defer listing services in the CLI actors and parse outputs and the summary to a later change)

## Acceptance Criteria Quality

- [x] CHK009 Is SC-001's "one click" measurable from a defined starting point? [Measurability, Spec §SC-001] (Pass: starting point is the language reference section named by FR-002, and the measure is one link to the service section)
- [x] CHK010 Is SC-002 scoped to every `service` example in the docs, including ones in the language reference? [Spec §SC-002] (Pass: FR-004 and SC-002 cover every service example in the docs, which includes the language reference; tasks T002 scans both ACTORS.md and LANGUAGE.md)

## Scenario Coverage

- [ ] CHK011 Is there a requirement covering a service that issues no commands and only names a policy worker? [Gap] (Open: only tasks T003 asks for an example naming a policy worker; the spec has no scenario for a service that issues no commands, and T002 asserts only on commands; add it to spec US1 acceptance scenarios or FR-004)
- [ ] CHK012 Is the case of a command issuer that is undeclared, but named like a service, addressed in the docs requirements? [Gap] (Open: no requirement says what the docs tell a reader whose undeclared issuer looks like a service (it is still reported as an unknown actor and drawn as an undeclared actor); add an edge case or a sentence to FR-003)

## Non-Functional Requirements

- [x] CHK013 Are the project doc rules (one sentence per line, no em dashes) stated as a requirement on all new text? [Spec §FR-009] (Pass: FR-009 requires one sentence per line and no em dashes on all docs changes)
- [x] CHK014 Is it specified that no new docs page is added, so no docs-site page entry is needed? [Assumption] (Pass: Assumptions put the service docs in the existing actor page so no docs-site page entry is needed; plan Constitution Check V repeats it)

## Revision 2026-12-13

- [ ] CHK015 Is the decision rule between `actor`, `service` and a system external stated in the spec with a test a reader can apply? [Spec §Actor, service and system external]
- [ ] CHK016 Are the actor page's introduction and its `actor PaymentService` style examples required to be reconciled with that rule? [Spec §FR-002]
- [ ] CHK017 Does FR-003 name only diagrams that actually draw a matching policy worker as a service? [Spec §FR-003, §Assumptions]
- [ ] CHK018 Is it stated how an outside program that calls the system's commands should be modeled? [Spec §Actor, service and system external]
