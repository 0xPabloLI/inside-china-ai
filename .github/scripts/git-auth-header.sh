#!/usr/bin/env bash
# Print the git `http.extraheader` value for a one-shot authenticated fetch of
# this repository (private since 2026-12-18). The workflow checkout keeps
# `persist-credentials: false`, so an anonymous fetch of BASE fails with
# "could not read Username for 'https://github.com'".
#
# Usage: git -c http.extraheader="$(bash .github/scripts/git-auth-header.sh "$TOKEN")" fetch ...
# Single source of truth for the header scheme: both ci.yml steps that need to
# resolve BASE call this, so the scheme cannot drift between them.
set -euo pipefail

if [ "$#" -ne 1 ] || [ -z "${1:-}" ]; then
  echo "usage: git-auth-header.sh <token>" >&2
  exit 2
fi

printf 'AUTHORIZATION: basic %s' "$(printf 'x-access-token:%s' "$1" | base64 | tr -d '\n')"
