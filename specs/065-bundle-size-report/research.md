# Research: bundle sizes reported by CI, with fixed limits

## R1: Where the limits live

- **Decision**: `products/eventline/bundle-limits.json`, a flat object from bundle path to gzip bytes.
- **Rationale**: JSON reads without a parser of our own from Node and from a shell; outside `site/` it is not published, and outside `lib/` and the `files` list it does not ship.
- **Alternatives considered**: a `bundleLimits` field in `package.json` would ship in the npm package; constants in the test would leave the CI report a second copy.

## R2: How CI knows the size on `main`

- **Decision**: measure the committed bundle at the base commit with `git show`, after fetching that one commit.
- **Rationale**: the bundles are committed and the site tests fail when they are stale, so no build of the base is needed; one shallow fetch is cheap.
- **Alternatives considered**: building the base would need `npm ci` twice; a cached size from the last `main` run needs artifacts that expire.

## R3: Which base commit

- **Decision**: `github.event.pull_request.base.sha` on a pull request, `github.event.before` on a push; "n/a" when empty, all zeros, or not fetchable, with a `::warning::` annotation when the fetch fails.
- **Rationale**: these are what the reviewer of the pull request and the reader of a `main` run compare with; a failed fetch must not show every bundle as "new".

## R4: How the pull request comment stays single

- **Decision**: a hidden `<!-- bundle-sizes -->` marker as the first line; the comment job looks for a comment by `github-actions[bot]` starting with it and edits it, or creates one.
- **Rationale**: `gh pr comment --edit-last` edits the bot's last comment, which could be another job's.
- **Alternatives considered**: a third-party sticky-comment action adds a dependency for six lines of shell.

## R5: Permissions

- **Decision**: a separate job with only `pull-requests: write`, after `build`, skipped for forks, `continue-on-error`.
- **Rationale**: the build job runs the pull request's code and `npm ci`, so it keeps a read-only token; the comment job runs no repository code, only `gh` on a downloaded file.

## R6: Where the report runs in the build job

- **Decision**: after `npm test`, with `if: ${{ !cancelled() }}`.
- **Rationale**: an over-limit pull request fails `npm test` too, and the report must still write its table; running it last keeps the test output first in the log.
