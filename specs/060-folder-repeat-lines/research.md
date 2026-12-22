# Research: Name both files and lines for repeated workers, events and flows in a folder model

## How the first line reaches the folder loader

- **Decision**: an optional third `ParseError` argument sets `err.first`.
- **Rationale**: #51 already sets `err.first` for its repeats and `joined()` already maps it; one constructor argument lets every repeat site pass the line in one expression, with no helper and no new branch.
- **Alternatives considered**: setting `err.first` after each `new ParseError` at four sites (more lines, same effect); parsing the line back out of the message in `folder.js` (fragile, couples the loader to message wording).

## How the folder rewrite covers the clash message

- **Decision**: replace the first ` on line ${err.first}` not followed by a digit with ` in ${file} on line ${n}`.
- **Rationale**: `(first on line 1)` becomes `(first in a.dsl on line 1)`, the #51 form, and `a command on line 3` becomes `a command in a.dsl on line 3`, with one rule.
  The lookahead keeps `on line 1` from matching inside `on line 12`; names are identifiers, so the text before the number is always the parser's own wording.
- **Alternatives considered**: a second replacement for the clash wording (two mapping paths, which FR-005 forbids).

## The recorded-only event line

- **Decision**: the clash uses `eventLine(model, name)` unchanged, the line the single-file message already shows.
- **Rationale**: the spec keeps the single-file text and `eventLine`'s order; the folder only maps that line to its file.
