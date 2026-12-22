#!/usr/bin/env bash
set -euo pipefail

# The registry can take more than five minutes to serve a version after it is published.
version=$(node -p 'require("./package.json").version')
spec=$(node -p 'require("./package.json").name')@$version
for _ in $(seq 90); do
  if [[ $(npm view "$spec" version 2>/dev/null || true) == "$version" ]]; then
    echo "$spec resolves from the registry."
    exit 0
  fi
  sleep 10
done
echo "$spec does not resolve from the registry after 15 minutes. Run the workflow with version $version to resume." >&2
exit 1
