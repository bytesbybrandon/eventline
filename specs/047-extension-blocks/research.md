# Research: extension blocks

## R1: Reading the block

Decision: `balanced(braces)` with a braces-only mode, wrapped by `raw(braces)`, which slices `sc.orig` between the brackets.
Rationale: strings, the `//` guard, masked block comments and the `Unclosed` message are shared with every other bracket region, so the block's end follows the same rules everywhere; `sc.orig` keeps comments, which the scanner's masked text does not.
Called without the flag, `balanced()` runs the same branches as today, so its output is unchanged for every caller.
Alternatives: a separate scanner for blocks (a second copy of the string and comment rules to keep in step); counting every bracket kind, as the issue first proposed (the owner chose braces only, so a stray `)` in a tool's text does not end the block).

## R2: The comment scanner

Decision: `lib/comments.js` recognises the `extension ns {` head in its token patterns, at the top level and in a context body, and reads the block with a braces-only pattern through the same `brackets()` loop.
Rationale: block comments are found before the parser runs; if the scanner counted `(` and `)` inside a block, a stray `)` would end its region early and a later `/*` could read as unclosed, or a stray `(` would hide a later comment.
The head is a lookahead on the word, so `extension:` as a context attribute still reads as an attribute.
Measured on a prototype: a block holding `note see 1) here /* c } */` followed by a top-level block comment parses, and the existing block comment tests pass unchanged.

## R3: Written order of inline annotations

Decision: `namespacedAnnotation()` sets a non-enumerable `at` (the offset of the `@`) on each entry; the Node side sorts inline entries by `at`.
Rationale: the element list groups annotations by element, so its order is not the written order; entries carry only a line, and two elements can share a line; the parser reads the text once, front to back, so the offset is the written order.
A non-enumerable property is invisible to JSON, `Object.keys` and `assert.deepStrictEqual`, the same way `raw` on annotation values and `namespaced` on annotation objects already are.
Alternatives: sort by `line` (wrong for two elements on one line); a model-level list of every namespaced entry (a second structure to keep in step with the elements); an enumerable column (changes JSON output).

## R4: Errors from a block parser

Decision: `run()` wraps each block's `runCarrier` call in `try`; a `KernelError` becomes its first finding at the block's line, any other error a `parse` finding in the extension's namespace with the error's message.
Rationale: `runCarrier` throws `KernelError` for a missing block parser and for a non-list return, and an extension's own bug throws whatever it throws; a model should not stop `check` because of one block (Q2).
Findings the parser reported through `ctx` before throwing live in `runCarrier`'s local list and are lost with the throw, which is what FR-013 asks.

## R5: Overlays

Decision: `run()` builds one overlay per loaded namespace with `buildOverlay`, inline entries first in written order, then blocks in written order, and returns `overlays` and `factSources`; `check()` ignores them (Q1).
Rationale: the kernel defines the carrier order and the merge; #159 returns them from `load()` and adds sidecars after blocks.
`fact-twice` findings are not returned until #159 passes `file`, since the kernel's message names `file:line`.

## R6: Bundle

Measured on a throwaway prototype (2026-12-16): 60,218 to 60,558 bytes gzip (+340) for the parser form and raw reader, the braces-only mode, the comment scanner change, the model key, the keyword entry and the block count.
The extension step stays behind the stub, so the kernel's `buildOverlay` and carrier messages stay out of the bundle.
