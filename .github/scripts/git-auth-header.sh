#!/usr/bin/env bash
# Print the git `http.extraheader` value for a one-shot authenticated fetch of
# this repository when it is private (it was public → private → public on
# 2026-12-18; the header is harmless on a public repo). The workflow checkout
# keeps `persist-credentials: false`, so with no header an anonymous fetch of
# BASE on a private repo fails with "could not read Username for
# 'https://github.com'".
#
# Usage: git -c http.extraheader="$(bash .github/scripts/git-auth-header.sh "$TOKEN")" fetch ...
# Single source of truth for the header scheme: resolve-base.sh (the one
# caller) uses it for every ci.yml step that resolves BASE, so the scheme
# cannot drift between steps.
set -euo pipefail

if [ "$#" -ne 1 ] || [ -z "${1:-}" ]; then
  echo "usage: git-auth-header.sh <token>" >&2
  exit 2
fi

printf 'AUTHORIZATION: basic %s' "$(printf 'x-access-token:%s' "$1" | base64 | tr -d '\n')"
