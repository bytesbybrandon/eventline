# Data Model: block comments

No parsed-model entity changes, and `parse -f json` is unchanged for every model.

## Block comment span

- `start`: offset of the `/` of `/*` in the model text.
- `end`: offset just past the `*/`, or the text length when the block is unclosed.
- Validation: spans are sorted, never overlap, never start inside a string or scenario prose, and follow the opening guard of their regime (research R2).

## Scan result

`blockComments(text)` returns `{ spans, unclosed }`.

- `spans`: the block comment spans in text order.
- `unclosed`: the `start` of a block with no `*/`, or `-1`. At most one block is unclosed, and it is the last span.

## Masked text

`maskComments(text, spans)` returns a string of the same length in which each span's characters are spaces, except line breaks, which are kept.
Every offset and line number in the masked text equals the one in the original.

## Memo

`commentsOf(text)` returns the scan result for `text`, reusing the previous result when `text` is the same string as on the last call.
It holds one entry, so it never grows.

## States

A model text is either without `/*` (parsed as written, no scan), with closed blocks only (parsed masked), or with an unclosed block (parse stops with `Unclosed "/*"` at the opener's line).
