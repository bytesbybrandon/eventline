# Data Model: app link and naming

No parsed-model entities, stored data or share-link formats change.
The feature's data is the set of user-visible links and labels below; each row is a requirement from the spec.

| Place | Target | Text today | Text after |
|---|---|---|---|
| `site/index.html` top bar `.cta--bar` | `#play` to `app/` | Write one | Open the app (reads "app" below 361 px, research R1) |
| `site/index.html` top bar nav | `#play` | Playground | Write one |
| `site/index.html` hero CTA | `#play` | Write your own | unchanged |
| `site/index.html` hero console label `#console-h` | none | Try it. Sample data, running in your browser. | unchanged |
| `site/index.html` section heading `#play-h` | none | Now you write one. | unchanged |
| `site/index.html` section `#pg-open-app` | `app/` plus model | Open in the app | unchanged |
| `site/index.html` copy-status hint link | `#play` | write your own in the playground | write your own |
| `site/index.html` footer | `#play` | Playground | Write one |
| `site/index.html` footer, new | `app/` | none | App |
| `site/app/index.html` title | none | eventline app | unchanged |
| `docs-site/src/components/Header.astro` | `/eventline/app/` | Playground | App |
| `docs-site/src/components/Hub.astro` | `/eventline/app/` | Open the modeling app | Open the app |
| `docs-site/src/code/open-in-playground.mjs` link and plugin name | `/eventline/app/#play=...` | Open in playground | Open in the app |

Prose changes in README, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md` and `CONTRIBUTING.md` follow FR-003 line by line.

## Invariants

- `<section id="play">` exists on the landing page.
- `#play`, `#play=<base64url>` and `app/#play=<base64url>` open as on `main`.
- Every app link is an `<a href>`.
