# Data Model: bundle budget

No parsed-model entities change.
No new interface: `scripts/build-site.js` stays a script, and `scripts/strip-comments.js` with its `stripComments(source)` export is deleted.
`site/eventline.js` keeps its shape: the build banner on the first line, then one minified expression that sets `window.eventline` to the exports of `lib/index.js` (`parse`, `ParseError`, `check`, `RULES`, `render`, `linkMap`, `KINDS`, `KEYWORDS`, `SERVICE_KINDS`, `declarationPattern`, `responseOf`).
