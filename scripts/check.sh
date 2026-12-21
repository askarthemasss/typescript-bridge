#!/usr/bin/env bash
set -euo pipefail

npm run ci
npm run typecheck
npm run test
