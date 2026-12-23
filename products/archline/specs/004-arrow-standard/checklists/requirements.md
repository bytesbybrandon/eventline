# Requirements Checklist: Adopt the Dyad arrow standard

**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Is the set of pull edges complete for every edge kind archline draws today? [Completeness, Spec §FR-001]
- [x] CHK002 Does the spec agree with the Dyad standard (commit 18ff650, ENGINE-CHANGES.md "Edge direction") wherever archline draws the same edge? [Consistency]
- [x] CHK003 Is cache-aside specified for both topologies, with and without read models, light and read heavy, in either order? [Completeness, Spec §US2]
- [x] CHK004 Are the labels (`read, fill`, `fill`, `<write>, read on miss`, `read on miss`, `outbox events`) unambiguous? [Clarity]
- [x] CHK005 Can SC-001 and SC-002 be checked mechanically over every recording? [Measurability]
- [x] CHK006 Do the existing whole-recording checks (one cache source, data ownership) have stated replacements under cache-aside? [Consistency, Spec §FR-006]
