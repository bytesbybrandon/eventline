# Research: Recover the parse time the name resolver added

## Where the time and allocation go

- Decision: target allocation in the index and references, and fold the repeat checks into the index.
- Rationale: stubbing `resolve` and `repeats()` on main returns parse to the baseline; heap sampling of `resolve` showed `indexOf` and `Map.set` as the largest allocators; a push onto an empty array reserves 17 slots.
- Alternatives considered: plain (enumerable) writes on references save about 1% but change the JSON; a symbol-keyed record changes `deepStrictEqual` and spread results; a WeakMap side table fails through the kernel's read-only proxy.

## Lazy index

- Decision: out of scope.
- Rationale: flow steps need their kind and context in the JSON, and `repeats()` needs the index, so parse must build it; laziness moves the cost into check and the board.

## Measurement

- Decision: SC-001 is a paired separate-process run of branch against main; the interleaved in-process bench and `scripts/bench.js` are reported without a pass mark.
- Rationale: separate processes show large between-process variance from JIT and GC timing; the interleaved bench is tight but shrinks main's gap, so it may hide this cost.
- Findings: separate-process main +10.3% and prototype +11.2% against the baseline (30 rounds); interleaved main +7.1% and prototype +2.3%; `bench.js` 50x parse main +26.1% and prototype +9.3%.

## Bundle

- Decision: aim for 0 bytes of gzip growth; report any remainder.
- Rationale: perf-only work should not spend bundle room; the prototype adds 243 bytes, mostly comments-free code in `indexOf`, `add` and `repeats()`.

## Entry or array, and a fast path in find

- Decision: always an array per name, and no fast path in `find`.
- Rationale: storing a single entry directly and adding a one-kind fast path cut allocation further (about 650 kB against about 400 kB less than main) but measured no faster than main on the separate-process microbench and cost 176 to 228 bundle bytes; the plain array version measured within about 2% of the baseline and costs 114 bytes.
- Findings (separate processes, 20 rounds, ratio to the baseline): 50x main +10.1% and +8.2%, branch +2.0% and +1.3%; 10x main +6.0%, branch +2.8%.
