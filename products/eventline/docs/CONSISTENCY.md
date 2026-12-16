# Consistency

A command decides from what it reads, and the decision is only as good as that read.
This page follows three models from the read, to the guarantee the store gives, to what the caller sees, then follows the username across [two regions](#regions):

- a dating app's swipe right, where a mutual swipe shows the match at once and is recorded exactly once, even when both people swipe at the same moment
- a username that only one person can claim
- a daily swipe limit, checked in the same decision as the match

Each of the three is a file in [`examples/`](../examples), and each checks with no errors or warnings under every profile:

```bash
npx -y eventline-axi validate examples/swipe-right.dsl --profile eventmodeling
npx -y eventline-axi diagrams examples/swipe-right.dsl -o diagrams
```

On the docs site each model is followed by its event model board.
On GitHub, draw the boards with the `diagrams` command above.

The syntax is in the [language reference](./LANGUAGE.md); this page explains why each piece is there.

## Reads

### What the write side reads

A command reads events in `on [...]` and decides from them.
It should not decide from a read model that is updated after its events, because such a read model can lag behind them.

The smallest case is a username that only one person may claim:

```eventline
actor user
event username-claimed { username, userId }
boundary Username(username)

user -> claimUsername(username, userId) in Username(username) @conflict(retry=1)
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
```

<!-- board: username -->

`claimUsername` reads every `username-claimed` for the name as a `*` fact, which is an [absence check](./LANGUAGE.md#absence-checks): it may find none.
If it finds one, the name is taken.
The read is the boundary `Username(username)`, the stream of events for that one name.

### The lagging read model trap

It is tempting to look the name up in a read model instead, such as a `Usernames` view declared `@update(async)` and read with `from [Usernames(username) as taken]`, guarded by `taken.userId`.
`validate` warns:

```console
$ npx -y eventline-axi validate usernames-from-view.dsl
validate: 2 issue(s)

issues[2]{severity,rule,message,line}:
  warn,lagging-guard,"Command ""user -> claimUsername"" decides ""taken.userId"" from read model ""Usernames"", which may lag its events, so two requests can both pass. Read the events with a * fact in on [...] and branch on count(...), or mark the read @strong if Usernames is updated in the same write",5
  info,boundaries,"No boundary declared and no command queries events by tag or states an append condition; state a boundary, a tag query or an append condition to give commands a consistency scope",
```

Two people can both claim the name before the projector writes the first claim.
Read the events, as the model above does, or make the read model current with the write.
A read model declared [`@update(inline)`](./LANGUAGE.md#update-modes) is updated in the write's own transaction, and a read marked `@strong` must see every committed write; either clears [`lagging-guard`](./RULES.md#lagging-guard).

### Reading by stream: the pair stream

A swipe right needs the swipes between two people.
The classic way gives every pair its own stream, keyed by a `pairId` the app derives from the two ids:

```eventline
actor user
event swiped-right { pairId, swiperId, targetId }
event pair-matched { pairId, swiperId, targetId }
boundary Pair(pairId)

user -> swipeRight(pairId, swiperId, targetId) in Pair(pairId) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right)
  on [swiped-right*(pairId) as pairSwipes]
  --[liked(pairSwipes, targetId)]--> [swiped-right { pairId, swiperId, targetId }, pair-matched { pairId, swiperId, targetId }]
  --[default]--> [swiped-right { pairId, swiperId, targetId }]
```

<!-- board: swipe-right-pair-stream -->

`swipeRight` reads the pair's swipes, and if the other person already liked the swiper it records the match.
The stream is the boundary: the decision sees the pair and nothing else.

### Reading by tags: DCB

With [Dynamic Consistency Boundaries](./EVENT-MODELING.md#dcb-how-big-a-decision-is) there is no fixed stream.
An event declares the [tags](./LANGUAGE.md#tags) a store keeps for it with `@tags`, and a decision reads by those tags with [tag queries](./LANGUAGE.md#tag-queries):

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right) @position
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @query(returns=list) @update(async)
  @awaits(swipeRight)
```

<!-- board: swipe-right -->

`swiped-right` carries a `pair` tag, the two ids sorted so both directions share it, and a `swiper` tag.
The decision reads two queries: the pair's swipes as `pairSwipes`, and the swiper's swipes in the last day as `today`.
The tag queries are the boundary, so one decision reads across what would be many streams.

## Guarantee

### Append conditions

A store keeps a decision consistent with its [append condition](./LANGUAGE.md#append-conditions): the write fails if an event matching the condition was appended after the decision read.
The pair stream gets one from `in Pair(pairId)`, an expected version on the stream.
The DCB model narrows its condition with `@append(#pair)` to the pair query.

When two people swipe on each other at the same moment, both decisions read no earlier swipe from the other.
The first write succeeds.
The second write fails, because a `pair` event was appended after it read.
`@conflict(retry=3)` runs the whole decision again; this time it reads the other swipe and records `pair-matched`.
So the match is recorded exactly once, by whichever write came second.

The username model works the same way: of two simultaneous claims, one write fails on the stream's expected version, retries, reads the first claim and is refused `TAKEN`.

### The daily limit

The daily limit counts `today` in the same decision as the match.
In `examples/swipe-right.dsl` the append condition leaves `today` out, so the swiper's swipes on other people never make this write fail.
The price is that two swipes at the same moment can both pass the count, so the limit may overshoot by a few swipes.
[`guard-outside-append`](./RULES.md#guard-outside-append) warns about exactly that, and the model accepts it with `@accept` and a reason.

When the limit must be exact, put `today` in the condition:

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair, today) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right) @position
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @query(returns=list) @update(async)
  @awaits(swipeRight)
```

Now any swipe by the same swiper appended after the read makes the write fail and retry, so the count is always current.
The cost is more retries for someone who swipes fast, and every retry reads again.
Choose the relaxed limit when a few extra swipes do no harm, and the strict one when the limit is a promise.

### Pair stream or tags

| Aspect | Pair stream | DCB tags |
|---|---|---|
| Reads | the pair's swipes | the pair's swipes and the swiper's swipes today |
| Boundary | `in Pair(pairId)` | the tag queries in `on [...]` |
| Append condition | expected version of the pair stream | `@append(#pair)`, or `@append(#pair, today)` for an exact limit |
| Daily limit in the same decision | no: the swiper's other swipes are in other streams | yes |

A pair stream cannot see the swiper's swipes on other people, so a limit there needs a second stream per swiper and a second decision, or a lagging read model.
Tags let one decision read both, and the append condition says which of them must not change under it.

An `@append` or `@conflict` that names nothing the command reads is an [`unknown-append-item`](./RULES.md#unknown-append-item) error.

## Caller

### The response

A write knows its result at once.
[`@returns`](./LANGUAGE.md#responses) says what the caller receives: `Match` when the match branch ran, otherwise the `swiped-right` event.
So the swiper sees "It's a match" from the write itself, without waiting for any read model.

When the decision records nothing, the caller still gets an answer:

- a refusal returns its code, `DAILY_LIMIT` or `TAKEN`, and no position
- a write that fails on a conflict after all its `@conflict(retry=N)` runs returns the conflict

### Reading your own write

`Matches` is declared `@update(async)`: a projector updates it after the write, so it can lag.
To let the swiper see the new match in the list at once, [`@position`](./LANGUAGE.md#read-your-own-writes) on `swipeRight` returns the store's position with the response, and `@awaits(swipeRight)` on `Matches` lets a query carry that position and wait until the projection has reached it.

This is not `@strong`.
A position wait makes the read current up to the caller's own write, not other callers' writes.
`@strong` needs a read model updated inline.

[`unknown-await`](./RULES.md#unknown-await) is an error when the awaited command does not state `@position`, and [`unrelated-await`](./RULES.md#unrelated-await) warns when the read model folds none of the events that command records.
[`inline-await`](./RULES.md#inline-await) warns when the read model is declared `@update(inline)`, because an inline read model is already current when the write returns.

## Regions

### PACELC

PACELC was defined by [Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story", IEEE Computer 45(2), 2012](https://doi.org/10.1109/MC.2012.33).
It reads: if Partition then Availability or Consistency, Else Latency or Consistency ([Golab, "Proving PACELC", ACM SIGACT News 49(1), 2018](https://doi.org/10.1145/3197406.3197420)).
It captures that the trade-off is often made even while the network is reliable, not only during a partition ([Golab, "Proving PACELC", ACM SIGACT News 49(1), 2018](https://doi.org/10.1145/3197406.3197420)).
Golab gives PACELC a formal treatment, building on Gilbert and Lynch's formal proof of CAP ([Golab, "Proving PACELC", ACM SIGACT News 49(1), 2018](https://doi.org/10.1145/3197406.3197420)).
eventline states both choices in the model, per write scope and per read, not as one label for the whole system.

| Choice | When | What the model states |
|---|---|---|
| Else: latency or consistency | regions can reach each other | each read's stance, [`@strong`, `@eventual` or `@fresh<d>`](./LANGUAGE.md#update-modes), and each read model's [`@update(inline)` or `@update(async)`](./LANGUAGE.md#update-modes) |
| Partition: availability or consistency | regions cannot reach each other | each write scope's [`@split(refuse)` or `@split(accept)`](./LANGUAGE.md#split-choice) |

eventline derives no PA/EL or PC/EC label: a boundary can mix `@strong` and `@eventual` reads, and a label would be a guess the model does not state.
`@replication(...)`, which some pages show, is a free annotation that nothing checks; state the partition choice with `@split`.

### The username across two regions

Deploy the username model in two regions and let the `Username` boundary accept writes while the regions are cut off from each other, with `@split(accept)`.
`validate` warns:

```console
$ npx -y eventline-axi validate username-regions.dsl
validate: 1 issue(s)

issues[1]{severity,rule,message,line}:
  warn,split-guard,"Command ""user -> claimUsername"" rejects TAKEN on ""count(username-claimed) > 0"" from ""username-claimed"", but boundary Username accepts writes during a split across 2 regions, so each region can pass the check on its own. State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason.",9
```

Each region counts only the claims it has seen, so two people can claim the same name, one in each region, until the regions reconnect.
A name claimed once needs the boundary to refuse writes it cannot agree on:

```eventline
system Accounts {
  region: eu, us
}

actor user
event username-claimed { username, userId }
boundary Username(username) @split(refuse)

user -> claimUsername(username, userId) in Username(username) @conflict(retry=1)
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
```

The deployment diagram captions each `Username` shard box "in 2 regions · refuses writes when cut off".
Keeping the boundary in one region with `@cost(regions=1)` also clears [`split-guard`](./RULES.md#split-guard).
A limit that may overshoot, such as the daily swipe limit, can accept writes during a split and say so with `@accept(rule="split-guard", reason="...")`.
A command with no boundary, such as `swipeRight`, states `@split` on itself.
