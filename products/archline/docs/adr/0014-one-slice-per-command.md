# ADR-0014: Each command decides in its own slice

Status: accepted (2026-12-22)

Spec: [specs/008-command-slices](../../specs/008-command-slices/spec.md)

## Context

`decide` in `src/domain/decider.js` was one switch over all eleven commands, at cyclomatic complexity 30 and CRAP 30.0, the hard ceiling of PERFORMANCE-STANDARDS.md (spec 008, issue #237).
Every new command made that function riskier, and a command's decision and its tests were spread across the switch, helpers and two test files.
The shared architecture guide asks that each use case keep its decision and its Given/When/Then scenarios together, named after the command.

## Decision

- Each command's decision lives in `src/domain/commands/<command>.js`, named after the command in kebab case, with the signature `(state, command, meta)` and the event name constant it records.
- Its scenarios live in `test/commands/<command>.test.js`, the same name, because a test may not sit in the domain layer or in the code shipped to the browser.
- A slice imports the domain only and never `decider.js`; what slices share, `servicesOf`, sits in `src/domain/commands/services.js`.
- `decide` is a dispatcher over a `Map` from command type to decision, so inherited or coerced keys find no decision, as with the old switch.
- `decider.js` keeps `evolve`, `initialState`, `replay` and every export, re-exporting the event name constants from the slices.

## Consequences

- `decide` measures CC 2 and every decision CC 8 or less, within the P0 budget.
- A new command is one slice, one scenario file and one `Map` entry.
- `evolve` is a dispatcher over a `Map` from event name to evolution, at CC 2 (#251).
- The evolutions stay in `decider.js`, because they need `withArch`, and a slice never imports `decider.js`; moving them into their slices means moving `withArch` out first.
