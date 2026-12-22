# Research: Recover the parse time the name resolver added

## Where the time and allocation go

- Decision: target allocation in the index and references, and fold the repeat checks into the index.
- Rationale: stubbing `resolve` and `repeats()` on main returns parse to the baseline; heap sampling of `resolve` showed `indexOf` and `Map.set` as the largest allocators; a push onto an empty array reserves 17 slots.
- Alternatives considered: plain (enumerable) writes on references save about 1% but change the JSON; a symbol-keyed record changes `deepStrictEqual` and spread results; a WeakMap side table fails through the kernel's read-only proxy.

## Lazy index

- Decision: out of scope (Clarification Q1).
- Rationale: flow steps need their kind and context in the JSON, and `repeats()` needs the index, so parse must build it; laziness moves the cost into check and the board.

## Measurement

- Decision: SC-001 is a paired separate-process run of branch against main; the interleaved in-process bench and `scripts/bench.js` are reported without a pass mark.
- Rationale: separate processes show large between-process variance from JIT and GC timing; the interleaved bench is tight but shrinks main's gap, so it may hide this cost.
- Findings: separate-process main +10.3% and prototype +11.2% against the baseline (30 rounds); interleaved main +7.1% and prototype +2.3%; `bench.js` 50x parse main +26.1% and prototype +9.3%.

## Bundle

- Decision: aim for 0 bytes of gzip growth; report any remainder.
- Rationale: perf-only work should not spend bundle room; the prototype adds 243 bytes, mostly comments-free code in `indexOf`, `add` and `repeats()`.
