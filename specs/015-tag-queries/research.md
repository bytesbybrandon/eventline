# Research: tag queries

## R1: Where tag entries are read

`parseFact` already takes the argument list as one balanced string.
Splitting it with `splitTop` and testing each entry for a leading `#` keeps `sorted(a, b)` whole and finds every tag entry in one pass.
The entry after `#` is read by a `tagEntry(entry, bad)` helper extracted from #83's `parseTags`, so names, the reserved `window` and value forms are checked by one piece of code.
Alternative rejected: a second argument parser for queries, which would let the two rule sets drift.

## R2: Why tags leave `args`

`names()` in `lib/rules/profile.js` splits `args` on commas and takes each part's leading identifier.
Left in `args`, `#pair: sorted(swiperId, targetId)` would yield `targetId` from the second part and quietly feed `unsourced-event-field` a name the command never had.
Taking tag entries out of `args` is what makes this safe; the `#` alone is not enough.
The remaining entries keep written order and are joined with `, `, which is how `squash` already normalizes `args`, so an untagged fact's `args` is unchanged.

## R3: Where a `#` entry is refused

`parseFactList` gains an option that only the `on [...]` call in `parseCommand` sets.
Read model sources, a command's `from [...]` and a policy's `from [...]` call it without the option, and a `#` entry there throws on the statement's line, saying tags are queried only in a command's `on [...]`.

## R4: Consistency scope

In DCB a decision's boundary is the query it reads, enforced at write time by an append condition over the same query.
`hasTagQuery(cmd)` is `cmd.on.some((f) => f.tags)`.
`placementIssues` skips `command-boundary` when it is true, and `modelIssues` fires `boundaries` only when no boundary is declared and no command has a tag query.
The reworded messages change `validate` output for four guarantee fixtures; they are regenerated with `UPDATE_GOLDENS=1` and each is named in the PR.

## R5: Command inputs for `unsourced-tag-query`

Inputs are the command's parameters without `?`, `names()` of its `in` boundary arguments, and its `@dedupe` and `@correlate` keys (`keys()` in `lib/rules/profile.js`), the same sources `unsourced-event-field` uses before it adds fact and read model names.
Names from `on` and `from` are left out because the query is computed before anything is read.

## R6: Board label and Mermaid

`decideLabel` builds `[*, #tags..., window, alias]`; several facts on one arrow already join with `; `.
Mermaid reads `#name;` as an entity, and `q()` already writes `"` as `#quot;`.
A label escape writes `#` as `#35;` before the quote escape; it applies to node, group and edge labels and not to `click` hrefs, so existing links stay byte for byte the same.
DOT and SVG need no escape.

## R7: Editor coloring

The playground `TOKEN` regex colors `@name`; it widens to `[@#]name` in the same group.
The docs site grammar's `annotation` pattern widens the same way.
The modeling app editor has no syntax coloring of its own, so it needs no change.

## R8: `optional-on` suggestion

The suggestion writes `name*(args)`; it gains the tags as `#name: expr` before the remaining `args`.
Tag order relative to plain arguments is not kept in the suggestion, which is a hint and not a rewrite.
