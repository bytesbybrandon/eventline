# Requirements Checklist: Adopt the Dyad engine

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is "every engine capability the workbench engine offers" enumerated, so a reviewer can tell when FR-001 is met? [Completeness, Spec §FR-001, US1]
- [x] CHK002 Is every command and every refusal code the adopted engine has listed or referenced? [Completeness, Spec §FR-004, US4]
- [x] CHK003 Is it unambiguous which documents open and which are refused, with no upgrade path? [Completeness, Spec §FR-003, US3]
- [x] CHK004 Is the scenario surface in User Story 2 complete for requirements in microservices (per-store caches, replicas and burst queues)? [Completeness, Spec §FR-005]

## Clarity

- [x] CHK005 Is "the same results for the same inputs" defined, including how generated ids and times are excluded? [Clarity, Spec §FR-001, SC-001]
- [x] CHK006 Is how recordings are compared in SC-003 and Key Entities defined? [Clarity, Spec §SC-003]
- [x] CHK007 Is the adopted version pinned unambiguously (commit, and whether uncommitted workbench changes are included)? [Clarity, Assumptions]

## Consistency

- [x] CHK008 Do FR-009's principle exemptions match the Assumptions (kernel, dependency direction, stable ids)? [Consistency, Spec §FR-009]
- [x] CHK009 Is User Story 6's "works as it does today" consistent with documents now being the current version? [Consistency, Spec §FR-007, US6]

## Acceptance Criteria Quality

- [x] CHK010 Can SC-001 be measured without running the workbench UI? [Measurability, Spec §SC-001]
- [x] CHK011 Is SC-005's "marked intended or fixed" tied to an owner decision? [Measurability, Spec §SC-005]

## Scenario Coverage

- [x] CHK012 Are the edge cases (orphaned groupings, colliding names, no contexts, bus and outbox) each tied to an acceptance scenario or recorded scenario? [Coverage, Edge Cases]
- [x] CHK013 Is the failure path for a share link or saved document with broken `.arch` text covered? [Coverage, Spec §FR-003]

## Dependencies and Assumptions

- [x] CHK014 Is the dependency on the workbench repository's availability and the engine freeze stated as an assumption with an owner? [Assumption]
- [x] CHK015 Is eventline 1.22.0's behavior that the engine relies on (services, readmodel keyword) identified? [Dependency, Spec §FR-006, §FR-006a]
