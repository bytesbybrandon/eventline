# Research: the project store

## R1: Reusing eventline's store

`products/eventline/site/app/store.js` is UMD, is not in `eventline-axi`'s `exports` map, and cannot be edited in this lane.
Its public `update` writes only `name` and `practice`, so it cannot write `project`.
Decision: productline reads and writes the record with its own read-merge-write over the same storage keys, and keeps every field it does not own.
The contract tests (FR-008) load eventline's store by relative path, unchanged, on the same fake storage, and check the stored record after each app's writes.
Rejected: importing it from `src/`, which would make the C2 bundle depend on a UMD file outside any package export.

## R2: The parser

archline's `importEventlineDsl` and `decodeDocument` take the eventline parser as an argument.
Decision: the store takes `parse` in its dependencies, and the tests pass `require('eventline-axi/parser').parse`.
This keeps `src/` free of eventline's CommonJS files, as archline's own `src/` is.

## R3: The gate

Probed on 2026-12-25 with `billing.dsl`: `C: InvoiceStatus (10 rps)` gives an error from `parseArch(text, archReferences(draft))` ("InvoiceStatus is a read model; write Q: InvoiceStatus") while `decodeDocument` accepts it.
`cache LateInvoices redis ttl 5m` passes the gate with an `unknown-reference` warning.
Decision: open Architecture in the spec's order (translate, gate, decode), and test both cases.

## R4: Timeline entries

archline's `record` writes an entry only through a decider event, with `at` from its clock as an ISO string; `isEntry` is not exported, so a timeline from a file or storage is checked with `decodeDocument` on a baseline document holding it (`at` as a number is refused, probed).
Decision: at the end of a burst the store calls `createArchline({ clock, ids }).updateModel(before, translated)` on the document opened at the start of the burst, and keeps only the new entry, appended to the stored timeline.
The clock is `{ now: () => new Date(deps.now()).toISOString() }` and ids come from `deps.uuid`.
When the document before the burst has `source: null`, could not be opened, or the new text does not draw, no entry is written; `updateModel` refuses a document with no model (probed), so the document is built again instead.

## R4b: Empty text

`importEventlineDsl` accepts empty and comment-only text, but archline's baseline is a document with `source: null`.
Decision: text whose parse has no `system` and empty lists is an empty model and maps to `source: null`.

## R5: Timers

Decision: `deps.schedule(fn, ms)` returns a cancel function; the history calls it with 2,000 ms after each model edit.
Tests pass a fake scheduler and fire it by hand, so nothing waits on real time.
`flush()` ends a burst at once; C2 calls it on `pagehide` and blur.

## R6: Link encodings

eventline's `#play=` is unpadded base64url of the UTF-8 text, decoded with `\r\n` turned into `\n` (`site/app/session.js`).
archline's `#m=` is padded base64 of the document JSON, opened with `decodeShare`.
Decision: `#play=` is written exactly as eventline writes it, so eventline's `parseAddress` reads it (a contract test checks this); `#share=` uses the same base64url as `#play=`, since it shares the address bar with it.
The spec's store contract was corrected to say so on 2026-12-25; it first said "as archline encodes `#m=`", whose padded alphabet has `+`, `/` and `=`.

## R7: Fingerprint

Decision: a 32-bit FNV-1a hash of the stored `archline.document` string, as an 8-digit hex string, in `productline.v1.meta` as `archline`.
It needs no crypto API and is only a "changed since" check, so collisions cost at most a missed offer.

## R8: Workspace and dependencies

`products/*` is already a root workspace, so the new folder is picked up by `npm install`.
The package is named `productline-project`, so it does not share the root package's name `productline`.
`archline` is private and unpublished, so it is depended on as `"archline": "0.0.1"`, as `products/archline/app` does; a later lane renames it to `archline-axi` 0.1.0 and updates this entry.
`eventline-axi` is a dev dependency as `^1.29.0`, which npm links to the workspace; the registry tarball form its siblings use would not do, because the published package has no `site/`, where the contract tests load eventline's store.
`npm install` regenerates the lockfile; its diff is checked to hold only this workspace, and bin file modes changed by the install are restored.
