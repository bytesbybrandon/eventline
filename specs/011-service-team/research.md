# Research: service team

## R1: Where `team` is read

- **Decision**: `serviceTeam(service)` in `lib/summary.js`: `typeof team === 'string' ? team.trim() : ''`.
- **Rationale**: the parser stores a bare `{ team }` as `true` and `{ team: }` as `''`; both count as no team (FR-007). One helper keeps `actors`, `parse` and the diagrams in agreement (Principle III).
- **Alternatives**: reading `attributes.team` inline at each site, rejected because the bare case would be handled three times.

## R2: `team` leaves `attributes`

- **Decision**: `serviceAttributes` skips the `team` key, whatever its value.
- **Rationale**: owner decision; a bare `team` is no team and is not shown elsewhere either.

## R3: One box for a service that is also a worker

- **Decision**: in `containers` and `dataflow`, the worker loop looks up the box `people()` made for a declared service; if found, it sets that box's line with `serviceSub(svc, schedule)` and adds no box. In containers the box id is pushed into the system group.
- **Rationale**: today containers pushes a second `service:<slug>` box and dataflow keeps the first box's `service` line without the schedule. Reusing one box keeps every arrow, which already uses that id.
- **Alternatives**: building the service line in `people()` with the schedule, rejected because `people()` does not know workers and is also used by `context`, which shows no schedule.

## R4: The schedule wording

- **Decision**: a declared service shows `runs <schedule>` in both containers and dataflow (`team payments, runs every 1 days`); an undeclared worker keeps today's `runs <schedule>` in containers and `process, <schedule>` in dataflow.
- **Rationale**: owner decision for services; workers stay as today (FR-011).

## R5: Version and release note

- **Decision**: minor, set at merge; the release note names the two `team` columns and says `team` moved out of `attributes`.
- **Rationale**: owner decision (FR-010).

## R6: Performance

- **Decision**: run `node scripts/bench.js` before and after; the PR carries both tables.
- **Rationale**: `context`, `containers` and `dataflow` are P0 under `PERFORMANCE-STANDARDS.md`.
