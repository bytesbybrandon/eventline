# Quickstart: productline paths

```bash
npm ci && (cd docs-site && npm ci && npm run build)
node scripts/build-pages.js /tmp/pl/productline
npx http-server /tmp/pl   # or any static server rooted at the parent folder
```

Open:

- `http://localhost:8080/productline/`: the products page lists eventline.
- `http://localhost:8080/productline/eventline/`: the landing page; the playground draws a board.
- `http://localhost:8080/productline/eventline/app/`: the app.
- `http://localhost:8080/productline/eventline/docs/`: the docs site.
- `http://localhost:8080/productline/eventline/#play=<base64url of a model>`: the playground shows the model.

`npm test` passes, and `node scripts/a11y.js /tmp/pl/productline` reports no serious or critical violations.
