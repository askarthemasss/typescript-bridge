# Contributing

Thanks for your interest in improving typescript-bridge!
This guide gets you set up and explains how the project is put together.
If anything here is unclear, opening an issue to ask is welcome.

## Getting set up

Use Node.js 22.18 or newer in the 22.x line, or 24.11 or newer in the 24.x line.
Then install the dependencies:

```sh
npm install
```

Commit `package-lock.json` whenever dependencies change. CI installs from it with `npm ci --ignore-scripts`, so a dependency that needs its install script does not work there. Dependabot groups package dependency changes and GitHub Actions changes into weekly pull requests, a week after a version came out. Actions are pinned to a commit with the version in a comment, and CI checks the workflows with [zizmor](https://docs.zizmor.sh/). Review TypeScript and `@types/node` major upgrades manually. Dependabot can propose minor and patch updates within the supported majors. When upgrading either major manually, update the matching ignore range in .github/dependabot.yml.

## How it works

[loadBackend.ts](src/backend/loadBackend.ts) selects a backend from the installed TypeScript version:

| TypeScript | Backend |
| --- | --- |
| 4.9 through 6.x | [Classic](src/backend/classicBackend.ts) adapts the `ts` namespace. |
| 7.0 | [Unstable](src/backend/unstableBackend.ts) adapts the `typescript/unstable/*` APIs. |
| 7.1 and later supported 7.x releases | [Native](src/backend/nativeBackend.ts) uses `typescript/sync` directly. |

After updating the `typescript-7.1` alias, run `npm run sync:typescript-files` to refresh the vendored files in `src/typescript71/` and `schemas/`. Commit the refreshed copies. Make changes through the sync script or its source package so the next sync preserves them.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run build` | Bundle ESM/CJS + type declarations with tsdown |
| `npm run test` | Run the tests once with vitest (`npm run test:watch` to keep them running) |
| `npm run test:coverage` | Run the tests with a coverage report |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run format` | Format the code, writing the fixes (Biome) |
| `npm run format:check` | Check formatting without writing (Biome) |
| `npm run lint` | Lint the code without writing fixes (Biome) |
| `npm run lint:fix` | Lint the code, writing the fixes (Biome) |
| `npm run check` | Lint, format and organize imports, writing the fixes (Biome) |
| `npm run ci` | The same checks without writing — what CI runs |

## Testing

The npm aliases in `package.json` (such as `typescript-4.9` and `typescript-7.1`) install multiple compiler versions side by side. When adding a fixture, use the compiler as the reference. For example, [conformance.test.ts](test/conformance.test.ts) compares diagnostics with each version’s own `tsc`, and [checker.test.ts](test/checker.test.ts) compares checker results with those produced by 7.1 on the same fixture.

Source files, tsconfigs, file names and URIs may come from people the user of the package does not trust. [untrustedInput.test.ts](test/untrustedInput.test.ts) and [lifecycle.test.ts](test/lifecycle.test.ts) generate such input and orders of calls with fast-check, and [regularExpressions.test.ts](test/regularExpressions.test.ts) rejects regular expressions in `src` that can take more than linear time. A failure of a generated case prints its seed and the smallest input that fails. Add that input to an ordinary test when you fix it.

After building, use the installed aliases to exercise the CommonJS and ESM bundles locally. To test the package as a consumer would install it, pass version numbers to the tarball check. It installs the packed archive in a temporary project and checks its exports, schemas and declarations.

```sh
node scripts/smoke-dist.cjs typescript-4.9 typescript-5.9 typescript-7.1
npm run smoke:tarball -- 4.9 5.9 7.1
```

Before opening a pull request, make sure the full set passes:

```sh
npm run ci && npm run typecheck && npm run test && npm run build
```

## Conventions

- **Formatting and linting is Biome** (`biome.json`) — single quotes, no semicolons, trailing commas, 100-column width.
  Running `npm run check` before you commit handles all of it.
- Place unit tests next to the code as `*.test.ts`. Put cross-version tests in `test/` and shared fixtures in `test/fixtures/`.
- **Comments and docs are in English** and kept brief.
- **Type-only imports use `import type`** (`verbatimModuleSyntax` is on).

## Pull requests

Keep each change focused and add tests for any new behaviour.

## Releasing (maintainers)

Run the `release` workflow from `main`. Pass a bump (`patch`, `minor`, `major`, `prerelease`) or an explicit version such as `1.2.0` or `v1.2.0-rc.0`. A `minor` bump with `preid=rc` starts the next minor prerelease at `rc.0`. An abbreviated version such as `1.2.0-rc` picks the next number in that series.

The `build` job checks, builds and packs the selected version. It runs the development dependencies, so it has no secrets and cannot publish. The `publish` job installs no dependencies. It pushes the version commit and tag together, publishes the packed tarball to npm through trusted publishing, then creates the GitHub Release. Configure the trusted publisher on npmjs.com under **Settings → Publishing access → Trusted publishers → GitHub**. Set the workflow file to `release.yml`.

To resume after the tag was pushed, dispatch the workflow with the latest tag as an explicit version, including the prerelease number if there is one. The workflow uses the tagged commit, skips a version already on npm, and leaves an existing GitHub Release in place. By default, npm uses `latest` for stable releases and the prerelease identifier for prereleases. Pass `dist_tag` to override the npm dist-tag when needed.

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](./LICENSE).
