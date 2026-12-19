# Research: Reject readmodel from [...] with a hint

## Where to detect the pattern

- **Decision**: a `FORMS` entry before the read model form, whose match calls `readsLikePolicy(sc)`: remember the cursor, skip annotations with `parseAnnotations`, test `keywordBracket('from')`, read the list with `balanced()`, test that no `=` follows with `/=(?![=>])/` after skipping whitespace and comments, as the `policy Name =` form does, and put the cursor back.
  So `readmodel from [X] == 1` and `readmodel from [X] => ...` still get the hint, and only a lone `=` makes a read model named `from`.
- **Rationale**: the scanner already reads through whitespace, line breaks, `//` and block comments (`ws()`), so `readmodel // c` then `from [X]` is caught, which the raw-text regular expression at `lib/parser.js:1244` misses.
  `keywordBracket` does not skip annotations, so they are skipped first with the same reader the policy path uses, which only moves the cursor.
  One check covers `readmodel` and `view`, top level, inside a context and after `policy Name =` (which calls `parseOne`).
  A throwaway prototype passed every case of User Stories 1 and 2, and `npm test` failed 5 tests, all expected: `test/parser.test.js:157`, and four that read the `forms.dsl:56` line (the guarantee goldens, board crossings, and the two repeats tests: no arrow back in time, and counts, Mermaid and DOT seeing one element each).
- **Alternatives considered**: checking inside `parsePolicy` when the trigger event is `readmodel` or `view` misses `view from [X]`, which goes to the read model form, and adds a branch to a function already over its CC budget; extending the regular expression cannot skip `//` comments or annotations without re-implementing the scanner.

## The error

- **Decision**: `throw new ParseError(fromHint(word), line)`, with `line` the statement line `parseOne` passes, as `parseExtension` throws its errors (#158); the text is the message and ` (line N)`, with no `, found "..."`.
- **Message**: `"<word> from [...]" is not a statement; <word> declares a read model, as in <word> Name(id) = [event*(id)] => { ... }. To read read models in a policy, write "from [ItemCount(listId)] -> worker -> command()" to act whenever they change, "item-added from [ItemCount(listId)] -> ..." to act on an event, or "every 1 hours from [ItemCount(listId)] -> ..." to act on a schedule`.
- **Rationale**: the order is the owner's (Q2), and the word written is named (Q1).
- **Alternatives considered**: `sc.fail`, which reports the cursor's line, would name line 2 for `readmodel` then `from [` on the next line.

## The read model named from

- **Decision**: the read model form becomes `(w === 'view' || w === 'readmodel') && NAMED.test(rest)`, so `readmodel from [a] = ...` is a read model named `from` (owner confirmed).
- **Rationale**: the new form runs first and takes every text the old exclusion protected, except the `=` case, which was an error on main.

## The rule suggestion

- **Decision**: in `lib/rules/profile.js`, the `automation-reads-event` message leaves out `"<head><event> from [<Pending>] -> ..." or ` when the event is `readmodel` or `view`.
- **Rationale**: that suggestion is now the rejected form (Q3); every other message is byte-identical, so `test/rules.test.js:325` holds.

## Highlighters and completion

- **Decision**: no change.
- **Rationale**: the keyword entries stay as they are (spec FR-006); `readmodel { id } from [Cart] -> w -> go(id)` is not colored by the playground `HEAD` pattern, checked on the current build.

## Performance and size

- **Decision**: bench with `node scripts/bench.js`, alternating main and branch in one window; 50x many-repeat if a cell moves more than 5%.
- **Rationale**: the check runs only when the statement word is `readmodel` or `view`; for a declaration it stops at `keywordBracket('from')`, which fails on the name.
  The bundle grows by the helper and the message, a few hundred bytes at most against about 1,470 bytes of headroom; measured in the PR.

## Compatibility with PR #187 (#69)

- **Decision**: no design change; rebase onto #187 if it merges first.
- **Rationale**: #187 replaces the two `parseFactList(..., VIEW_ID)` calls for `from [...]` in commands and policies with `parseReadFacts`, which rejects a `*` on a read model.
  `readsLikePolicy` reads the list only with `balanced()` and never parses its facts, so it does not touch those call sites.
  A rejected `readmodel from [X*] -> ...` reports this feature's hint, since the new form runs before the policy path; a kept `readmodel { id } from [X*] -> ...` reaches `parsePolicy` and reports #187's error, as any policy does.
