# Shape: incorporate PACELC into eventline

- Slug: pacelc
- Date: 2026-12-14
- Recommended option: B, a stated split behavior with one check

## Options

### A. Docs only: map today's annotations onto PACELC (smallest thing that could work)

- Sketch: a short section, placed in the consistency guide once #90 lands, explains PACELC and places each existing annotation on it.
  The "else" half maps to read stances and `@update`; the partition half is described as something the model cannot yet state.
  The glossary and system context pages stop presenting `@replication(...)` as if it were checked.
- Appetite: small (a day or two).
- Trade-offs: no language, bundle or rule cost, and it fixes misleading docs.
  It does not let a model record the partition choice, so the uniqueness mistake stays invisible.
  It risks overlapping #90's scope.
- Rabbit holes: quoting system classifications that were not checked against Abadi 2012; turning the section into a CAP tutorial.

### B. A stated split behavior on the write scope, with one check (recommended)

- Sketch: a modeler states what writes do when regions lose contact: refuse, staying consistent, or accept, reconciling later.
  The statement sits on a boundary, and a command that scopes by tag query and has no boundary can state it on itself.
  With no statement nothing changes.
  When a write scope that runs in two or more regions accepts writes during a split, and one of its commands rejects based on history it reads, `validate` warns that two regions can both pass that check.
  The `boundaries` listing and `parse -f json` show the stated behavior, and the deployment view adds it to the shard box's caption, because the model states it.
  The docs mapping from option A ships with it, with the partition half now stated.
  Illustrative syntax, with the name still open (see Assumptions):

  ```text
  // fragment: username claim, two regions, availability during a split
  system Accounts {
    region: eu, us
  }
  actor user
  boundary Username(username) @split(accept)

  user -> claimUsername(username, userId) in Username(username)
    on [username-claimed*(username)]
    --[count(username-claimed) > 0]--> reject TAKEN
    --[default]--> [username-claimed { username, userId }]
  ```

  This warns once on `claimUsername`: it rejects `TAKEN` from `username-claimed`, but `Username` accepts writes during a split, so the two regions can each accept the same name.
  The fixes it names are `@split(refuse)`, keeping the boundary in one region with `@cost(regions=1)`, or `@accept` with a reason.
  With `@split(refuse)` there is no finding, and the deployment caption reads "by username · in 2 regions · refuses writes when cut off".

  ```text
  // fragment: dating swipe, no boundary, statement on the command
  user -> swipeRight(swiperId, targetId) @append(#pair) @split(accept)
    on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
    --[count(today) >= 100]--> reject DAILY_LIMIT
    --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
    --[default]--> [swiped-right { swiperId, targetId }]
  ```

  This warns on `DAILY_LIMIT`, which the model already accepts as a soft limit, so one more `@accept` reason covers it.
  Checks it enables, illustratively: a parse error for an unknown value or a repeated statement; one core warn for a reject decided from read history in an accept scope across two or more regions.
- Appetite: medium-small (about a week), sequenced after #124.
- Trade-offs: wins the partition half as stated model text, catches the uniqueness mistake, and draws only what is stated.
  Gives up nothing existing: models without the statement are unchanged.
  Costs bundle bytes: #86 added 1,447 bytes gzip and #88 added 1,283 bytes, and with one rule instead of two this is likely 600 to 900 bytes against 797 bytes of headroom, so it waits for #124.
  Risk: a new annotation name next to `@partition(shardKey=...)` can confuse; the name is an owner decision.
- Rabbit holes: a check for branches that are not rejects, such as the swipe match that two regions can each miss; any check that needs to know which region serves a read; interpreting `@replication`.

### C. Derived classification label, such as "PA/EL", in a listing and on the deployment view

- Sketch: eventline computes a PACELC label per boundary or per system from what the model already states and prints and draws it.
- Appetite: medium (one to two weeks).
- Trade-offs: no new syntax.
  The partition letter cannot be derived, because nothing in a model states it, so the label would be a guess.
  The "else" letter is stated per read, and one boundary can mix `@strong` and `@eventual` reads, so a single letter is not well defined.
  Drawing a derived label conflicts with the rule that a diagram draws only what the model states.
  Whole-system labels are criticized in the literature as misleading.
- Rabbit holes: inventing precedence rules to collapse mixed reads into one letter; the deployment view's existing "Inferred:" note becoming a precedent for guessing.

### D. Do nothing, or model replication fully

- Sketch: either leave the issue closed, or model replication topology: `@replication(mode, lag)`, leaders, failover and the region each read is served from.
- Appetite: none, or large (months).
- Trade-offs: doing nothing keeps the misleading `@replication` docs and the invisible uniqueness gap.
  Full replication modeling would enable checks such as a `@strong` read served from a replica region, but needs a region-of-read concept the language lacks and would blow the bundle budget.
- Rabbit holes: failover semantics, quorum math, lag budgets.

## Recommendation

Recommend option B, which also carries option A's docs mapping.
It meets the goals: the choice becomes model text where the write scope is stated, the uniqueness mistake is flagged, listings and the deployment view show only what is stated, and the docs give the PACELC mapping.
It meets the success metrics by keeping unannotated models byte-identical and adding one rule, provided the build waits for #124's headroom.
If #124 recovers too little headroom, ship option A first and hold B.

## Out of Scope

- Region of a read or command, replication topology, leaders, failover and lag bounds.
- Any derived or whole-system PACELC label, drawn or printed.
- Interpreting `@replication`.
- A check on non-reject branches that a split can make two regions miss; noted as follow-up.
- Changes to existing annotations, read stances or rules.
- Edits to docs/CONSISTENCY.md while #90 is open.

## Assumptions to Validate

- The name of the statement: `@split(refuse|accept)` is a placeholder, chosen to avoid the existing `@partition(shardKey=...)`.
- Attaching on a boundary with a command-level statement for boundary-less commands covers the models people write.
- A reject branch whose guard names a fact the command reads is the right trigger, reusing the helpers `lagging-guard` and `guard-outside-append` use.
- "Runs in two or more regions" can reuse how the deployment view counts a boundary's regions (`@cost(regions=n)`, else every declared region).
- #124 recovers enough bundle headroom for one parsed annotation, one rule and two labels.
- The recalled system classifications hold when checked against Abadi 2012 before the docs quote them.
