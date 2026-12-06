# Quickstart: Start diagrams at 100% zoom

## Prerequisites
- Node 22+
- Repo deps installed (`npm ci`)

## Run targeted checks

```bash
node --test test/site.test.js
```

## Manual smoke

```bash
node scripts/build-site.js
python3 -m http.server 4173 --directory site
# open http://localhost:4173/#play
```

Expected:
- Large default model loads with zoom badge `100%` (not Fit).
- Diagram is at natural size; board can scroll.
- Click `Fit` or press `0` -> fit mode engages.
- Use `+` / `-` / Ctrl+wheel -> manual zoom works.

## Full verification

```bash
npm test
```
