# Local CI

`npm run ci:local` (`scripts/local-ci.sh`) runs the gates of `.github/workflows/ci.yml` on this Mac.
Since 2026-12-18 GitHub Actions is billing-blocked while the repo is private, so the `CI` workflow is
disabled (`gh workflow disable CI`) and `npm run ci:local` is the merge gate.

The `main-merge-gate` ruleset still lists the three workflow checks — `Lint, typecheck, test`,
`Semgrep SAST`, `Pixel render contracts` — and the ruleset API is closed while the repo is private on
the free plan (`403 Upgrade to GitHub Pro`), so the checks were not removed. `--report` satisfies
them: at exit it posts the same three contexts on `HEAD` through the commit status API, so the PR's
check list shows the same green checks the workflow used to report and the ruleset stays satisfied
whenever GitHub enforces it (public repo, or private on a paid plan).

## Run it

```bash
npm run ci:local                          # everything: quality, pixel-render, Semgrep SAST
npm run ci:local -- --pr 1895 --report    # …and post the 3 status checks on HEAD (push first)
npm run ci:local -- --pr 1895             # also run the product-view gate on PR #1895's body
npm run ci:local -- --base <ref>          # diff base for the changed-file gates (default: merge-base origin/main HEAD)
npm run ci:local -- --skip-pixel          # skip the 10 render-contract suites
npm run ci:local -- --skip-semgrep        # skip Semgrep SAST
npm run ci:local -- --skip-python         # skip the pytest suite
npm run ci:local -- --list                # print the plan without running it
```

Commit and push before you run: the changed-file gates (eslint ratchet, docs-only classifier) read
`BASE..HEAD`, as CI does, and `--report` states the result against `HEAD` (it refuses when the PR
head is a different commit). Exit 0 means mergeable — together with no unresolved review thread and
the change staying inside the ticket's scope (`git-workflow.md` §7). A skipped step prints `SKIPPED`;
nothing passes silently.

## What `--report` posts

| context                  | success description                                            | when not posted                    |
| ------------------------ | -------------------------------------------------------------- | ---------------------------------- |
| `Lint, typecheck, test`  | `local CI passed on this commit (npm run ci:local)`            | — (always posted)                  |
| `Pixel render contracts` | `10 render-contract suites passed` / `skipped: docs-only diff` | `--skip-pixel` leaves it pending   |
| `Semgrep SAST`           | `semgrep scan p/default passed`                                | `--skip-semgrep` leaves it pending |

A failed or interrupted run posts `failure` for the job that failed and for any job it never
reached, so rerun the full gate after fixing. The status is a plain commit status on `HEAD`; it is
overwritten by the next run on the same commit.

## What it runs

| CI job                                    | local-ci steps                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Lint, typecheck, test` (`quality`)       | changed-file eslint → `lint:mjs` → `setup:hooks` + `lint:hooks` → privacy gate (`--all --history`) → `lint:docs` → product-view (only with `--pr` / `PR_BODY`) → `docs:api --check` → `lint:todos` → `build` → ffmpeg libmp3lame probe → pytest (`test:python:coverage`) → `tsc --noEmit` → `vitest run --coverage` → `knip` → `lint:duplicates` → `check:size` |
| `Pixel render contracts` (`pixel-render`) | the same 10 `remotion still` suites, `--no-file-parallelism --retry=0`; skipped on a docs-only diff (`.github/scripts/classify-docs-only.sh`) or `--skip-pixel`                                                                                                                                                                                                 |
| `Semgrep SAST` (`security`)               | `semgrep scan --config p/default` over `src/` and `scripts/`, then `.github/scripts/filter-semgrep-fps.py`; needs `semgrep` on PATH (`brew install semgrep`)                                                                                                                                                                                                    |

Differences from the workflow: no `npm ci` / `brew install` (this Mac is the provisioned environment;
`session:start` links node_modules), the pytest venv is `.scratch/pytest-venv` as in CI, and the SARIF
lands at `.scratch/semgrep.sarif` (gitignored) instead of the repo root. Vitest runs with `CI=true`
like on GitHub, so the config's CI-only `retry: 1` applies to timing-sensitive suites — without it
`session-launcher.test.mjs` (63 git-heavy tests, 5 s timeout each) times out on a loaded machine.

`scripts/__tests__/local-ci-parity.test.mjs` fails when the script drifts from `ci.yml`: the
pixel-render suite list, the quality-job npm/npx commands and the `ci:local` script entry are pinned
against the workflow.

## Not covered — GitHub-side only

`Droid Auto Review` / `Droid Tag`, `Release Please` / `Release PR auto-merge`, `Issue tracker signals`,
`SEO Monitor`, `Production Health Check`, `Pool engine canary`, `Dependabot`. They need GitHub events
or third-party bots and have no local equivalent.
