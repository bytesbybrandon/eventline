# Research: remove the physical design

## R1: What only the removed diagrams use

`containers`, `dataflow`, `workerBox`, `recorderIndex` and `inlineFeeds` in `lib/diagram/system.js` are used by nothing else.
`people`, `serviceSub`, `workersOf`, `modeOf`, `eventsOf`, `boundaryIndex` and `feeders` stay: the context and deployment diagrams use them.
`lib/model.js` has nothing used only by the removed diagrams.
In `lib/diagram/links.js`, `fromContainers`, `fromDataflow`, their `DERIVE` entries, the board targets into them and each element's `containers` and `dataflow` boxes go; `serviceIndex.serviceBox` stays for deployment.

## R2: Readers of the removed annotations

`lib/commands/boundaries.js` (`shardKey` column), `lib/diagram/board.js` (`shardNote`), and in `lib/diagram/system.js` `containers` (gone), `shardSub` and `cacheOf` (deployment).
`cacheOf` matches any key by `/cache/i`; it goes, so no key containing "cache" is read.

## R3: Coverage to keep

`test/fixtures/links-flow.dsl` exists so `check()` builds a split diagram for an `@link`; it retargets to `context`, which lives in `site/diagrams.js`, agreed with the #197 to #199 lane.
Tests that used containers or data flow only to exercise links, ranges or ids retarget to `context` or the board; tests of the removed diagrams' own drawing go.

## R4: Byte-identical proof

A scratch script draws every guarantee model and example, with the five annotations deleted from the text, in every kept kind and format, without links, before and after; the two outputs are compared byte for byte.

## R5: Bundle budget

`site/diagrams.js` is measured after the build and its budget set to the next 500 bytes above; `site/eventline.js` keeps 62,500.
