# Data Model: productline paths

## pages.json

| Field | Value | Meaning |
|---|---|---|
| `site` | `/productline/` | where GitHub Pages serves the repository |
| `root` | `/productline/eventline/` | where eventline is served; MUST start with `site` and be longer |

## Pages artifact

| Path in artifact | Source | Served at |
|---|---|---|
| `index.html` | `pages/index.html` | `/productline/` |
| `eventline/` | `products/eventline/site/` | `/productline/eventline/` |
| `eventline/docs/` | `docs-site/dist/` | `/productline/eventline/docs/` |
