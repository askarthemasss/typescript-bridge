import { expect, it } from 'vitest'
import { loadBackend } from './loadBackend'

it('explains a missing TypeScript package and a package that is not TypeScript', () => {
  // A package that is not installed names the specifier and the supported range.
  expect(() => loadBackend('no-such-typescript-package', process.cwd())).toThrow(
    /Cannot find the TypeScript package 'no-such-typescript-package'.*>=4\.9 <8/,
  )
  // An installed package without the TypeScript entry points is not TypeScript.
  // `semver` is 7.x, so it would otherwise be taken for TypeScript 7.1 and loaded as native.
  expect(() => loadBackend('semver', process.cwd())).toThrow(
    /'semver' is not a TypeScript package: it has no 'semver\/sync' entry point/,
  )
})
