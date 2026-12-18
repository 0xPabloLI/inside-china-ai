#!/usr/bin/env bash
# scripts/local-ci.sh — run the gates of `.github/workflows/ci.yml` on this Mac.
#
# Why this exists: GitHub-hosted runners need a paid plan while the repo is
# private, and this account's Actions is billing-blocked. The `CI` workflow is
# disabled; `npm run ci:local` runs the same gates on this Mac. The
# `main-merge-gate` ruleset still requires the three workflow checks, so
# `--report` posts the same contexts on HEAD through the commit status API
# (docs/agents/local-ci.md, 2026-12-18).
#
# It mirrors the workflow job by job:
#   quality       changed-file eslint → lint:mjs → lint:hooks → privacy-gate → lint:docs →
#                 product-view → docs:api --check → lint:todos → build →
#                 ffmpeg mp3 check → python pytest → tsc → vitest --coverage →
#                 knip → lint:duplicates → check:size
#   pixel-render  the 10 render-contract suites; skipped on a docs-only diff by
#                 the same classifier the workflow uses (classify-docs-only.sh)
#   security      Semgrep SAST + .github/scripts/filter-semgrep-fps.py
#
# Usage:
#   npm run ci:local                     # everything
#   npm run ci:local -- --base <ref>     # diff base (default: merge-base origin/main HEAD)
#   npm run ci:local -- --pr <N>         # also run the product-view gate on PR #N's body
#   npm run ci:local -- --pr <N> --report  # …and post the three ruleset status checks on HEAD
#   npm run ci:local -- --skip-pixel     # skip the render contracts
#   npm run ci:local -- --skip-semgrep   # skip Semgrep SAST
#   npm run ci:local -- --skip-python    # skip the Python pytest suite
#   npm run ci:local -- --list           # print the plan, then exit
#
# Exit 0 only when every executed step passed. A skipped step prints SKIPPED —
# never a silent pass.
#
# Not covered (GitHub-side automations, they cannot run locally):
#   Droid Auto Review / Droid Tag, Release Please, Release PR auto-merge,
#   Issue tracker signals, SEO Monitor, Production Health Check,
#   Pool engine canary, Dependabot.

set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"

usage() {
  cat <<'EOF'
Usage: npm run ci:local -- [options]

  --base <ref>     Diff base for the changed-file gates (default: merge-base origin/main HEAD)
  --pr <number>    Also run the product-view gate against that PR's body (uses gh)
  --report         Post the three main-merge-gate status checks on HEAD (commit status API)
  --skip-pixel     Skip the pixel render contracts (10 remotion still suites)
  --skip-semgrep   Skip the Semgrep SAST job
  --skip-python    Skip the Python pytest suite
  --list           Print the plan, then exit
  -h, --help       Show this help
EOF
}

BASE=""
PR=""
SKIP_PIXEL=0
SKIP_SEMGREP=0
SKIP_PYTHON=0
LIST=0
REPORT=0
R_QUALITY=""
R_PIXEL=""
R_SEMGREP=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --base)
      [ "$#" -ge 2 ] || { echo "local-ci: --base needs a ref" >&2; exit 2; }
      BASE="$2"
      shift 2
      ;;
    --base=*) BASE="${1#--base=}"; shift ;;
    --pr)
      [ "$#" -ge 2 ] || { echo "local-ci: --pr needs a number" >&2; exit 2; }
      PR="$2"
      shift 2
      ;;
    --pr=*) PR="${1#--pr=}"; shift ;;
    --skip-pixel) SKIP_PIXEL=1; shift ;;
    --skip-semgrep) SKIP_SEMGREP=1; shift ;;
    --skip-python) SKIP_PYTHON=1; shift ;;
    --report) REPORT=1; shift ;;
    --list) LIST=1; shift ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "local-ci: unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [ -z "$BASE" ]; then
  if git rev-parse --verify -q origin/main >/dev/null 2>&1; then
    BASE=$(git merge-base origin/main HEAD)
  else
    BASE=$(git rev-parse HEAD^)
  fi
fi
if ! git cat-file -e "$BASE^{commit}" 2>/dev/null; then
  echo "local-ci: cannot resolve BASE $BASE" >&2
  exit 1
fi
BASE_SHA=$(git rev-parse --short "$BASE")
HEAD_SHA=$(git rev-parse --short HEAD)
HEAD_FULL=$(git rev-parse HEAD)

DOCS_ONLY=$(bash .github/scripts/classify-docs-only.sh "$BASE")

