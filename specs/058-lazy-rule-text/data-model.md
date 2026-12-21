# Data Model: Strip rule explanations from the site bundle

## Rule (in `lib/`, unchanged)

Fields in order: `id`, `namespace`, `tier`, `profile`, `severity`, `category`, `title`, `why`, `fix`, then `slicerm` when the slicerm profile raises the rule, then `example` when the rule has one.

## Browser rule (in `site/eventline.js`)

The same object without `why`, `fix` and `example`, keys in the same order.
Validation: no browser rule has any of the three keys; `JSON.stringify` of the list equals that of `lib`'s list with the three removed.

## Browser catalogue module

Exports `RULES` (browser rules, catalogue order), `BY_ID` (`Map` id to the same browser rule objects), `CATEGORIES`, `PROFILES`, `PROFILE_DEFS` (equal to `lib`'s).
Only `RULES` reaches `window.eventline`.

## State

None; the module is generated on every `node scripts/build-site.js`.
