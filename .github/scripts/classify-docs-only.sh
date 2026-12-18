#!/usr/bin/env bash
# Print "true" when every path changed between BASE and HEAD is on the
# docs-only whitelist — docs/** plus the root README.md and CHANGELOG.md — else
# "false". ci.yml's `changes` job feeds this to `pixel-render`'s job-level `if:`
# so a docs-only change skips the render contracts (see
# docs/conventions/test-env-baseline.md, 路径过滤).
#
# Fail-closed by construction: a missing argument, an unresolvable BASE, a
# failed diff and an empty diff all print "false" (run the full job). The
# whitelist can only narrow the skip, never widen it. `--no-renames` keeps a
# rename out of the whitelist visible as the source path it removed.
#
# Usage: classify-docs-only.sh <base-sha>
set -euo pipefail

BASE="${1:-}"

docs_only=false
if [ -n "$BASE" ] &&
  git cat-file -e "$BASE^{commit}" 2>/dev/null &&
  CHANGED=$(git diff --name-only --no-renames "$BASE" HEAD 2>/dev/null) &&
  [ -n "$CHANGED" ] &&
  ! printf '%s\n' "$CHANGED" | grep -qvE '^(docs/|README\.md$|CHANGELOG\.md$)'; then
  docs_only=true
fi

echo "$docs_only"