if [ "$LIST" = 1 ]; then
  echo "local-ci plan — base $BASE_SHA → HEAD $HEAD_SHA (docs_only=$DOCS_ONLY)"
  echo "  quality: changed-file eslint → lint:mjs → lint:hooks → privacy-gate → lint:docs → product-view → docs:api → lint:todos → build → ffmpeg → python pytest → tsc → vitest → knip → lint:duplicates → check:size"
  if [ "$SKIP_PIXEL" = 1 ]; then
    echo "  pixel-render: SKIPPED (--skip-pixel)"
  elif [ "$DOCS_ONLY" = true ]; then
    echo "  pixel-render: SKIPPED (docs-only diff)"
  else
    echo "  pixel-render: 10 render-contract suites"
  fi
  if [ "$SKIP_SEMGREP" = 1 ]; then
    echo "  security: SKIPPED (--skip-semgrep)"
  else
    echo "  security: semgrep scan --config p/default (src/ scripts/) + false-positive filter"
  fi
  echo "  product-view: $([ -n "$PR" ] && echo "PR #$PR body (gh pr view)" || echo "SKIPPED (pass --pr <N> or PR_BODY)")"
  echo "  python: $([ "$SKIP_PYTHON" = 1 ] && echo "SKIPPED (--skip-python)" || echo "pytest via .scratch/pytest-venv")"
  echo "  report: $([ "$REPORT" = 1 ] && echo "post 3 status checks on HEAD via commit status API" || echo "SKIPPED (pass --report)")"
  exit 0
fi

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
skip() { printf '\n\033[1m== %s — SKIPPED (%s)\033[0m\n' "$1" "$2"; }

# ── status reporting (--report) ────────────────────────────────────────────
# main-merge-gate still requires the three CI workflow contexts. They are
# posted as commit statuses on HEAD, so a PR stays BLOCKED until the local run
# passed on the exact commit being merged. Flags that skip a job (other than
# the docs-only pixel skip the workflow also does) leave that context pending.

GH_REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || true)
PR_HEAD_SHA=""
if [ "$REPORT" = 1 ] && [ -n "$PR" ]; then
  PR_HEAD_SHA=$(gh pr view "$PR" --json headRefOid -q .headRefOid 2>/dev/null || true)
fi

post_status() {
  gh api "repos/$GH_REPO/statuses/$HEAD_FULL" \
    -f state="$2" -f context="$1" -f description="$3" --silent 2>/dev/null ||
    echo "local-ci: could not post status '$1'" >&2
}

report_exit() {
  [ "$REPORT" = 1 ] || return 0
  if [ -z "$GH_REPO" ]; then
    echo "local-ci: --report: could not resolve the GitHub repo from this checkout" >&2
    return 0
  fi
  if [ -n "$PR_HEAD_SHA" ] && [ "$PR_HEAD_SHA" != "$HEAD_FULL" ]; then
    echo "local-ci: --report: PR #$PR head is $PR_HEAD_SHA, local HEAD is $HEAD_FULL — push first; nothing posted" >&2
    return 0
  fi

  local desc
  case "${R_QUALITY:-failure}" in
    success) desc="local CI passed on this commit (npm run ci:local)" ;;
    *) desc="local CI failed on this commit — rerun npm run ci:local" ;;
  esac
  post_status "Lint, typecheck, test" "${R_QUALITY:-failure}" "$desc"

  case "${R_PIXEL:-missing}" in
    success) post_status "Pixel render contracts" success "10 render-contract suites passed" ;;
    skipped-docs-only) post_status "Pixel render contracts" success "skipped: docs-only diff" ;;
    skipped-flag) echo "local-ci: 'Pixel render contracts' left pending (--skip-pixel)" ;;
    missing) post_status "Pixel render contracts" failure "not run — local CI stopped before this job" ;;
    *) post_status "Pixel render contracts" failure "local CI failed on this commit — rerun npm run ci:local" ;;
  esac

  case "${R_SEMGREP:-missing}" in
    success) post_status "Semgrep SAST" success "semgrep scan p/default passed" ;;
    skipped-flag) echo "local-ci: 'Semgrep SAST' left pending (--skip-semgrep)" ;;
    missing) post_status "Semgrep SAST" failure "not run — local CI stopped before this job" ;;
    *) post_status "Semgrep SAST" failure "local CI failed on this commit — rerun npm run ci:local" ;;
  esac
  echo "local-ci: posted status checks on $HEAD_SHA (to see them: gh pr checks $PR)"
}
trap report_exit EXIT

echo "local-ci: base $BASE_SHA → HEAD $HEAD_SHA (docs_only=$DOCS_ONLY)"

# ── quality ────────────────────────────────────────────────────────────────

say "quality — Lint (changed JS/TS files vs $BASE_SHA)"
FILES=$(git diff --name-only --diff-filter=d "$BASE" HEAD -- '*.ts' '*.tsx' '*.mjs' '*.js' | grep -v '^src/routeTree.gen.ts$' || true)
if [ -z "$FILES" ]; then
  echo "No changed JS/TS files to lint."
else
  printf '%s\n' "$FILES" | xargs npx eslint
fi

say "quality — MJS correctness gate (full scan)"
npm run lint:mjs

say "quality — Hook liveness gate"
npm run setup:hooks
npm run lint:hooks

say "quality — Privacy gate (full tree + history)"
node scripts/privacy-gate.mjs --all --history

say "quality — Doc hierarchy lint"
DOCS_BASE="$BASE" npm run lint:docs

