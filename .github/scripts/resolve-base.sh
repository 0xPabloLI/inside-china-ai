#!/usr/bin/env bash
# Resolve and materialize the diff base commit for CI, printing its SHA on
# stdout. Single source of truth for the resolve-BASE + authenticated-fetch
# recipe shared by the three ci.yml consumers (incremental lint, Doc hierarchy
# lint, docs-only classifier), so the recipe cannot drift between copies.
#
# Inputs (env):
#   EVENT_NAME   github.event_name
#   PR_BASE      github.event.pull_request.base.sha
#   PUSH_BEFORE  github.event.before
#   GITHUB_TOKEN github.token (one-shot fetch auth; harmless when public)
# Exit: 0 with the SHA on stdout when BASE resolves; 1 otherwise. Callers
# decide what failure means: the lint steps fail their gate loudly, the
# docs-only classifier stays fail-closed (docs_only=false) and runs the job.
set -euo pipefail

EVENT_NAME="${EVENT_NAME:-}"
PR_BASE="${PR_BASE:-}"
PUSH_BEFORE="${PUSH_BEFORE:-}"
GITHUB_TOKEN="${GITHUB_TOKEN:-}"

if [ "$EVENT_NAME" = "pull_request" ]; then
  BASE="$PR_BASE"
elif [ -n "$PUSH_BEFORE" ] && [ "$PUSH_BEFORE" != "0000000000000000000000000000000000000000" ]; then
  BASE="$PUSH_BEFORE"
else
  BASE=$(git rev-parse HEAD^ 2>/dev/null || true)
fi

if [ -z "$BASE" ]; then
  echo "::error::cannot derive diff base for event '$EVENT_NAME'" >&2
  exit 1
fi

# The checkout is shallow (fetch-depth defaults to 1), so BASE is normally
# absent from the object store — `git diff` then dies with "fatal: bad object
# <BASE>" and an absorbed failure reports "no changed files" while scanning
# nothing (#447: runs 38261215620 / 38261502835). Fetch BASE explicitly before
# giving up.
if ! git cat-file -e "$BASE^{commit}" 2>/dev/null; then
  AUTH_HEADER=$(bash "$(dirname "$0")/git-auth-header.sh" "$GITHUB_TOKEN")
  git -c http.extraheader="$AUTH_HEADER" fetch --depth=1 origin "$BASE" 2>/dev/null ||
    git -c http.extraheader="$AUTH_HEADER" fetch --unshallow origin 2>/dev/null ||
    echo "::warning::could not fetch BASE $BASE (tried shallow + unshallow)" >&2
fi

if ! git cat-file -e "$BASE^{commit}" 2>/dev/null; then
  echo "::error::cannot resolve BASE $BASE" >&2
  exit 1
fi

echo "$BASE"