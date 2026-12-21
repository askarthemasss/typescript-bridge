#!/usr/bin/env bash
set -euo pipefail

# The registry can take a few minutes to serve a version after it is published.
version=$(node -p 'require("./package.json").version')
spec=$(node -p 'require("./package.json").name')@$version
for _ in $(seq 30); do
  if [[ $(npm view "$spec" version 2>/dev/null || true) == "$version" ]]; then
    echo "$spec resolves from the registry."
    exit 0
  fi
  sleep 10
done
echo "$spec does not resolve from the registry after 5 minutes." >&2
exit 1
