# Quickstart: Fit-height mode beside fit-width

## Verify

```bash
node --test test/site.test.js
npm test
node scripts/build-site.js
```

## Manual smoke

```bash
python3 -m http.server 4173 --directory site
# open http://localhost:4173/#play
```

Expected:
- Default still `100%` manual.
- `Fit width` button / `0` => badge `Fit width NN%`, width-fit.
- `Fit height` button / `9` => badge `Fit height NN%`, height-fit.
- `+`/`-`/Ctrl+wheel => manual percent.
- Resize window in fit mode updates percentage.
