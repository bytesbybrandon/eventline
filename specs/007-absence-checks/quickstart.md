# Quickstart: absence checks

1. Copy the Absence checks example from `docs/LANGUAGE.md` into a file and run `node bin/eventline-axi validate <file> --profile <p>` for each of core, workshop, eventmodeling and slicerm.
   Expected: no errors and no warnings.
2. Change its fact to `username-claimed(username) @optional` and validate again.
   Expected: an `optional-on` warning that mentions `username-claimed*(username)` and `count(username-claimed)`.
   Then mark the `*` fact `@optional` instead.
   Expected: an `optional-on` warning saying a `*` fact can already be empty.
3. Run `npm test`.
   Expected: all pass.