if [ -n "$PR" ]; then
  say "quality — Product view gate (PR #$PR body)"
  PR_BODY=$(gh pr view "$PR" --json body -q .body)
  PR_AUTHOR=$(gh pr view "$PR" --json author -q .author.login)
  PR_LABELS=$(gh pr view "$PR" --json labels -q '[.labels[].name] | join(",")')
  PR_BODY="$PR_BODY" PR_AUTHOR="$PR_AUTHOR" PR_LABELS="$PR_LABELS" node scripts/check-product-view.mjs
elif [ -n "${PR_BODY:-}" ]; then
  say "quality — Product view gate (PR_BODY from env)"
  node scripts/check-product-view.mjs
else
  skip "quality — Product view gate" "no --pr <N> and no PR_BODY"
fi

say "quality — Generated API docs are fresh"
npm run docs:api -- --check

say "quality — TODO marker gate"
npm run lint:todos

say "quality — Production build"
npm run build

say "quality — ffmpeg libmp3lame check"
FFMPEG_BIN=$(command -v ffmpeg || true)
if [ -z "$FFMPEG_BIN" ]; then
  echo "local-ci: ffmpeg not found on PATH (brew install ffmpeg)" >&2
  exit 1
fi
ffmpeg -version | head -1
TMP=$(mktemp -d)
ffmpeg -hide_banner -f lavfi -i "sine=frequency=440:duration=1" -codec:a libmp3lame -q:a 4 "$TMP/t.mp3" 2>/dev/null
rm -rf "$TMP"
echo "mp3 encode OK"

if [ "$SKIP_PYTHON" = 1 ]; then
  skip "quality — Python tests (pytest)" "--skip-python"
else
  say "quality — Python tests (pytest)"
  if [ ! -x .scratch/pytest-venv/bin/python ]; then
    python3 -m venv .scratch/pytest-venv
    .scratch/pytest-venv/bin/python -m pip install --quiet --upgrade pip
    .scratch/pytest-venv/bin/python -m pip install --quiet \
      -r scripts/short-video/__tests__/requirements.txt
  fi
  PYTHON=.scratch/pytest-venv/bin/python VIDEO_LOADER_FFMPEG="$FFMPEG_BIN" npm run test:python:coverage
fi

say "quality — Type check"
npx tsc --noEmit

say "quality — Tests with coverage"
# CI=true mirrors what GitHub sets, which turns on vitest.config's CI-only
# retry: 1 for the timing-sensitive suites (e.g. session-launcher's 5s tests).
CI=true VITEST_CI_SKIP_ENV_BOUND=1 npx vitest run --coverage --reporter=default --reporter=junit --outputFile=test-results/junit.xml

say "quality — Dead code & unused dependencies (knip)"
npx knip

say "quality — Duplicate code (jscpd)"
npm run lint:duplicates

say "quality — Bundle size budget (size-limit)"
npm run check:size
R_QUALITY=success

# ── pixel-render ───────────────────────────────────────────────────────────

if [ "$SKIP_PIXEL" = 1 ]; then
  R_PIXEL=skipped-flag
  skip "pixel-render — Pixel render contracts (10 suites)" "--skip-pixel"
elif [ "$DOCS_ONLY" = true ]; then
  R_PIXEL=skipped-docs-only
  skip "pixel-render — Pixel render contracts (10 suites)" "docs-only diff"
else
  say "pixel-render — Pixel render contracts (10 suites)"
  if [ ! -d scripts/short-video/remotion/node_modules ]; then
    npm ci --no-audit --no-fund --prefix scripts/short-video/remotion
  fi
  (cd scripts/short-video/remotion && npx remotion browser ensure)
  npx vitest run --no-file-parallelism --retry=0 \
    scripts/short-video/__tests__/media-focus-render.test.mjs \
    scripts/short-video/__tests__/media-start-offset.test.mjs \
    scripts/short-video/__tests__/media-zoom-render.test.mjs \
    scripts/short-video/__tests__/official-fit-render.test.mjs \
    scripts/short-video/__tests__/text-gate-render.test.mjs \
    scripts/short-video/__tests__/avatar-card-render.test.mjs \
    scripts/short-video/__tests__/contrast-media-render.test.mjs \
    scripts/short-video/__tests__/scene-gate-render.test.mjs \
    scripts/short-video/__tests__/fixed-collision-render.test.mjs \
    scripts/short-video/__tests__/render-determinism.test.mjs
  R_PIXEL=success
fi

# ── security ───────────────────────────────────────────────────────────────

if [ "$SKIP_SEMGREP" = 1 ]; then
  R_SEMGREP=skipped-flag
  skip "security — Semgrep SAST" "--skip-semgrep"
else
  say "security — Semgrep SAST"
  if ! command -v semgrep >/dev/null 2>&1; then
    echo "local-ci: semgrep not on PATH (brew install semgrep), or pass --skip-semgrep" >&2
    exit 1
  fi
  mkdir -p .scratch
  semgrep scan --config p/default --metrics=off --sarif --output .scratch/semgrep.sarif src/ scripts/
  python3 .github/scripts/filter-semgrep-fps.py .scratch/semgrep.sarif
  R_SEMGREP=success
fi

printf '\n\033[1mlocal-ci: all executed steps passed\033[0m\n'