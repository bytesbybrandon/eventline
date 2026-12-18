# Requirements Checklist: Fix the engine correctness findings

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does every finding listed in issue #12 (F1 to F8, Q1, Q2, Q3, Q5, Q6, Q7, Q8, Q10, Q13, Q14) map to at least one acceptance scenario or requirement? [Completeness, Spec §SC-001]
- [x] CHK002 Are the three owner decisions each reflected in a requirement, not only in Clarifications? [Completeness, Spec §FR-008, §FR-011, §FR-014]
- [x] CHK003 Is the ownership rule for read models complete, including read models with no recorded events and ties? [Completeness, Spec §US3 AC4, Edge Cases]

## Clarity

- [x] CHK004 Is "the service that owns" a command defined for monolith, microservices, units and the core service? [Clarity, Spec §FR-005]
- [x] CHK005 Is the cache placement unambiguous for monolith and microservices, with and without read models, and with read-heavy replicas? [Clarity, Spec §US2 AC3, AC4]
- [x] CHK006 Is how the burst consumer relates to its writer's service (one box, a separate box, a group) stated? [Clarity, Spec §US2 AC5]
- [x] CHK007 Is "automation" defined enough to label and trace it (name, kind, refs)? [Clarity, Spec §FR-003, Key Entities]

## Consistency

- [x] CHK008 Do the bus rules (FR-008, FR-009) agree with the outbox relay rule from ADR-0009 and the monolith exception? [Consistency]
- [x] CHK009 Does FR-004 (no invented arrows) agree with the edges requirements add (load balancer, cache, queue, replicas, autoscaling)? [Consistency, Spec §FR-004, §FR-007]
- [x] CHK010 Does a unit's fixed count applying to each member agree with ADR-0009 and the `.arch` scale semantics? [Consistency, Spec §US3 AC5]

## Acceptance Criteria Quality

- [x] CHK011 Can SC-002 and SC-003 be checked mechanically over every recording? [Measurability, Spec §SC-002, §SC-003]
- [x] CHK012 Is "failed before the fix" in SC-001 verifiable from the PR's history? [Measurability, Spec §SC-001]

## Scenario Coverage

- [x] CHK013 Are both persistences and both topologies covered for each bus, cache and burst rule? [Coverage]
- [x] CHK014 Are the interactions between units, groups and fixed counts covered? [Coverage, Edge Cases]

## Dependencies and Assumptions

- [x] CHK015 Are the deferred findings (Q9, Q11, `readmodel from`) recorded as out of scope with where they go next? [Assumption]
