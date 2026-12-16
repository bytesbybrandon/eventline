# Research: the split choice

## R1: How the parser reads @split

- **Decision**: a `splitFrom(ann, line)` helper beside `updateFrom`, using `takeOnce` and the annotation's `raw` text, returning `{ split }` or `{}`; `SPLIT_FORM = 'Write the split choice once as @split(refuse) or @split(accept)'`.
  `parseBoundary` spreads it into the boundary; `parseCommand` first throws the FR-004 placement error when `cmd.boundary` is set and `'split' in cmd.annotations`, then spreads `splitFrom` into the command.
- **Rationale**: `updateFrom` already gives the exact behaviors the spec needs: a bare `@split` parses as `true` and an angle form as a string, so neither has `raw` and both hit `SPLIT_FORM`; a repeat hits `takeOnce`'s "written more than once" suffix; `{}` when absent keeps JSON unchanged.
- **Alternatives considered**: reading `positional(v)` like `@conflict(fail)`; rejected because `@split(refuse, accept)` would need its own length check and `raw` already rejects it.

## R2: Where the region count lives

- **Decision**: move `regionCountOf` from `lib/diagram/system.js` to `Model.regionCount(statement, all)` in `lib/model.js`, unchanged in body (`@cost(regions=n)` capped at `all`, else `all`), and read it for a boundary or a boundary-less command.
- **Rationale**: one implementation for the rule and the diagram (principle III); the rule pass should not import diagram code; the function already takes any statement with `annotations`.
- **Alternatives considered**: exporting it from `system.js`; rejected because `lib/rules/` does not depend on `lib/diagram/` today.

## R3: What split-guard reads

- **Decision**: `splitIssues(model)`; returns `[]` when the system block declares fewer than two regions; builds one `Map` of boundary name to its declarations; for each command, the scope is its boundary's declarations (by name) or the command itself; it continues only when one of them has `split === 'accept'` and `Model.regionCount(it, n) >= 2`; the read names are each `on [...]` fact's name and alias and each `from [...]` fact's name and alias; the first branch with `reject` whose guard names one of them, by the existing `names(guard, word)` helper, gives one finding on the command line.
- **Rationale**: reuses the whole-word matcher `lagging-guard` and `guard-outside-append` use; the region check runs before any guard scan, so models without `@split(accept)` pay one `Map` build.
- **Message**: `Command "<actor -> name>" rejects <CODE> on "<guard>" from "<fact>", but <scope> accepts writes during a split across <k> regions, so each region can pass the check on its own. State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason.`, where `<scope>` is `boundary <B>` or `the command`.
- **Duplicate boundary names**: the map holds every declaration of a name, as `boundaryIndex` in `lib/diagram/system.js` does; the scope counts as accepting when any declaration of that name states `@split(accept)` and runs in two or more regions, so a repeated name never hides a finding.

## R4: Caption and listings

- **Decision**: `shardSub` adds `${b.split === 'refuse' ? 'refuses' : 'accepts'} writes when cut off` as the last element when `b.split` is set; the existing `filter(Boolean).join(' · ')` places it after the region text.
  `boundaries` adds `split` after `shardKey` and `commands` adds `split` after its last column, each only when `model.boundaries.some((b) => b.split)` or `model.commands.some((c) => c.split)`, as `commands` does for `returns`.
- **Rationale**: no new code path for models without `@split`; the caption order follows the spec's FR-007 example.

## R5: Sources for the PACELC section

- **Decision**: the section defines PACELC and cites only Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story", IEEE Computer 45(2), 2012, after checking its DOI page and that the paper defines the PA/EL, PC/EC choices as the section states; no product classification and no quotation.
  If the DOI page cannot be reached and checked during the build, the section names PACELC without citing a paper.
- **Rationale**: FR-011 bars unchecked claims; the mapping of eventline annotations needs only the definition, and Kleppmann's and Brewer's arguments are not needed to place the annotations.

## R6: How the docs show the finding

- **Decision**: in `docs/CONSISTENCY.md`, the `@split(accept)` model appears inside a `console` block as `validate` output on a scratch file, as "The lagging read model trap" does; the `@split(refuse)` model is a normal eventline block and checks clean under every profile.
- **Rationale**: `test/consistency-guide.test.js` requires every model block on that page to be free of errors and warnings, and `console` blocks are not model blocks.

## R7: Bundle cost

- **Decision**: measure after build; expected 600 to 900 bytes gzip (the assessment's estimate), against 10,752 bytes of headroom.
- **Rationale**: the catalogue text ships in the bundle; the rule's why and fix are kept to two sentences each.
