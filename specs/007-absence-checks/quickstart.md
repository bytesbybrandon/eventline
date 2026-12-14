# Quickstart: absence checks

1. Copy the Absence checks example from `docs/LANGUAGE.md` into a file and run `node bin/eventline-axi validate <file>` and `node bin/eventline-axi validate <file> --profile eventmodeling`.
   Expected: no errors and no warnings.
2. Change its fact to `username-claimed(username) @optional` and validate again.
   Expected: an `optional-on` warning that mentions `username-claimed*(username)` and `count(username-claimed)`.
3. Run `npm test`.
   Expected: all pass.
