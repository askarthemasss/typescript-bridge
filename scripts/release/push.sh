#!/usr/bin/env bash
set -euo pipefail

BOT_ID="$(gh api "users/${APP_SLUG}%5Bbot%5D" --jq .id)"
git config user.name "${APP_SLUG}[bot]"
git config user.email "${BOT_ID}+${APP_SLUG}[bot]@users.noreply.github.com"
git add -- package.json
if git ls-files --error-unmatch package-lock.json >/dev/null 2>&1; then
  git add -- package-lock.json
fi
if ! git diff --cached --quiet; then
  git commit -m "release: $TAG"
fi
git tag "$TAG"
# Hands `GH_TOKEN` to git for this push, as the checkout keeps no credentials.
gh auth setup-git
git push --atomic origin HEAD:refs/heads/main "refs/tags/$TAG"
