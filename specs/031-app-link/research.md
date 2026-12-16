# Research: app link and naming

## R1: Does "Open the app" fit the top bar on narrow phones

Measured with headless Playwright on a copy of `site/` with the new label, via a file URL.
At 375 px the button spans x 216 to 355 on one line and the page does not scroll sideways; at 1280 px it fits on one line.
At 320 px the button's right edge is at 342.6 px, 22.6 px past the viewport, so it is clipped (today's "Write one" ends at 315.5 px).

- **Decision**: below 361 px wide, visually hide "Open the " inside the link so it reads "app", while its accessible name stays "Open the app"; measured at 320 px the button then ends at 300 px. [Owner decision requested, see the plan report; FR-004 only requires 375 px, so this is the recommended default and not a spec change.]
- **Rationale**: keeps one link in one place, keeps the accessible name, and satisfies WCAG 2.5.3 Label in Name because the visible "app" is part of the name.
- **Alternatives considered**: accept the clip at 320 px (out of spec scope, but a real phone width); shrink the Event log button (changes an unrelated control); tighten bar padding (saves about 13 px, not enough).

## R2: Where the test for the docs code-block label reads from

`docs-site/src/code/open-in-playground.mjs` imports `astro-expressive-code`, which only `docs-site/node_modules` has, so the root test suite cannot import it.

- **Decision**: `test/docs-site.test.js` reads the file as text and asserts it contains `'Open in the app'` and not `Open in playground`, the way `test/playground.test.js` already reads `Header.astro` and `Hub.astro`.
- **Rationale**: no new dependency at the root.
- **Alternatives considered**: install the docs dependencies at the root (forbidden by the brief).

## R3: How to move astro

The lock has astro 7.4.1; alerts #1 and #2 are fixed in 7.4.7; the latest 7.x is 7.5.2.
`@astrojs/starlight` 0.42.10 declares `astro ^7.2.10`.

- **Decision**: in `docs-site/` only, `npm install astro@^7.4.7`, which raises the floor in `package.json` and locks the newest matching 7.x; then `npm run build` in `docs-site/` and the docs tests.
- **Rationale**: the raised floor stops a future lock refresh from going back below the fix; staying in major 7 matches the owner's rule.
- **Alternatives considered**: `npm update astro` (fixes the lock but leaves the `^7.4.1` floor); pin `7.4.7` exactly (blocks later patches).

## R4: css-what

svgo 4.1.0, the latest svgo and the one astro 7 requires through `^4.1.0`, depends on `css-what ^7` directly and on `css-select ^6`, which also needs `css-what ^7`.

- **Decision**: no change; alerts #3, #4 and #5 stay open and the PR body states this chain.
- **Rationale**: the owner chose not to force a major version or dismiss the alerts.
- **Alternatives considered**: an npm `overrides` entry (declined by the owner).

## R5: Build and generated files

`scripts/build-site.js` writes only the keyword pattern into `site/playground.js`, the example outputs and `site/eventline.js`; it does not write `site/index.html` or `site/app/index.html`.

- **Decision**: run `node scripts/build-site.js` once at the end only to confirm it leaves no diff.
- **Rationale**: SC-003.
- **Alternatives considered**: none.
