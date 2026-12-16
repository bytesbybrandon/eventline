# specflow run: append-condition

- Process: sdd
- Request: State a command&#x27;s append condition and what happens on a conflict

Depends on #84.

The DCB guarantee comes from the append condition: the write fails if an event matching the decision&#x27;s query was appended after the decision read.
When two people swipe on each other at the same moment, one write fails, retries, sees the other swipe, and records the match exactly once.
A model cannot state this today, so it cannot claim the guarantee or show where it holds.

Add an optional append condition to a command.
Its default is the decision&#x27;s own query from &#x60;on [...]&#x60;, and it may be narrowed or widened, for example &#x60;@append(pair)&#x60; to ignore the swiper&#x27;s daily-limit query.
Let the command state what happens on a conflict: retry (with a bound) or fail to the caller.
Check that the append condition covers every query a guard relies on, and report a guard that reads a query outside it.

Decide in the spec:
- the syntax for the condition and for conflict handling
- whether a classic &#x60;in Name(key)&#x60; decision implies an expected-version condition on its stream
- how a diagram or the board marks a protected decision

- Feature directory: specs/016-append-condition
- Convergence rounds: 1
