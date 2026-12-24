#!/usr/bin/env bash
set -euo pipefail

tarballs=("$PACKAGE_DIRECTORY"/*.tgz)
if [[ ${#tarballs[@]} != 1 || ! -f ${tarballs[0]} ]]; then
  echo "Expected one tarball in $PACKAGE_DIRECTORY." >&2
  exit 1
fi
name_and_version='const p = JSON.parse(require("fs").readFileSync(0)); p.name + "@" + p.version'
expected=$(node -p "$name_and_version" < package.json)
packed=$(tar -xzOf "${tarballs[0]}" package/package.json | node -p "$name_and_version")
if [[ $packed != "$expected" ]]; then
  echo "The tarball holds $packed instead of $expected." >&2
  exit 1
fi

path=$(node -p 'const p = require("./package.json"); encodeURIComponent(p.name) + "/" + p.version')
status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' --max-time 30 "https://registry.npmjs.org/$path")
case "$status" in
  200) echo 'This version is already published.' ;;
  404) npm publish --access public --provenance --ignore-scripts --tag "$DIST_TAG" "${tarballs[0]}" ;;
  *) printf 'npm registry lookup failed (HTTP %s).\n' "$status" >&2; exit 1 ;;
esac
