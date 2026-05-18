#!/usr/bin/env bash

# Vercel Ignored Build Step helper.
# Exit code contract:
# - 0: skip this Vercel build
# - 1: continue this Vercel build
#
# Usage in Vercel Project Settings -> Build and Deployment -> Ignored Build Step:
#   bash scripts/vercel-build-check.sh analyze
#   bash scripts/vercel-build-check.sh ops
#   bash scripts/vercel-build-check.sh viewer
#   bash scripts/vercel-build-check.sh creator

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$REPO_ROOT" || exit 1

APP_NAME="${1:-}"

build() {
  echo "Build ${APP_NAME}: $1"
  exit 1
}

skip() {
  echo "Skip ${APP_NAME}: $1"
  exit 0
}

case "$APP_NAME" in
  analyze)
    APP_PATH="apps/bukae_analyze"
    ;;
  ops)
    APP_PATH="apps/bukae_ops"
    ;;
  viewer)
    APP_PATH="apps/bukae_viewer"
    ;;
  creator)
    APP_PATH="apps/bukae_creator"
    ;;
  *)
    echo "Usage: $0 <analyze|ops|viewer|creator>"
    exit 1
    ;;
esac

if [ "${FORCE_VERCEL_BUILD:-}" = "1" ]; then
  build "FORCE_VERCEL_BUILD=1"
fi

if ! command -v git >/dev/null 2>&1; then
  build "git is not available"
fi

CURRENT_SHA="${VERCEL_GIT_COMMIT_SHA:-HEAD}"
BASE_SHA="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"

if [ "$BASE_SHA" = "0000000000000000000000000000000000000000" ]; then
  build "no previous Vercel commit"
fi

if ! git rev-parse --verify "$CURRENT_SHA" >/dev/null 2>&1; then
  build "current commit is not available: ${CURRENT_SHA}"
fi

if ! git rev-parse --verify "$BASE_SHA" >/dev/null 2>&1; then
  build "base commit is not available: ${BASE_SHA}"
fi

CHANGED_FILES="$(git diff --name-only "$BASE_SHA" "$CURRENT_SHA" 2>/dev/null || true)"

if [ -z "$CHANGED_FILES" ]; then
  skip "no changed files between ${BASE_SHA} and ${CURRENT_SHA}"
fi

RELEVANT_PATH_PATTERN="^(${APP_PATH}/|packages/shared/|package\.json$|pnpm-lock\.yaml$|pnpm-workspace\.yaml$|postcss\.config\.mjs$|eslint\.config\.mjs$|scripts/vercel-build-check\.sh$|\.nvmrc$)"

if echo "$CHANGED_FILES" | grep -Eq "$RELEVANT_PATH_PATTERN"; then
  echo "Relevant changes:"
  echo "$CHANGED_FILES" | grep -E "$RELEVANT_PATH_PATTERN" || true
  build "relevant files changed"
fi

skip "no relevant files changed"
