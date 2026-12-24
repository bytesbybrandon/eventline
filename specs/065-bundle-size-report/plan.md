# Implementation Plan: Bundle sizes reported by CI, with fixed limits

**Branch**: `chore/bundle-size-report` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

A new JSON file, `products/eventline/bundle-limits.json`, holds the three gzip limits (62,500, 8,000 and 4,000 bytes).
A new script, `products/eventline/scripts/bundle-sizes.js`, reads it, measures each committed bundle, and compares it with a base commit.
That one module is used three ways: `test/site.test.js` asserts the limits with it, `scripts/bench.js` prints sizes with it, and CI runs it as a command that writes the table and fails over a limit.
`scripts/build-site.js` does not change: the test derives each bundle's file from the names `bundles()` already returns (`main` is written as `site/eventline.js`, every other name as `site/<name>.js`) and requires the limits file to list exactly those files.
The build job of `ci.yml` runs the report after `npm test` and uploads the table, and a new comment job, the only one with `pull-requests: write`, keeps one comment on the pull request.
`PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md` and the constitution (done in the spec phase) stop stating bundle numbers.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; GitHub Actions YAML.
**Primary Dependencies**: none new; `node:zlib`, `node:fs`, `node:child_process` (`git`), and the `gh` CLI already on GitHub's runners.
**Storage**: one committed JSON file.
**Testing**: `npm test` (`products/eventline/test/site.test.js`, a new `products/eventline/test/bundle-sizes.test.js`).
**Target Platform**: Node CLI scripts and GitHub-hosted Ubuntu runners.
**Performance Goals**: the report is P2: three gzips and at most three `git show` calls, well under 2 s.
**Constraints**: `lib/` stays pure and gains nothing; no new secret; top-level workflow permissions stay `contents: read`; docs one sentence per line, no em dashes.
**Scale/Scope**: one JSON file, one script, one test file, edits to `bench.js`, one test, the workflow and two docs.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | nothing under `lib/` changes; the new code is in `scripts/` | pass |
| II. Model is the source of truth | no diagram change | pass |
| III. One implementation | test, bench and CI measure through one module | pass |
| IV. Performance (1.6.0) | limits live in `bundle-limits.json`; tests and CI read it | pass |
| V. Generated docs | no rule change; docs one sentence per line | pass |
| VI. Verified changes | `npm test`, a real CI summary and comment, a local over-limit run | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/065-bundle-size-report/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/bundle-limits.json          # new: { "site/eventline.js": 62500, "site/diagrams.js": 8000, "site/format.js": 4000 }
products/eventline/scripts/bundle-sizes.js     # new: limits(), measure(), overLimit(), table(); CLI --base <sha> --out <file>
products/eventline/test/bundle-sizes.test.js   # new: table and over-limit messages on made-up rows; n/a, new, at-limit, missing file
products/eventline/scripts/bench.js            # prints every bundle in the limits file through measure()
products/eventline/test/site.test.js           # three size asserts become one limits test; limits keys equal the files of bundles()
.github/workflows/ci.yml                       # report step and artifact in build; new bundle-sizes-comment job
products/eventline/PERFORMANCE-STANDARDS.md    # Bundle budget section without numbers; three audit rows and red flag 4 gone
products/eventline/docs/ARCHITECTURE.md        # two sentences point to the limits file
specs/constitution.md                          # Principle IV, 1.6.0 (already in the spec commits)
```

**Structure Decision**: the shared code is a script beside `build-site.js` and `bench.js`, since all its callers are build-time tools; the limits file sits at the package root, outside `site/` (which is published) and outside the npm `files` list.

### CLI behavior

`node products/eventline/scripts/bundle-sizes.js [--base <sha>] [--out <file>]`, from any directory:

1. Reads the limits and measures each committed bundle.
2. With a `--base` that is non-empty and not all zeros and that `git cat-file -e <sha>^{commit}` finds, reads each base bundle with `git show <sha>:./site/<file>` run in `products/eventline/`; a file missing there is "new". Otherwise every change is "n/a".
3. Prints the Markdown table to stdout, appends it to `$GITHUB_STEP_SUMMARY` when that is set, and writes it with a leading `<!-- bundle-sizes -->` marker to `--out` when given.
4. Prints each over-limit or missing-bundle message to stderr and exits 1; otherwise exits 0.

### CI changes

Build job, after `npm test`:

```yaml
      - name: Bundle sizes against their limits
        # Runs even when npm test failed, so an over-limit pull request still shows its table.
        if: ${{ !cancelled() }}
        env:
          BASE: ${{ github.event.pull_request.base.sha || github.event.before }}
        run: |
          case "$BASE" in ''|0000000000000000000000000000000000000000) ;; *) git fetch -q --no-tags --depth=1 origin "$BASE" || true ;; esac
          node products/eventline/scripts/bundle-sizes.js --base "$BASE" --out bundle-sizes.md
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() && github.event_name == 'pull_request' }}
        with:
          name: bundle-sizes
          path: bundle-sizes.md
```

New job:

```yaml
  bundle-sizes-comment:
    name: Bundle size comment
    needs: build
    if: ${{ !cancelled() && github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository }}
    runs-on: ubuntu-latest
    continue-on-error: true
    permissions:
      pull-requests: write
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: bundle-sizes
      - env:
          GH_TOKEN: ${{ github.token }}
          REPO: ${{ github.repository }}
          PR: ${{ github.event.pull_request.number }}
        run: |
          id=$(gh api "repos/$REPO/issues/$PR/comments" --paginate --jq '.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("<!-- bundle-sizes -->"))) | .id' | head -n 1)
          if [ -n "$id" ]; then gh api -X PATCH "repos/$REPO/issues/comments/$id" -F body=@bundle-sizes.md > /dev/null
          else gh api "repos/$REPO/issues/$PR/comments" -F body=@bundle-sizes.md > /dev/null; fi
```

## Complexity Tracking

None.
